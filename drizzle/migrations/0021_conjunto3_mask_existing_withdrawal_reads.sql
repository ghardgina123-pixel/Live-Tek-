-- Acesso de consulta aos snapshots existentes sem os modificar.
CREATE OR REPLACE FUNCTION public.finance_withdrawal_consultation(_kind text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE res jsonb; BEGIN
 IF NOT public.staff_can('finance.view') THEN RAISE EXCEPTION 'not_authorized'; END IF;
 IF _kind='store' THEN
 SELECT coalesce(jsonb_agg(row),'[]') INTO res FROM (
 SELECT jsonb_build_object('id',w.id,'store_id',w.store_id,'amount_aoa',w.amount_aoa,'status',w.status,'created_at',w.created_at,'bank_reference',w.bank_reference,'rejection_reason',w.rejection_reason,'stores',jsonb_build_object('name',s.name),
 'destination',jsonb_build_object('holder',w.destination->>'holder','bank',w.destination->>'bank','currency',w.destination->>'currency','iban',public.finance_mask(w.destination->>'iban'),'account',public.finance_mask(w.destination->>'account'),'bi',public.finance_mask(w.destination->>'bi'),'version',w.destination->'version')) row
 FROM public.store_withdrawals w JOIN public.stores s ON s.id=w.store_id ORDER BY w.created_at DESC LIMIT 100) rows;
 ELSIF _kind='payout' THEN
 SELECT coalesce(jsonb_agg(row),'[]') INTO res FROM (
 SELECT jsonb_build_object('id',w.id,'note',w.note,'destination',jsonb_build_object('holder',w.destination->>'holder','bank',w.destination->>'bank','currency',w.destination->>'currency','iban',public.finance_mask(w.destination->>'iban'),'account',public.finance_mask(w.destination->>'account'),'bi',public.finance_mask(w.destination->>'bi'),'version',w.destination->'version')) row
 FROM public.payout_requests w ORDER BY w.created_at DESC LIMIT 200) rows;
 ELSE RAISE EXCEPTION 'invalid_kind'; END IF; RETURN res;
END; $$;
REVOKE ALL ON FUNCTION public.finance_withdrawal_consultation(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.finance_withdrawal_consultation(text) TO authenticated;
-- Os titulares continuam a ler os seus snapshots; leitura administrativa passa pela projeção mascarada.
CREATE POLICY finance_store_snapshot_read_scope ON public.store_withdrawals AS RESTRICTIVE FOR SELECT TO authenticated
 USING(EXISTS(SELECT 1 FROM public.stores s WHERE s.id=store_id AND s.owner_id=auth.uid()));
CREATE POLICY finance_payout_snapshot_read_scope ON public.payout_requests AS RESTRICTIVE FOR SELECT TO authenticated USING(user_id=auth.uid());
