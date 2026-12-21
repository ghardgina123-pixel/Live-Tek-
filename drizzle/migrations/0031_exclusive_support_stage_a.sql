CREATE OR REPLACE FUNCTION public.support_is_agent()
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
 SELECT auth.uid() IS NOT NULL
  AND (public.staff_inviter_valid(auth.uid()) OR public.staff_can('support.manage'))
$$;

CREATE OR REPLACE FUNCTION public.support_notify_agents(p_ticket uuid, p_kind text, p_title text, p_body text)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
 INSERT INTO public.user_notifications(user_id, kind, title, body, url, ref_id)
 SELECT recipients.user_id, p_kind, p_title, p_body, '/admin/comunicacao?t=' || p_ticket::text, p_ticket
 FROM (
  SELECT ur.user_id FROM public.user_roles ur
  WHERE ur.role='admin' AND public.staff_inviter_valid(ur.user_id)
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