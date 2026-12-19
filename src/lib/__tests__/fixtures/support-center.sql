-- Fixture exclusivamente local e descartável para validar o Centro de Comunicação e o chat.
-- Reproduz, por leitura da base real em 16/12/2026, as estruturas pré-existentes de que as
-- migrations 0027/0028 dependem. Não usa credenciais nem dados da base Live Teká.
GRANT USAGE ON SCHEMA public,auth TO authenticated,anon,service_role;
-- A plataforma concede privilégios por omissão a estes papéis; a proteção efetiva vem da RLS.
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon,authenticated,service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon,authenticated,service_role;

INSERT INTO auth.users VALUES
 ('00000000-0000-4000-8000-0000000000a1','titular.a@local.test',now()),
 ('00000000-0000-4000-8000-0000000000a2','titular.b@local.test',now()),
 ('00000000-0000-4000-8000-0000000000a3','terceiro@local.test',now()),
 ('00000000-0000-4000-8000-0000000000a4','agente@local.test',now()),
 ('00000000-0000-4000-8000-0000000000a5','equipa.sem.atendimento@local.test',now());

CREATE TYPE public.store_status AS ENUM ('pending','active','suspended','rejected');
CREATE TABLE public.profiles(id uuid PRIMARY KEY,display_name text,avatar_url text);
REVOKE ALL ON public.profiles FROM anon,authenticated;
CREATE TABLE public.profile_public_data(id uuid PRIMARY KEY,display_name text,avatar_url text,is_online boolean DEFAULT false,last_seen_at timestamptz);
REVOKE ALL ON public.profile_public_data FROM anon,authenticated;
GRANT SELECT ON public.profile_public_data TO authenticated;
CREATE VIEW public.public_profiles WITH (security_barrier=true,security_invoker=true) AS
 SELECT id,display_name,avatar_url,is_online,last_seen_at FROM public.profile_public_data;
INSERT INTO public.profiles(id,display_name) VALUES
 ('ec01cf61-f7cb-438e-a864-2e7020198658','GESTOR GERAL LOCAL'),
 ('00000000-0000-4000-8000-0000000000a1','Titular Local A'),
 ('00000000-0000-4000-8000-0000000000a2','Titular Local B'),
 ('00000000-0000-4000-8000-0000000000a3','Terceiro Local'),
 ('00000000-0000-4000-8000-0000000000a4','AGENTE PESSOAL LOCAL');
INSERT INTO public.profile_public_data(id,display_name) SELECT id,display_name FROM public.profiles;

CREATE TABLE public.stores(id uuid PRIMARY KEY,owner_id uuid NOT NULL,name text,status public.store_status NOT NULL DEFAULT 'active',is_online boolean NOT NULL DEFAULT true);
REVOKE ALL ON public.stores FROM anon,authenticated;
GRANT SELECT ON public.stores TO anon,authenticated;
ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;
CREATE POLICY stores_select_active_public ON public.stores FOR SELECT
 USING(status='active' OR owner_id=auth.uid() OR public.has_role(auth.uid(),'admin'));
INSERT INTO public.stores(id,owner_id,name) VALUES
 ('00000000-0000-4000-8000-0000000000b1','00000000-0000-4000-8000-0000000000a2','LOJA LOCAL B'),
 ('00000000-0000-4000-8000-0000000000b2','00000000-0000-4000-8000-0000000000a3','LOJA LOCAL TERCEIRO');

CREATE TABLE public.user_notifications(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL,kind text NOT NULL,title text NOT NULL,
 body text,url text,ref_id uuid,read_at timestamptz,created_at timestamptz NOT NULL DEFAULT now());
REVOKE ALL ON public.user_notifications FROM anon,authenticated;
GRANT SELECT,UPDATE(read_at) ON public.user_notifications TO authenticated;
ALTER TABLE public.user_notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY user_notif_owner ON public.user_notifications FOR SELECT TO authenticated USING(user_id=auth.uid());
CREATE POLICY user_notif_owner_update ON public.user_notifications FOR UPDATE TO authenticated
 USING(user_id=auth.uid()) WITH CHECK(user_id=auth.uid());

CREATE TABLE public.conversations(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),customer_id uuid NOT NULL,
 store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
 last_message_at timestamptz NOT NULL DEFAULT now(),created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(customer_id,store_id));
REVOKE ALL ON public.conversations FROM anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.conversations TO authenticated;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
CREATE POLICY conversations_insert_customer ON public.conversations FOR INSERT TO authenticated WITH CHECK(customer_id=auth.uid());
CREATE POLICY conversations_select_participant ON public.conversations FOR SELECT TO authenticated
 USING(customer_id=auth.uid() OR EXISTS(SELECT 1 FROM public.stores s WHERE s.id=conversations.store_id AND s.owner_id=auth.uid()));
CREATE POLICY conversations_update_participant ON public.conversations FOR UPDATE TO authenticated
 USING(customer_id=auth.uid() OR EXISTS(SELECT 1 FROM public.stores s WHERE s.id=conversations.store_id AND s.owner_id=auth.uid()));

CREATE TABLE public.messages(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
 sender_id uuid NOT NULL,text text NOT NULL CHECK(char_length(text)>=1 AND char_length(text)<=4000),
 created_at timestamptz NOT NULL DEFAULT now());
REVOKE ALL ON public.messages FROM anon,authenticated;
GRANT SELECT,INSERT ON public.messages TO authenticated;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY messages_insert_participant ON public.messages FOR INSERT TO authenticated
 WITH CHECK(sender_id=auth.uid() AND EXISTS(SELECT 1 FROM public.conversations c LEFT JOIN public.stores s ON s.id=c.store_id
  WHERE c.id=messages.conversation_id AND (c.customer_id=auth.uid() OR s.owner_id=auth.uid())));
CREATE POLICY messages_select_participant ON public.messages FOR SELECT TO authenticated
 USING(EXISTS(SELECT 1 FROM public.conversations c LEFT JOIN public.stores s ON s.id=c.store_id
  WHERE c.id=messages.conversation_id AND (c.customer_id=auth.uid() OR s.owner_id=auth.uid())));
CREATE FUNCTION public.bump_conversation_last_message() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
BEGIN
  UPDATE public.conversations SET last_message_at = NEW.created_at WHERE id = NEW.conversation_id;
  RETURN NEW;
END;
$function$;
CREATE TRIGGER trg_bump_conversation_last_message AFTER INSERT ON public.messages
 FOR EACH ROW EXECUTE FUNCTION public.bump_conversation_last_message();
-- Não reproduzidos (fora do âmbito e dependentes de serviços externos): limites de frequência
-- (enforce_rate_limit), aviso por email à loja offline e envio push de notificações.

-- Aviso "enquanto offline" já existente na base real (cópia da definição em vigor).
CREATE FUNCTION public.notify_offline_store_owner() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_owner uuid; v_online boolean;
BEGIN
  SELECT s.owner_id, s.is_online INTO v_owner, v_online
  FROM public.conversations cv JOIN public.stores s ON s.id = cv.store_id
  WHERE cv.id = NEW.conversation_id LIMIT 1;
  IF v_owner IS NOT NULL AND v_owner <> NEW.sender_id AND COALESCE(v_online,false) = false THEN
    INSERT INTO public.user_notifications (user_id, kind, title, body, url, ref_id)
    VALUES (v_owner, 'chat_offline', 'Nova mensagem enquanto offline', left(coalesce(NEW.text,''),140), '/chat', NEW.conversation_id);
  END IF;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN RETURN NEW; END;
$$;
REVOKE EXECUTE ON FUNCTION public.notify_offline_store_owner() FROM public, anon, authenticated;
CREATE TRIGGER trg_notify_offline_store AFTER INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION public.notify_offline_store_owner();
