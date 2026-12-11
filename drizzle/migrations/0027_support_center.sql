CREATE TABLE public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text NOT NULL UNIQUE DEFAULT ('LT-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8))),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (category IN ('geral','esclarecimentos','orientacoes','sugestoes','reclamacoes','parcerias')),
  subject text NOT NULL CHECK (char_length(btrim(subject)) BETWEEN 3 AND 160),
  status text NOT NULL DEFAULT 'nova' CHECK (status IN ('nova','pendente','em_analise','aguardando_utilizador','respondida','encerrada')),
  assigned_to uuid REFERENCES auth.users(id),
  user_unread boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX support_tickets_user_idx ON public.support_tickets(user_id, updated_at DESC);
CREATE INDEX support_tickets_cat_idx ON public.support_tickets(category, status, updated_at DESC);
CREATE INDEX support_tickets_assigned_idx ON public.support_tickets(assigned_to);

CREATE TABLE public.support_ticket_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES auth.users(id),
  from_staff boolean NOT NULL DEFAULT false,
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 5000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX support_msgs_ticket_idx ON public.support_ticket_messages(ticket_id, created_at);
CREATE INDEX support_msgs_author_idx ON public.support_ticket_messages(author_id);

CREATE TABLE public.support_ticket_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  actor_id uuid NOT NULL REFERENCES auth.users(id),
  action text NOT NULL,
  from_value text,
  to_value text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX support_events_ticket_idx ON public.support_ticket_events(ticket_id, created_at);
CREATE INDEX support_events_actor_idx ON public.support_ticket_events(actor_id);
CREATE TRIGGER support_events_immutable BEFORE UPDATE OR DELETE ON public.support_ticket_events FOR EACH ROW EXECUTE FUNCTION public.block_mutation();
CREATE TRIGGER support_msgs_immutable BEFORE UPDATE OR DELETE ON public.support_ticket_messages FOR EACH ROW EXECUTE FUNCTION public.block_mutation();

ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_ticket_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_ticket_events ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.support_is_agent() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
$$ SELECT auth.uid() IS NOT NULL AND public.has_role(auth.uid(),'admin') $$;
REVOKE EXECUTE ON FUNCTION public.support_is_agent() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.support_is_agent() TO authenticated, service_role;

-- Tickets: owner reads own; agents read all. Writes only through RPCs.
CREATE POLICY support_tickets_select ON public.support_tickets FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.support_is_agent()));
-- Messages/events: agents only (users read their thread via RPC without staff identity).
CREATE POLICY support_msgs_select ON public.support_ticket_messages FOR SELECT TO authenticated
  USING ((select public.support_is_agent()));
CREATE POLICY support_events_select ON public.support_ticket_events FOR SELECT TO authenticated
  USING ((select public.support_is_agent()));

CREATE OR REPLACE FUNCTION public.support_create_ticket(p_category text, p_subject text, p_body text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid(); t public.support_tickets;
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  INSERT INTO public.support_tickets(user_id, category, subject) VALUES (u, p_category, btrim(p_subject)) RETURNING * INTO t;
  INSERT INTO public.support_ticket_messages(ticket_id, author_id, from_staff, body) VALUES (t.id, u, false, btrim(p_body));
  INSERT INTO public.support_ticket_events(ticket_id, actor_id, action, to_value) VALUES (t.id, u, 'created', p_category);
  RETURN jsonb_build_object('id', t.id, 'reference', t.reference);
END $$;

CREATE OR REPLACE FUNCTION public.support_my_thread(p_ticket uuid)
RETURNS TABLE(id uuid, from_live_teka boolean, body text, created_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.support_tickets t WHERE t.id = p_ticket AND t.user_id = auth.uid()) THEN
    RAISE EXCEPTION 'not_found';
  END IF;
  UPDATE public.support_tickets SET user_unread = false WHERE support_tickets.id = p_ticket;
  RETURN QUERY SELECT m.id, m.from_staff, m.body, m.created_at FROM public.support_ticket_messages m
    WHERE m.ticket_id = p_ticket ORDER BY m.created_at;
END $$;

CREATE OR REPLACE FUNCTION public.support_user_reply(p_ticket uuid, p_body text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t public.support_tickets;
BEGIN
  SELECT * INTO t FROM public.support_tickets WHERE id = p_ticket AND user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  IF t.status = 'encerrada' THEN RAISE EXCEPTION 'ticket_closed'; END IF;
  INSERT INTO public.support_ticket_messages(ticket_id, author_id, from_staff, body) VALUES (p_ticket, auth.uid(), false, btrim(p_body));
  UPDATE public.support_tickets SET status = 'pendente', updated_at = now() WHERE id = p_ticket;
END $$;

CREATE OR REPLACE FUNCTION public.support_agent_reply(p_ticket uuid, p_body text, p_status text DEFAULT 'respondida')
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t public.support_tickets;
BEGIN
  IF NOT public.support_is_agent() THEN RAISE EXCEPTION 'forbidden'; END IF;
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
  IF p_assign_me THEN
    UPDATE public.support_tickets SET assigned_to = auth.uid(), updated_at = now() WHERE id = p_ticket;
    INSERT INTO public.support_ticket_events(ticket_id, actor_id, action, from_value, to_value) VALUES (p_ticket, auth.uid(), 'assigned', t.assigned_to::text, auth.uid()::text);
  END IF;
END $$;

REVOKE EXECUTE ON FUNCTION public.support_create_ticket(text,text,text), public.support_my_thread(uuid), public.support_user_reply(uuid,text), public.support_agent_reply(uuid,text,text), public.support_agent_update(uuid,text,text,boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.support_create_ticket(text,text,text), public.support_my_thread(uuid), public.support_user_reply(uuid,text), public.support_agent_reply(uuid,text,text), public.support_agent_update(uuid,text,text,boolean) TO authenticated;