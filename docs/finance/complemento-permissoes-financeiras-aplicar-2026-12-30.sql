-- LIVE TEKÁ — COMPLEMENTO DAS PERMISSÕES FINANCEIRAS (autorizado: «Sim, aplicar tudo»)
-- Corpo da proposta aprovada, com uma única correção detetada no ensaio: o gatilho
-- guard_status_admin_only também protege stores/products/couriers/properties/
-- real_estate_agencies, que mantêm a regra atual sem qualquer alteração.
-- Nenhuma instrução altera linhas de negócio.

-- 1. Corrigir as duas funções de gatilho existentes, sem novos gatilhos.

CREATE OR REPLACE FUNCTION public.guard_status_admin_only()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE allowed boolean := false;
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF;
  -- Lojas, produtos, entregadores, imóveis e imobiliárias partilham este gatilho:
  -- conservam exatamente a regra anterior (só o papel de administrador).
  IF TG_TABLE_SCHEMA <> 'public' OR TG_TABLE_NAME NOT IN ('store_subscriptions','agency_live_fees') THEN
    IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
      RAISE EXCEPTION 'status_change_admin_only';
    END IF;
    RETURN NEW;
  END IF;
  -- Somente o contexto já autenticado de serviço mantém a via do gateway/cron.
  IF auth.uid() IS NULL AND (auth.role() = 'service_role' OR current_setting('role',true) = 'service_role') THEN
    RETURN NEW;
  END IF;
  IF TG_TABLE_NAME = 'store_subscriptions' THEN
    allowed := CASE NEW.status::text
      WHEN 'active' THEN public.staff_can('finance.approve')
      WHEN 'rejected' THEN public.staff_can('finance.reject')
      WHEN 'cancelled' THEN public.staff_can('finance.reject') OR EXISTS (
        SELECT 1 FROM public.stores s WHERE s.id=OLD.store_id AND s.owner_id=auth.uid())
      ELSE false END;
    IF NEW.status::text = 'active' AND (
      OLD.verified_at IS NULL OR NOT COALESCE(public.is_trusted_payment_source(OLD.verified_source),false)) THEN
      RAISE EXCEPTION 'gateway_confirmation_required';
    END IF;
  ELSE
    allowed := CASE NEW.status::text
      WHEN 'approved' THEN public.staff_can('finance.approve')
      WHEN 'rejected' THEN public.staff_can('finance.reject')
      ELSE false END;
    -- Marcar 'paid' é reservado ao gateway, não à aprovação administrativa.
  END IF;
  IF NOT COALESCE(allowed,false) THEN RAISE EXCEPTION 'not_authorized'; END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.enforce_subscription_integrity()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE p record; allowed boolean := false; service_call boolean;
BEGIN
  service_call := auth.uid() IS NULL AND
    (auth.role()='service_role' OR current_setting('role',true)='service_role');
  IF TG_OP='INSERT' THEN
    SELECT * INTO p FROM public.subscription_plans WHERE code=NEW.plan AND is_active=true;
    IF p.id IS NULL THEN RAISE EXCEPTION 'plan_not_found'; END IF;
    NEW.price_aoa := p.price_aoa;
    IF NOT COALESCE(service_call,false) THEN
      -- Nem título de admin nem finance.approve pode criar pagamento confirmado.
      NEW.status := 'pending'; NEW.started_at := NULL; NEW.expires_at := NULL;
      NEW.grace_until := NULL; NEW.cancelled_at := NULL; NEW.external_id := NULL;
      NEW.raw_payload := NULL; NEW.verified_at := NULL; NEW.verified_source := NULL;
    END IF;
    RETURN NEW;
  END IF;
  IF COALESCE(service_call,false) THEN RETURN NEW; END IF;
  -- Campos de identidade/valor e evidência autenticada nunca são delegados.
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.store_id IS DISTINCT FROM OLD.store_id
    OR NEW.plan IS DISTINCT FROM OLD.plan OR NEW.price_aoa IS DISTINCT FROM OLD.price_aoa
    OR NEW.reference IS DISTINCT FROM OLD.reference
    OR NEW.verified_at IS DISTINCT FROM OLD.verified_at
    OR NEW.verified_source IS DISTINCT FROM OLD.verified_source THEN
    RAISE EXCEPTION 'subscription_protected_fields';
  END IF;
  allowed := CASE NEW.status::text
    WHEN 'active' THEN public.staff_can('finance.approve')
    WHEN 'rejected' THEN public.staff_can('finance.reject')
    WHEN 'cancelled' THEN public.staff_can('finance.reject') OR EXISTS (
      SELECT 1 FROM public.stores s WHERE s.id=OLD.store_id AND s.owner_id=auth.uid())
    ELSE false END;
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN allowed := false; END IF;
  IF COALESCE(allowed,false) THEN
    IF NEW.status::text='active' AND (OLD.verified_at IS NULL OR
      NOT COALESCE(public.is_trusted_payment_source(OLD.verified_source),false)) THEN
      RAISE EXCEPTION 'gateway_confirmation_required';
    END IF;
  ELSE
    -- Preservar a submissão de método/comprovativo do titular sem ativar o plano.
    IF NEW.status IS DISTINCT FROM OLD.status
      OR NEW.started_at IS DISTINCT FROM OLD.started_at
      OR NEW.expires_at IS DISTINCT FROM OLD.expires_at
      OR NEW.grace_until IS DISTINCT FROM OLD.grace_until
      OR NEW.external_id IS DISTINCT FROM OLD.external_id
      OR NEW.raw_payload IS DISTINCT FROM OLD.raw_payload
      OR NEW.cancelled_at IS DISTINCT FROM OLD.cancelled_at
      OR NEW.cancel_reason IS DISTINCT FROM OLD.cancel_reason THEN
      RAISE EXCEPTION 'subscription_protected_fields';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

-- 2. Os quatro RPCs adicionais usam permissões existentes, mantendo o titular.

CREATE OR REPLACE FUNCTION public.store_balance(_store_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_owner uuid; v_pending numeric; v_available numeric; v_fees numeric; v_pct numeric; v_ptype text;
BEGIN
  SELECT owner_id, partner_type::text INTO v_owner, v_ptype FROM public.stores WHERE id = _store_id;
  IF v_owner IS NULL THEN RAISE EXCEPTION 'store_not_found'; END IF;
  IF v_owner IS DISTINCT FROM auth.uid() AND NOT public.staff_can('finance.view') THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  SELECT COALESCE(SUM(net_aoa) FILTER (WHERE status = 'pending'), 0),
         COALESCE(SUM(net_aoa) FILTER (WHERE status = 'released'), 0),
         COALESCE(SUM(platform_fee_aoa), 0)
    INTO v_pending, v_available, v_fees
  FROM public.payouts WHERE store_id = _store_id;

  v_pct := COALESCE(public.store_commission_pct(_store_id), 10);

  RETURN jsonb_build_object(
    'partner_type', v_ptype,
    'commission_pct', v_pct,
    'pending_clearance_aoa', v_pending,
    'available_aoa', v_available,
    'platform_fees_aoa', v_fees
  );
END; $function$
;

CREATE OR REPLACE FUNCTION public.store_register_sale_document(_order_id uuid, _number text, _issued_at timestamp with time zone DEFAULT now(), _url text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_order record; v_store record; v_owner uuid; v_seq bigint; v_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF _number IS NULL OR btrim(_number) = '' THEN RAISE EXCEPTION 'invalid_document_number'; END IF;

  SELECT o.* INTO v_order FROM public.orders o WHERE o.id = _order_id;
  IF v_order.id IS NULL THEN RAISE EXCEPTION 'order_not_found'; END IF;

  SELECT s.id, s.name, s.phone, s.owner_id, sp.nif INTO v_store
    FROM public.stores s LEFT JOIN public.store_private sp ON sp.store_id = s.id
   WHERE s.id = v_order.store_id;
  v_owner := v_store.owner_id;

  IF v_owner IS DISTINCT FROM auth.uid() AND NOT public.staff_can('finance.invoice.register') THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  UPDATE public.orders
     SET sale_document_number = btrim(_number),
         sale_document_issued_at = COALESCE(_issued_at, now()),
         sale_document_url = _url
   WHERE id = _order_id;

  SELECT id INTO v_id FROM public.invoices
   WHERE order_id = _order_id AND issuer_kind = 'store' AND doc_kind = 'sale';

  IF v_id IS NOT NULL THEN
    UPDATE public.invoices
       SET reference = btrim(_number),
           issued_at = COALESCE(_issued_at, now()),
           subtotal_aoa = COALESCE(v_order.subtotal_aoa, 0),
           total_aoa = COALESCE(v_order.total_aoa, 0),
           updated_at = now()
     WHERE id = v_id;
    RETURN v_id;
  END IF;

  v_seq := public.next_invoice_number('VD');
  INSERT INTO public.invoices (
    issuer_kind, doc_kind, series, number, full_number, store_id, order_id,
    issuer_snapshot, customer_snapshot, subtotal_aoa, total_aoa,
    payment_method, reference, status, issued_at
  ) VALUES (
    'store', 'sale', 'VD', v_seq, 'VD-' || to_char(now(), 'YYYY') || '/' || lpad(v_seq::text, 6, '0'),
    v_order.store_id, _order_id,
    jsonb_build_object('kind', 'store', 'store_id', v_store.id, 'store_name', v_store.name,
                       'nif', v_store.nif, 'phone', v_store.phone),
    jsonb_build_object('customer_id', v_order.customer_id),
    COALESCE(v_order.subtotal_aoa, 0), COALESCE(v_order.total_aoa, 0),
    v_order.payment_method, btrim(_number), 'issued', COALESCE(_issued_at, now())
  ) RETURNING id INTO v_id;

  INSERT INTO public.invoice_items (invoice_id, description, quantity, unit_price_aoa, total_aoa)
  VALUES (v_id, 'Venda — pedido ' || left(_order_id::text, 8), 1,
          COALESCE(v_order.total_aoa, 0), COALESCE(v_order.total_aoa, 0));

  RETURN v_id;
END; $function$
;

CREATE OR REPLACE FUNCTION public.create_subscription_intent(_store_id uuid, _plan_code text, _payment_method text DEFAULT 'multicaixa_express'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_owner uuid;
  v_plan record;
  v_ref text;
  v_id uuid;
BEGIN
  SELECT owner_id INTO v_owner FROM public.stores WHERE id = _store_id;
  IF v_owner IS NULL THEN RAISE EXCEPTION 'store_not_found'; END IF;
  IF v_owner IS DISTINCT FROM auth.uid() AND NOT public.staff_can('finance.prepare') THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  SELECT * INTO v_plan FROM public.subscription_plans WHERE code = _plan_code AND is_active = true;
  IF v_plan.id IS NULL THEN RAISE EXCEPTION 'plan_not_found'; END IF;

  v_ref := 'SUB-' || upper(left(_plan_code, 3)) || '-' || upper(left(replace(_store_id::text, '-', ''), 6)) || '-' || to_char(now(), 'YYYYMMDDHH24MISS');

  INSERT INTO public.store_subscriptions (store_id, plan, status, price_aoa, payment_method, provider, reference)
  VALUES (_store_id, _plan_code, 'pending', v_plan.price_aoa, _payment_method, _payment_method, v_ref)
  RETURNING id INTO v_id;

  INSERT INTO public.admin_notifications (kind, subject, payload)
  VALUES ('subscription.requested', 'Novo pedido de subscrição',
          jsonb_build_object('store_id', _store_id, 'plan', _plan_code, 'reference', v_ref, 'amount_aoa', v_plan.price_aoa));

  RETURN jsonb_build_object(
    'subscription_id', v_id,
    'reference', v_ref,
    'plan_code', _plan_code,
    'plan_name', v_plan.name,
    'amount_aoa', v_plan.price_aoa,
    'status', 'pending',
    'payment_method', _payment_method
  );
END; $function$
;

CREATE OR REPLACE FUNCTION public.cancel_store_subscription(_store_id uuid, _reason text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_owner uuid; v_sub record;
BEGIN
  SELECT owner_id INTO v_owner FROM public.stores WHERE id = _store_id;
  IF v_owner IS NULL THEN RAISE EXCEPTION 'store_not_found'; END IF;
  IF v_owner IS DISTINCT FROM auth.uid() AND NOT public.staff_can('finance.reject') THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  SELECT * INTO v_sub FROM public.store_subscriptions
   WHERE store_id = _store_id AND plan <> 'signup_fee' AND status IN ('active','pending')
   ORDER BY (status = 'active') DESC, created_at DESC LIMIT 1;
  IF v_sub.id IS NULL THEN RETURN jsonb_build_object('ok', false, 'reason', 'no_subscription'); END IF;

  UPDATE public.store_subscriptions
     SET status = 'cancelled', cancelled_at = now(), cancel_reason = _reason,
         expires_at = now(), updated_at = now()
   WHERE id = v_sub.id;

  INSERT INTO public.user_notifications (user_id, kind, title, body, url, ref_id)
  VALUES (v_owner, 'subscription.cancelled', 'Subscrição cancelada',
          'O seu plano foi cancelado. As faturas anteriores continuam disponíveis.',
          '/lojista/subscricao', v_sub.id);

  RETURN jsonb_build_object('ok', true, 'subscription_id', v_sub.id, 'status', 'cancelled');
END; $function$
;

-- 3. Remover bypasses administrativos adjacentes; não dar escrita a finance.view.

CREATE OR REPLACE FUNCTION public.enforce_signup_fee_amount()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_due numeric;
BEGIN
  SELECT signup_fee_aoa INTO v_due FROM public.stores WHERE id = NEW.store_id;
  IF v_due IS NULL OR v_due <= 0 THEN RAISE EXCEPTION 'signup_fee_not_applicable'; END IF;
  NEW.amount_aoa := v_due;
  IF auth.uid() IS NOT NULL AND NOT public.staff_inviter_valid(auth.uid()) THEN
    NEW.status := 'pending';
    NEW.reviewed_by := NULL; NEW.reviewed_at := NULL;
  END IF;
  RETURN NEW;
END; $function$
;

CREATE OR REPLACE FUNCTION public.guard_payment_intent_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.staff_inviter_valid(auth.uid()) THEN
    RAISE EXCEPTION 'payment_intent_immutable';
  END IF;
  RETURN NEW;
END; $function$
;

CREATE OR REPLACE FUNCTION public.enforce_payment_intent_integrity()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE o record; split jsonb;
BEGIN
  SELECT id, customer_id, store_id, subtotal_aoa, shipping_aoa, total_aoa, status INTO o
    FROM public.orders WHERE id = NEW.order_id;
  IF o.id IS NULL THEN RAISE EXCEPTION 'order_not_found'; END IF;

  IF auth.uid() IS NOT NULL THEN
    IF o.customer_id <> auth.uid() AND NOT public.staff_inviter_valid(auth.uid()) THEN
      RAISE EXCEPTION 'not_authorized';
    END IF;
    IF o.status <> 'pending'::order_status THEN RAISE EXCEPTION 'order_not_payable'; END IF;
    NEW.status := 'pending';
  END IF;

  split := public.calc_transaction_split(o.store_id, COALESCE(o.subtotal_aoa, 0));
  NEW.amount_aoa       := ROUND(COALESCE(o.total_aoa, 0), 2);
  NEW.shipping_aoa     := ROUND(COALESCE(o.shipping_aoa, 0), 2);
  NEW.commission_pct   := (split->>'commission_pct')::numeric;
  NEW.platform_fee_aoa := (split->>'platform_fee_aoa')::numeric;
  NEW.store_amount_aoa := (split->>'net_aoa')::numeric;
  IF NEW.reference IS NULL OR length(trim(NEW.reference)) = 0 THEN
    NEW.reference := 'LM-' || upper(left(replace(o.id::text,'-',''), 8)) || '-' || to_char(now(),'YYYYMMDDHH24MISS');
  END IF;
  RETURN NEW;
END; $function$
;

CREATE OR REPLACE FUNCTION public.guard_order_status_transition()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_is_admin boolean;
  v_is_seller boolean;
  v_is_courier boolean;
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;
  IF auth.uid() IS NULL AND current_user IN ('service_role','postgres','supabase_admin') THEN
    RETURN NEW;
  END IF;
  v_is_admin := public.staff_inviter_valid(auth.uid());
  IF v_is_admin THEN
    RETURN NEW;
  END IF;
  SELECT EXISTS (
    SELECT 1 FROM public.stores s
    WHERE s.id = NEW.store_id AND s.owner_id = auth.uid()
  ) INTO v_is_seller;
  IF v_is_seller THEN
    IF NEW.status NOT IN ('preparing'::order_status, 'shipped'::order_status, 'cancelled'::order_status) THEN
      RAISE EXCEPTION 'order_status_not_allowed_for_seller';
    END IF;
    IF OLD.status = 'pending'::order_status AND NEW.status <> 'cancelled'::order_status THEN
      RAISE EXCEPTION 'seller_cannot_bypass_payment';
    END IF;
    RETURN NEW;
  END IF;
  SELECT EXISTS (
    SELECT 1 FROM public.deliveries d
    JOIN public.couriers c ON c.id = d.courier_id
    WHERE d.order_id = NEW.id AND c.user_id = auth.uid()
  ) INTO v_is_courier;
  IF v_is_courier THEN
    IF NEW.status = 'delivered'::order_status
       AND OLD.status IN ('paid'::order_status, 'preparing'::order_status, 'shipped'::order_status) THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'order_status_not_allowed_for_courier';
  END IF;
  RAISE EXCEPTION 'order_status_change_not_authorized';
END $function$
;

-- 4. Leituras restantes: mesmos titulares, autorização administrativa explícita.

ALTER POLICY "affiliate_accounts_select_own" ON public."affiliate_accounts" TO authenticated
USING (((user_id = auth.uid()) OR (SELECT public.staff_can('finance.view'))));

ALTER POLICY "affiliate_referrals_select_own" ON public."affiliate_referrals" TO authenticated
USING (((SELECT public.staff_can('finance.view')) OR (referred_user_id = auth.uid()) OR (EXISTS ( SELECT 1
   FROM affiliate_accounts a
  WHERE ((a.id = affiliate_referrals.affiliate_id) AND (a.user_id = auth.uid()))))));

ALTER POLICY "agency_live_fees_select" ON public."agency_live_fees" TO authenticated
USING (((SELECT public.staff_can('finance.view')) OR (EXISTS ( SELECT 1
   FROM real_estate_agencies a
  WHERE ((a.id = agency_live_fees.agency_id) AND (a.owner_id = auth.uid()))))));

ALTER POLICY "cfp_admin_select" ON public."customer_fiscal_profiles" TO authenticated
USING ((SELECT public.staff_inviter_valid((SELECT auth.uid()))));

ALTER POLICY "exchange_rates_admin_write" ON public."exchange_rates" TO authenticated
USING ((SELECT public.staff_inviter_valid((SELECT auth.uid()))))
WITH CHECK ((SELECT public.staff_inviter_valid((SELECT auth.uid()))));

ALTER POLICY "subscription_proofs_delete_owner" ON storage."objects" TO authenticated
USING (((bucket_id = 'subscription-proofs'::text) AND ((SELECT public.staff_inviter_valid((SELECT auth.uid()))) OR (owner = auth.uid()))));

ALTER POLICY "subscription_proofs_owner_select" ON storage."objects" TO authenticated
USING (((bucket_id = 'subscription-proofs'::text) AND ((SELECT public.staff_can('finance.view')) OR (EXISTS ( SELECT 1
   FROM stores s
  WHERE ((s.owner_id = auth.uid()) AND ((s.id)::text = (storage.foldername(objects.name))[1])))))));

ALTER POLICY "order_items_select" ON public."order_items" TO authenticated
USING ((EXISTS ( SELECT 1
   FROM (orders o
     LEFT JOIN stores s ON ((s.id = o.store_id)))
  WHERE ((o.id = order_items.order_id) AND ((o.customer_id = auth.uid()) OR (s.owner_id = auth.uid()) OR (SELECT public.staff_can('finance.view')))))));

ALTER POLICY "orders_select_customer_or_seller" ON public."orders" TO authenticated
USING (((customer_id = auth.uid()) OR (SELECT public.staff_can('finance.view')) OR (EXISTS ( SELECT 1
   FROM stores s
  WHERE ((s.id = orders.store_id) AND (s.owner_id = auth.uid()))))));

ALTER POLICY "orders_update_seller_or_admin" ON public."orders" TO authenticated
USING (((SELECT public.staff_inviter_valid((SELECT auth.uid()))) OR (EXISTS ( SELECT 1
   FROM stores s
  WHERE ((s.id = orders.store_id) AND (s.owner_id = auth.uid()))))))
WITH CHECK (((SELECT public.staff_inviter_valid((SELECT auth.uid()))) OR ((EXISTS ( SELECT 1
   FROM stores s
  WHERE ((s.id = orders.store_id) AND (s.owner_id = auth.uid())))) AND (status <> 'paid'::order_status))));

ALTER POLICY "payment_methods_admin_write" ON public."payment_methods" TO authenticated
USING ((SELECT public.staff_inviter_valid((SELECT auth.uid()))))
WITH CHECK ((SELECT public.staff_inviter_valid((SELECT auth.uid()))));

ALTER POLICY "agency_private_select_owner_admin" ON public."real_estate_agency_private" TO authenticated
USING (((SELECT public.staff_inviter_valid((SELECT auth.uid()))) OR (EXISTS ( SELECT 1
   FROM real_estate_agencies a
  WHERE ((a.id = real_estate_agency_private.agency_id) AND (a.owner_id = auth.uid()))))));

ALTER POLICY "agency_private_update_owner_admin" ON public."real_estate_agency_private" TO authenticated
USING (((SELECT public.staff_inviter_valid((SELECT auth.uid()))) OR (EXISTS ( SELECT 1
   FROM real_estate_agencies a
  WHERE ((a.id = real_estate_agency_private.agency_id) AND (a.owner_id = auth.uid()))))));

ALTER POLICY "store_private_owner_or_admin_select" ON public."store_private" TO authenticated
USING (((SELECT public.staff_can('finance.view')) OR (EXISTS ( SELECT 1
   FROM stores s
  WHERE ((s.id = store_private.store_id) AND (s.owner_id = auth.uid()))))));

ALTER POLICY "store_private_owner_update" ON public."store_private" TO authenticated
USING (((SELECT public.staff_inviter_valid((SELECT auth.uid()))) OR (EXISTS ( SELECT 1
   FROM stores s
  WHERE ((s.id = store_private.store_id) AND (s.owner_id = auth.uid()))))))
WITH CHECK (((SELECT public.staff_inviter_valid((SELECT auth.uid()))) OR (EXISTS ( SELECT 1
   FROM stores s
  WHERE ((s.id = store_private.store_id) AND (s.owner_id = auth.uid()))))));

ALTER POLICY "ssf_owner_select" ON public."store_signup_fees" TO authenticated
USING (((SELECT public.staff_can('finance.view')) OR (EXISTS ( SELECT 1
   FROM stores s
  WHERE ((s.id = store_signup_fees.store_id) AND (s.owner_id = auth.uid()))))));

ALTER POLICY "store_subs_select_owner_or_admin" ON public."store_subscriptions" TO authenticated
USING (((SELECT public.staff_can('finance.view')) OR (EXISTS ( SELECT 1
   FROM stores s
  WHERE ((s.id = store_subscriptions.store_id) AND (s.owner_id = auth.uid()))))));

ALTER POLICY "history_owner_read" ON public."subscription_history" TO authenticated
USING (((EXISTS ( SELECT 1
   FROM stores s
  WHERE ((s.id = subscription_history.store_id) AND (s.owner_id = auth.uid())))) OR (SELECT public.staff_can('finance.view'))));

ALTER POLICY "sub_logs_admin_read" ON public."subscription_logs" TO authenticated
USING ((SELECT public.staff_can('finance.view')));

ALTER POLICY "sub_notif_owner_read" ON public."subscription_notifications" TO authenticated
USING (((EXISTS ( SELECT 1
   FROM stores s
  WHERE ((s.id = subscription_notifications.store_id) AND (s.owner_id = auth.uid())))) OR (SELECT public.staff_can('finance.view'))));

ALTER POLICY "plans_admin_manage" ON public."subscription_plans" TO authenticated
USING ((SELECT public.staff_inviter_valid((SELECT auth.uid()))))
WITH CHECK ((SELECT public.staff_inviter_valid((SELECT auth.uid()))));

-- 5. Decisões só pelos RPCs; retirar o UPDATE de estado ao cliente.
-- Inclui concessões por coluna já existentes; reatribui apenas método/comprovativo.
REVOKE UPDATE ON public.store_subscriptions, public.store_signup_fees, public.agency_live_fees FROM authenticated;

REVOKE UPDATE ("id", "store_id", "plan", "status", "price_aoa", "payment_method", "proof_url", "started_at", "expires_at", "created_at", "updated_at", "rejection_reason", "reference", "external_id", "provider", "raw_payload", "cancelled_at", "cancel_reason", "grace_until", "verified_at", "verified_source") ON public.store_subscriptions FROM authenticated;

REVOKE UPDATE ("id", "store_id", "amount_aoa", "method", "reference", "proof_url", "status", "reviewed_by", "reviewed_at", "rejection_reason", "created_at", "updated_at") ON public.store_signup_fees FROM authenticated;

REVOKE UPDATE ("id", "agency_id", "live_id", "property_id", "amount_aoa", "status", "payment_method", "proof_url", "rejection_reason", "approved_at", "created_at", "updated_at", "verified_at", "verified_source") ON public.agency_live_fees FROM authenticated;

GRANT UPDATE (payment_method, proof_url) ON public.store_subscriptions TO authenticated;
GRANT UPDATE (payment_method, proof_url) ON public.agency_live_fees TO authenticated;
-- Os SELECT e as políticas do titular continuam em vigor.
-- Não se concede UPDATE da taxa de adesão ao titular: já não tinha política.
-- SECURITY DEFINER mantém os RPCs de decisão funcionais sem UPDATE do cliente.

-- 6. Avisos administrativos: só consulta financeira recebe eventos financeiros.
-- Divisão da política ALL existente, sem duplicar autoridade de permissões.
DROP POLICY admin_notif_admin_only ON public.admin_notifications;
CREATE POLICY admin_notif_read ON public.admin_notifications FOR SELECT TO authenticated
USING ((SELECT public.staff_inviter_valid((SELECT auth.uid()))) OR
  (kind IN ('subscription.requested','payment.completed','payout.requested') AND (SELECT public.staff_can('finance.view'))));
CREATE POLICY admin_notif_insert ON public.admin_notifications FOR INSERT TO authenticated
WITH CHECK ((SELECT public.staff_inviter_valid((SELECT auth.uid()))));
CREATE POLICY admin_notif_update ON public.admin_notifications FOR UPDATE TO authenticated
USING ((SELECT public.staff_inviter_valid((SELECT auth.uid()))))
WITH CHECK ((SELECT public.staff_inviter_valid((SELECT auth.uid()))));
CREATE POLICY admin_notif_delete ON public.admin_notifications FOR DELETE TO authenticated
USING ((SELECT public.staff_inviter_valid((SELECT auth.uid()))));

-- 7. Canal privado de subscrições: mesma autorização financeira do SELECT.

CREATE OR REPLACE FUNCTION public.can_access_realtime_topic(_topic text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE uid uuid := auth.uid(); v_id text;
BEGIN
  IF uid IS NULL OR _topic IS NULL THEN RETURN false; END IF;

  -- tópicos pessoais: notif-<uid> / notify-<uid>
  IF _topic = 'notif-' || uid::text OR _topic = 'notify-' || uid::text THEN RETURN true; END IF;

  -- painéis de gestão: apenas admin
  IF _topic = 'admin-subscriptions' THEN RETURN public.staff_can('finance.view'); END IF;
  IF _topic LIKE 'admin-%' THEN RETURN public.has_role(uid, 'admin'::app_role); END IF;

  -- conversas privadas: conv-<id> / chat-presence-<id>
  IF _topic LIKE 'conv-%' OR _topic LIKE 'chat-presence-%' THEN
    v_id := regexp_replace(_topic, '^(conv-|chat-presence-)', '');
    IF v_id !~ '^[0-9a-fA-F-]{36}$' THEN RETURN _topic = 'conv-list'; END IF;
    RETURN EXISTS (
      SELECT 1 FROM public.conversations c
      LEFT JOIN public.stores s ON s.id = c.store_id
      WHERE c.id = v_id::uuid AND (c.customer_id = uid OR s.owner_id = uid));
  END IF;

  -- painel do lojista / subscrições da loja
  IF _topic LIKE 'lojista-lives-%' OR _topic LIKE 'store-subs-%' THEN
    v_id := regexp_replace(_topic, '^(lojista-lives-|store-subs-)', '');
    IF v_id !~ '^[0-9a-fA-F-]{36}$' THEN RETURN false; END IF;
    RETURN EXISTS (SELECT 1 FROM public.stores s WHERE s.id = v_id::uuid AND s.owner_id = uid)
        OR CASE WHEN _topic LIKE 'store-subs-%' THEN public.staff_can('finance.view') ELSE public.has_role(uid, 'admin'::app_role) END;
  END IF;

  -- rastreio de entrega: apenas participantes
  IF _topic LIKE 'track-%' THEN
    v_id := regexp_replace(_topic, '^track-', '');
    IF v_id !~ '^[0-9a-fA-F-]{36}$' THEN RETURN false; END IF;
    RETURN public.is_delivery_participant(v_id::uuid, uid);
  END IF;

  -- lives públicas (chat/câmaras) e listagem pública
  IF _topic LIKE 'live-%' OR _topic LIKE 'live-cam-%' OR _topic = 'home-lives' THEN RETURN true; END IF;

  -- painel de produção da live: dono da loja da live ou admin
  IF _topic LIKE 'lojista-live-%' OR _topic LIKE 'live-events-%' THEN
    v_id := regexp_replace(_topic, '^(lojista-live-|live-events-)', '');
    IF v_id !~ '^[0-9a-fA-F-]{36}$' THEN RETURN false; END IF;
    RETURN EXISTS (
      SELECT 1 FROM public.lives l JOIN public.stores s ON s.id = l.store_id
      WHERE l.id = v_id::uuid AND s.owner_id = uid)
      OR public.has_role(uid, 'admin'::app_role);
  END IF;

  RETURN false;
END; $function$
;

-- 8. Funções de gatilho não são APIs públicas (sem alterar os gatilhos).
REVOKE EXECUTE ON FUNCTION public.guard_status_admin_only(), public.enforce_subscription_integrity(),
  public.enforce_signup_fee_amount(), public.guard_payment_intent_update(),
  public.enforce_payment_intent_integrity(), public.guard_order_status_transition()
FROM PUBLIC, anon, authenticated;
-- Não conceder EXECUTE aos helpers de gateway. Continuam privados como antes.
-- Não alterar has_role, staff_can, staff_inviter_valid nem módulos financeiros validados.
-- Aprovação/rejeição do CRM deve passar por admin_reprocess_subscription, nunca por UPDATE.
