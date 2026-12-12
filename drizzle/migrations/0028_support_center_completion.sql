-- Complete the existing communication center without duplicating financial structures.

-- Application tables keep user identifiers as plain UUIDs.
ALTER TABLE public.support_tickets DROP CONSTRAINT IF EXISTS support_tickets_user_id_fkey;
ALTER TABLE public.support_tickets DROP CONSTRAINT IF EXISTS support_tickets_assigned_to_fkey;
ALTER TABLE public.support_ticket_messages DROP CONSTRAINT IF EXISTS support_ticket_messages_author_id_fkey;
ALTER TABLE public.support_ticket_events DROP CONSTRAINT IF EXISTS support_ticket_events_actor_id_fkey;

REVOKE ALL ON public.support_tickets, public.support_ticket_messages, public.support_ticket_events FROM public, anon;
GRANT SELECT ON public.support_tickets, public.support_ticket_messages, public.support_ticket_events TO authenticated;
GRANT ALL ON public.support_tickets, public.support_ticket_messages, public.support_ticket_events TO service_role;

-- New permission is not granted to any existing member automatically.
CREATE OR REPLACE FUNCTION public.staff_permissions_valid(_permissions text[], _category text)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = pg_catalog, pg_temp AS $$
 SELECT _permissions IS NOT NULL AND _category IN ('contabilista','financeiro','gestor','aprovador_limites')
 AND array_position(_permissions,NULL) IS NULL
 AND _permissions <@ ARRAY['finance.view','finance.prepare','finance.approve','finance.process','finance.reject',
 'finance.invoice.register','limits.read','limits.manage','limits.review','team.read','team.manage','team.approve','support.manage']::text[]
 AND (CASE WHEN _category='aprovador_limites' THEN _permissions=ARRAY['limits.review']::text[]
 ELSE NOT ('limits.review'=ANY(_permissions)) AND NOT ('limits.manage'=ANY(_permissions)) END)
 AND NOT (_category='contabilista' AND _permissions && ARRAY['finance.execute','finance.process']::text[])
 AND (NOT (_permissions && ARRAY['finance.prepare','finance.approve','finance.process','finance.reject','finance.invoice.register']::text[]) OR 'finance.view'=ANY(_permissions))
 AND (NOT ('limits.manage'=ANY(_permissions)) OR 'limits.read'=ANY(_permissions))
 AND (NOT (_permissions && ARRAY['team.manage','team.approve']::text[]) OR 'team.read'=ANY(_permissions))
 AND (NOT ('team.approve'=ANY(_permissions)) OR _category='gestor')
 AND (NOT ('support.manage'=ANY(_permissions)) OR _category='gestor')
$$;

CREATE OR REPLACE FUNCTION public.staff_can(_permission text)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE a uuid:=auth.uid(); m public.staff_members; r public.staff_roles;
BEGIN
 IF a IS NULL OR NOT EXISTS(SELECT 1 FROM auth.users u WHERE u.id=a AND u.email_confirmed_at IS NOT NULL)
 OR _permission IS NULL OR _permission NOT IN
 ('finance.view','finance.prepare','finance.approve','finance.process','finance.reject',
 'finance.invoice.register','limits.read','limits.manage','limits.review','team.read','team.manage','team.approve','support.manage') THEN RETURN false; END IF;
 SELECT * INTO m FROM public.staff_members WHERE user_id=a;
 IF FOUND THEN
  IF m.status<>'active' THEN RETURN false; END IF;
  SELECT * INTO r FROM public.staff_roles WHERE id=m.role_id;
  IF NOT FOUND OR NOT public.staff_permissions_valid(m.permissions,r.category)
   OR NOT (m.permissions <@ r.permissions) THEN RETURN false; END IF;
  IF r.category='aprovador_limites' THEN
   RETURN _permission='limits.review' AND m.permissions=ARRAY['limits.review']::text[]
    AND NOT public.has_role(a,'admin')
    AND EXISTS(SELECT 1 FROM auth.users u WHERE u.id=a AND u.email_confirmed_at IS NOT NULL);
  END IF;
  RETURN _permission=ANY(m.permissions) AND (_permission<>'team.approve' OR r.category='gestor');
 END IF;
 IF _permission='limits.review' THEN RETURN false; END IF;
 IF _permission='limits.manage' THEN
  RETURN a='ec01cf61-f7cb-438e-a864-2e7020198658'::uuid
   AND public.has_role(a,'admin') AND EXISTS(SELECT 1 FROM auth.users u WHERE u.id=a
    AND lower(btrim(u.email))='antoniogarciagarcia375@gmail.com' AND u.email_confirmed_at IS NOT NULL);
 END IF;
 RETURN public.staff_inviter_valid(a) AND _permission=ANY(ARRAY[
 'team.read','team.manage','team.approve','limits.read','finance.view','finance.prepare',
 'finance.approve','finance.process','finance.reject','finance.invoice.register']::text[]);
END $$;

CREATE OR REPLACE FUNCTION public.support_is_agent() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT auth.uid() IS NOT NULL AND (public.has_role(auth.uid(),'admin') OR public.staff_can('support.manage'))
$$;
REVOKE EXECUTE ON FUNCTION public.support_is_agent() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.support_is_agent() TO authenticated, service_role;

-- Internal only: no ticket recipient or staff identity is exposed publicly.
CREATE OR REPLACE FUNCTION public.support_notify_agents(p_ticket uuid, p_kind text, p_title text, p_body text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 INSERT INTO public.user_notifications(user_id, kind, title, body, url, ref_id)
 SELECT recipients.user_id, p_kind, p_title, p_body, '/admin/comunicacao?t=' || p_ticket::text, p_ticket
 FROM (
  SELECT ur.user_id FROM public.user_roles ur WHERE ur.role='admin'
  UNION
  SELECT m.user_id FROM public.staff_members m
  JOIN public.staff_roles r ON r.id=m.role_id
  JOIN auth.users u ON u.id=m.user_id AND u.email_confirmed_at IS NOT NULL
  WHERE m.status='active' AND r.category='gestor'
   AND m.permissions @> ARRAY['support.manage']::text[]
   AND m.permissions <@ r.permissions
   AND public.staff_permissions_valid(m.permissions,r.category)
 ) recipients
 WHERE recipients.user_id IS DISTINCT FROM auth.uid();
END $$;
REVOKE EXECUTE ON FUNCTION public.support_notify_agents(uuid,text,text,text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.support_notify_agents(uuid,text,text,text) TO service_role;

CREATE OR REPLACE FUNCTION public.support_create_ticket(p_category text, p_subject text, p_body text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid(); t public.support_tickets;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
 IF p_category NOT IN ('geral','esclarecimentos','orientacoes','sugestoes','reclamacoes','parcerias') THEN RAISE EXCEPTION 'invalid_category'; END IF;
 IF char_length(btrim(p_subject)) NOT BETWEEN 3 AND 160 THEN RAISE EXCEPTION 'invalid_subject'; END IF;
 IF char_length(btrim(p_body)) NOT BETWEEN 1 AND 5000 THEN RAISE EXCEPTION 'invalid_body'; END IF;
 INSERT INTO public.support_tickets(user_id, category, subject) VALUES (u, p_category, btrim(p_subject)) RETURNING * INTO t;
 INSERT INTO public.support_ticket_messages(ticket_id, author_id, from_staff, body) VALUES (t.id, u, false, btrim(p_body));
 INSERT INTO public.support_ticket_events(ticket_id, actor_id, action, to_value) VALUES (t.id, u, 'created', p_category);
 PERFORM public.support_notify_agents(t.id, 'support_new', 'Nova solicitação para o Live Teká', t.reference || ' · ' || t.subject);
 RETURN jsonb_build_object('id', t.id, 'reference', t.reference);
END $$;

CREATE OR REPLACE FUNCTION public.support_user_reply(p_ticket uuid, p_body text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t public.support_tickets;
BEGIN
 IF char_length(btrim(p_body)) NOT BETWEEN 1 AND 5000 THEN RAISE EXCEPTION 'invalid_body'; END IF;
 SELECT * INTO t FROM public.support_tickets WHERE id = p_ticket AND user_id = auth.uid() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
 IF t.status = 'encerrada' THEN RAISE EXCEPTION 'ticket_closed'; END IF;
 INSERT INTO public.support_ticket_messages(ticket_id, author_id, from_staff, body) VALUES (p_ticket, auth.uid(), false, btrim(p_body));
 INSERT INTO public.support_ticket_events(ticket_id, actor_id, action, from_value, to_value) VALUES (p_ticket, auth.uid(), 'user_reply', t.status, 'pendente');
 UPDATE public.support_tickets SET status = 'pendente', updated_at = now() WHERE id = p_ticket;
 PERFORM public.support_notify_agents(t.id, 'support_user_reply', 'Nova resposta numa solicitação', t.reference || ' · ' || t.subject);
END $$;

CREATE OR REPLACE FUNCTION public.support_agent_reply(p_ticket uuid, p_body text, p_status text DEFAULT 'respondida')
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t public.support_tickets;
BEGIN
 IF NOT public.support_is_agent() THEN RAISE EXCEPTION 'forbidden'; END IF;
 IF char_length(btrim(p_body)) NOT BETWEEN 1 AND 5000 THEN RAISE EXCEPTION 'invalid_body'; END IF;
 SELECT * INTO t FROM public.support_tickets WHERE id = p_ticket FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
 IF p_status NOT IN ('respondida','aguardando_utilizador','em_analise') THEN RAISE EXCEPTION 'invalid_status'; END IF;
 INSERT INTO public.support_ticket_messages(ticket_id, author_id, from_staff, body) VALUES (p_ticket, auth.uid(), true, btrim(p_body));
 INSERT INTO public.support_ticket_events(ticket_id, actor_id, action, from_value, to_value) VALUES (p_ticket, auth.uid(), 'reply', t.status, p_status);
 UPDATE public.support_tickets SET status = p_status, user_unread = true, updated_at = now(),
   assigned_to = COALESCE(assigned_to, auth.uid()) WHERE id = p_ticket;
 INSERT INTO public.user_notifications(user_id, kind, title, body, url, ref_id)
 VALUES (t.user_id, 'support_reply', 'Nova resposta do Live Teká', t.reference || ' · ' || t.subject, '/contactar?t=' || t.id, t.id);
END $$;

CREATE OR REPLACE FUNCTION public.support_agent_update(p_ticket uuid, p_status text DEFAULT NULL, p_category text DEFAULT NULL, p_assign_me boolean DEFAULT false)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t public.support_tickets;
BEGIN
 IF NOT public.support_is_agent() THEN RAISE EXCEPTION 'forbidden'; END IF;
 IF p_status IS NOT NULL AND p_status NOT IN ('nova','pendente','em_analise','aguardando_utilizador','respondida','encerrada') THEN RAISE EXCEPTION 'invalid_status'; END IF;
 IF p_category IS NOT NULL AND p_category NOT IN ('geral','esclarecimentos','orientacoes','sugestoes','reclamacoes','parcerias') THEN RAISE EXCEPTION 'invalid_category'; END IF;
 SELECT * INTO t FROM public.support_tickets WHERE id = p_ticket FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
 IF p_category IS NOT NULL AND p_category <> t.category THEN
  UPDATE public.support_tickets SET category = p_category, updated_at = now() WHERE id = p_ticket;
  INSERT INTO public.support_ticket_events(ticket_id, actor_id, action, from_value, to_value) VALUES (p_ticket, auth.uid(), 'reclassified', t.category, p_category);
 END IF;
 IF p_status IS NOT NULL AND p_status <> t.status THEN
  UPDATE public.support_tickets SET status = p_status, user_unread = true, updated_at = now() WHERE id = p_ticket;
  INSERT INTO public.support_ticket_events(ticket_id, actor_id, action, from_value, to_value) VALUES (p_ticket, auth.uid(), 'status', t.status, p_status);
  INSERT INTO public.user_notifications(user_id, kind, title, body, url, ref_id)
  VALUES (t.user_id, 'support_status', 'Solicitação atualizada', t.reference || ' · estado: ' || replace(p_status,'_',' '), '/contactar?t=' || t.id, t.id);
 END IF;
 IF p_assign_me AND t.assigned_to IS DISTINCT FROM auth.uid() THEN
  UPDATE public.support_tickets SET assigned_to = auth.uid(), updated_at = now() WHERE id = p_ticket;
  INSERT INTO public.support_ticket_events(ticket_id, actor_id, action, from_value, to_value) VALUES (p_ticket, auth.uid(), 'assigned', t.assigned_to::text, auth.uid()::text);
 END IF;
END $$;

REVOKE EXECUTE ON FUNCTION public.support_create_ticket(text,text,text), public.support_my_thread(uuid), public.support_user_reply(uuid,text), public.support_agent_reply(uuid,text,text), public.support_agent_update(uuid,text,text,boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.support_create_ticket(text,text,text), public.support_my_thread(uuid), public.support_user_reply(uuid,text), public.support_agent_reply(uuid,text,text), public.support_agent_update(uuid,text,text,boolean) TO authenticated;

-- Existing messages are considered read; only subsequent messages produce unread badges.
ALTER TABLE public.conversations ADD COLUMN IF NOT EXISTS customer_read_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.conversations ADD COLUMN IF NOT EXISTS seller_read_at timestamptz NOT NULL DEFAULT now();
UPDATE public.conversations SET customer_read_at=last_message_at, seller_read_at=last_message_at
WHERE customer_read_at IS DISTINCT FROM last_message_at OR seller_read_at IS DISTINCT FROM last_message_at;

CREATE OR REPLACE FUNCTION public.chat_mark_read(p_conversation uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
 UPDATE public.conversations c
 SET customer_read_at=CASE WHEN c.customer_id=auth.uid() THEN now() ELSE c.customer_read_at END,
     seller_read_at=CASE WHEN EXISTS(SELECT 1 FROM public.stores s WHERE s.id=c.store_id AND s.owner_id=auth.uid()) THEN now() ELSE c.seller_read_at END
 WHERE c.id=p_conversation AND (c.customer_id=auth.uid() OR EXISTS(SELECT 1 FROM public.stores s WHERE s.id=c.store_id AND s.owner_id=auth.uid()))
 RETURNING c.id INTO v_id;
 IF v_id IS NULL THEN RAISE EXCEPTION 'not_found'; END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.chat_mark_read(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.chat_mark_read(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.notify_conversation_message()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.conversations; recipient uuid; sender_label text; snippet text;
BEGIN
 SELECT * INTO c FROM public.conversations WHERE id=NEW.conversation_id;
 IF NOT FOUND THEN RETURN NEW; END IF;
 SELECT s.owner_id INTO recipient FROM public.stores s WHERE s.id=c.store_id;
 IF c.customer_id=NEW.sender_id THEN
  SELECT s.name INTO sender_label FROM public.stores s WHERE s.id=c.store_id;
 ELSE
  recipient:=c.customer_id;
  SELECT p.display_name INTO sender_label FROM public.profiles p WHERE p.id=NEW.sender_id;
 END IF;
 IF recipient IS NULL OR recipient=NEW.sender_id THEN RETURN NEW; END IF;
 snippet:=left(btrim(NEW.text),160);
 INSERT INTO public.user_notifications(user_id,kind,title,body,url,ref_id)
 VALUES(recipient,'chat_message','Nova mensagem de ' || COALESCE(NULLIF(btrim(sender_label),''),'Live Teká'),snippet,'/chat?c=' || c.id::text,c.id);
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS messages_notify_participant ON public.messages;
CREATE TRIGGER messages_notify_participant AFTER INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION public.notify_conversation_message();
