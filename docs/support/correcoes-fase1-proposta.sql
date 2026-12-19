-- LIVE TEKÁ — FASE 1 — PROPOSTA DE CORREÇÕES DO CENTRO DE COMUNICAÇÃO E DO CHAT
-- ESTADO: APLICADO na base real em 18/12/2026 como drizzle/migrations/0029_support_chat_phase1_fixes.sql.
-- CORRIGIDO em 19/12/2026 por 0030_chat_participants_grant_and_notification_fix.sql: a permissão
-- GRANT UPDATE(customer_id,store_id) do ponto 3 foi retirada (contradizia o trigger) e o aviso do
-- chat deixou de duplicar o aviso "enquanto offline". Este ficheiro fica só como referência histórica.
-- Não toca Ledger, levantamentos, payouts, comissões, limites, auditoria financeira nem pagamentos.
-- Não apaga nem altera dados existentes.
BEGIN;

-- 1) Segunda barreira: as contas autenticadas só leem; toda a escrita continua a passar pelas RPCs.
--    A coluna assigned_to (quem assumiu o pedido) deixa de ser legível diretamente.
REVOKE ALL ON public.support_tickets, public.support_ticket_messages, public.support_ticket_events FROM authenticated;
GRANT SELECT ON public.support_ticket_messages, public.support_ticket_events TO authenticated;
GRANT SELECT(id,reference,user_id,category,subject,status,user_unread,created_at,updated_at)
 ON public.support_tickets TO authenticated;

-- 2) O responsável interno só é devolvido a quem atende.
CREATE OR REPLACE FUNCTION public.support_agent_assignments(p_tickets uuid[])
RETURNS TABLE(ticket_id uuid, assigned_to uuid)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF NOT public.support_is_agent() THEN RAISE EXCEPTION 'forbidden'; END IF;
 IF p_tickets IS NULL OR cardinality(p_tickets) > 200 THEN RAISE EXCEPTION 'invalid_request'; END IF;
 RETURN QUERY SELECT t.id, t.assigned_to FROM public.support_tickets t WHERE t.id = ANY(p_tickets);
END $$;
REVOKE EXECUTE ON FUNCTION public.support_agent_assignments(uuid[]) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.support_agent_assignments(uuid[]) TO authenticated;

-- 3) Chat: as marcas de leitura e a data da última mensagem só mudam por chat_mark_read e pelo
--    trigger existente. Mantém-se a permissão mínima de que o envio de campanhas do CRM depende,
--    mas os participantes de uma conversa deixam de poder ser trocados.
REVOKE UPDATE ON public.conversations FROM authenticated;
GRANT UPDATE(customer_id,store_id) ON public.conversations TO authenticated;
CREATE OR REPLACE FUNCTION public.conversations_participants_immutable() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF NEW.customer_id IS DISTINCT FROM OLD.customer_id OR NEW.store_id IS DISTINCT FROM OLD.store_id THEN
  RAISE EXCEPTION 'conversation_participants_immutable';
 END IF;
 RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.conversations_participants_immutable() FROM public, anon, authenticated;
DROP TRIGGER IF EXISTS conversations_participants_immutable ON public.conversations;
CREATE TRIGGER conversations_participants_immutable BEFORE UPDATE OF customer_id, store_id ON public.conversations
 FOR EACH ROW EXECUTE FUNCTION public.conversations_participants_immutable();

-- 4) Tema guardado por conta: a regra por linha já limita a leitura ao próprio; falta a permissão da coluna.
GRANT SELECT(theme_preference) ON public.profiles TO authenticated;

-- 5) Aviso de nova mensagem: o título passa a identificar quem enviou (cliente -> nome do cliente;
--    loja -> nome da loja), em vez de mostrar à loja o seu próprio nome e ao cliente o nome pessoal do lojista.
CREATE OR REPLACE FUNCTION public.notify_conversation_message()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.conversations; owner uuid; recipient uuid; sender_label text; snippet text;
BEGIN
 SELECT * INTO c FROM public.conversations WHERE id=NEW.conversation_id;
 IF NOT FOUND THEN RETURN NEW; END IF;
 SELECT s.owner_id INTO owner FROM public.stores s WHERE s.id=c.store_id;
 IF c.customer_id=NEW.sender_id THEN
  recipient:=owner;
  SELECT p.display_name INTO sender_label FROM public.profiles p WHERE p.id=NEW.sender_id;
  sender_label:=COALESCE(NULLIF(btrim(sender_label),''),'um cliente');
 ELSE
  recipient:=c.customer_id;
  SELECT s.name INTO sender_label FROM public.stores s WHERE s.id=c.store_id;
  sender_label:=COALESCE(NULLIF(btrim(sender_label),''),'uma loja');
 END IF;
 IF recipient IS NULL OR recipient=NEW.sender_id THEN RETURN NEW; END IF;
 snippet:=left(btrim(NEW.text),160);
 INSERT INTO public.user_notifications(user_id,kind,title,body,url,ref_id)
 VALUES(recipient,'chat_message','Nova mensagem de ' || sender_label,snippet,'/chat?c=' || c.id::text,c.id);
 RETURN NEW;
END $$;

COMMIT;

-- REVERSÃO (não destrutiva; repõe as permissões anteriores e a função anterior da migration 0028):
--  GRANT ALL ON public.support_tickets, public.support_ticket_messages, public.support_ticket_events TO authenticated;
--  DROP FUNCTION public.support_agent_assignments(uuid[]);
--  DROP TRIGGER conversations_participants_immutable ON public.conversations;
--  DROP FUNCTION public.conversations_participants_immutable();
--  GRANT UPDATE ON public.conversations TO authenticated;
--  REVOKE SELECT(theme_preference) ON public.profiles FROM authenticated;
--  e reexecutar a definição de notify_conversation_message de drizzle/migrations/0028_support_center_completion.sql.
