ALTER POLICY staff_changes_read ON public.staff_change_requests
TO authenticated
USING(
  requested_by=(select auth.uid())
  OR (operation<>'limits.change' AND (select public.staff_can('team.read')))
  OR (operation='limits.change' AND (select public.staff_can('limits.review')))
);