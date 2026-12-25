-- ISOLATED AUTHORIZATION FIXTURE ONLY: schema shapes, current function definitions, no live rows.
create role authenticated; create role anon; create schema auth;
create table auth.users(id uuid, email text, email_confirmed_at timestamptz); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid',true),'')::uuid $$;
grant usage on schema public,auth to authenticated,anon; grant execute on function auth.uid() to authenticated,anon;
create type affiliate_commission_status as enum ('pending','released','paid','cancelled');
create type affiliate_referral_kind as enum ('user','store');
create type agency_live_fee_status as enum ('pending','paid','approved','rejected');
create type agency_status as enum ('pending','active','rejected','suspended');
create type app_role as enum ('customer','seller','admin');
create type courier_status as enum ('pending','active','rejected','suspended');
create type courier_type as enum ('motoboy','carro','van','empresa');
create type listing_type as enum ('venda','arrendamento');
create type live_status as enum ('scheduled','live','ended');
create type order_status as enum ('pending','paid','preparing','shipped','delivered','cancelled');
create type partner_type as enum ('retail','service');
create type payout_status as enum ('pending','released','failed');
create type product_status as enum ('pending','approved','rejected');
create type property_status as enum ('pending','approved','rejected','sold','rented');
create type property_type as enum ('casa','apartamento','terreno','comercial','escritorio');
create type store_status as enum ('pending','active','rejected');
create type visit_request_status as enum ('pending','confirmed','rejected','done');
create table affiliate_accounts("id" uuid,"user_id" uuid,"code" text,"is_active" boolean,"created_at" timestamp with time zone,"updated_at" timestamp with time zone);
create table affiliate_commissions("id" uuid,"affiliate_id" uuid,"referral_id" uuid,"source" text,"order_id" uuid,"subscription_id" uuid,"base_aoa" numeric(12,2),"rate_pct" numeric(5,2),"amount_aoa" numeric(12,2),"status" affiliate_commission_status,"note" text,"created_at" timestamp with time zone,"updated_at" timestamp with time zone);
create table agency_live_fees("id" uuid,"agency_id" uuid,"live_id" uuid,"property_id" uuid,"amount_aoa" numeric,"status" agency_live_fee_status,"payment_method" text,"proof_url" text,"rejection_reason" text,"approved_at" timestamp with time zone,"created_at" timestamp with time zone,"updated_at" timestamp with time zone,"verified_at" timestamp with time zone,"verified_source" text);
create table financial_settings("id" boolean,"min_withdrawal_aoa" numeric,"updated_at" timestamp with time zone);
create table invoice_items("id" uuid,"invoice_id" uuid,"description" text,"quantity" numeric,"unit_price_aoa" numeric,"total_aoa" numeric,"created_at" timestamp with time zone,"updated_at" timestamp with time zone);
create table invoice_series("id" uuid,"code" text,"prefix" text,"issuer_kind" text,"doc_kind" text,"next_number" bigint,"is_active" boolean,"created_at" timestamp with time zone,"updated_at" timestamp with time zone);
create table invoices("id" uuid,"issuer_kind" text,"doc_kind" text,"series" text,"number" bigint,"full_number" text,"store_id" uuid,"order_id" uuid,"subscription_id" uuid,"legacy_subscription_invoice_id" uuid,"issuer_snapshot" jsonb,"customer_snapshot" jsonb,"subtotal_aoa" numeric,"tax_aoa" numeric,"total_aoa" numeric,"currency_code" text,"payment_method" text,"reference" text,"period_start" timestamp with time zone,"period_end" timestamp with time zone,"status" text,"issued_at" timestamp with time zone,"created_at" timestamp with time zone,"updated_at" timestamp with time zone,"pdf_path" text,"pdf_generated_at" timestamp with time zone,"fiscal_state" text,"agt_number" text,"agt_series" text,"agt_issued_at" timestamp with time zone,"agt_total_aoa" numeric,"agt_pdf_path" text,"agt_registered_by" uuid,"agt_registered_at" timestamp with time zone);
create table ledger_entries("id" uuid,"store_id" uuid,"order_id" uuid,"withdrawal_id" uuid,"kind" text,"currency" text,"gross_aoa" numeric(14,2),"commission_aoa" numeric(14,2),"net_aoa" numeric(14,2),"delta_pending" numeric(14,2),"delta_available" numeric(14,2),"delta_reserved" numeric(14,2),"status" text,"origin" text,"event_ref" text,"idempotency_key" text,"created_by" uuid,"created_at" timestamp with time zone);
create table orders("id" uuid,"customer_id" uuid,"store_id" uuid,"total_brl" numeric(12,2),"status" order_status,"payment_method" text,"paid_at" timestamp with time zone,"created_at" timestamp with time zone,"address_id" uuid,"shipping_aoa" numeric(12,2),"subtotal_aoa" numeric(12,2),"total_aoa" numeric(12,2),"sale_document_number" text,"sale_document_issued_at" timestamp with time zone,"sale_document_url" text,"total_weight_kg" numeric(12,3),"total_volume_cm3" numeric(16,2),"items_count" integer,"logistics_incomplete" boolean,"delivery_fee_source" text,"delivery_tariff_id" uuid,"delivery_fee_currency" text,"delivery_distance_m" numeric(12,2),"delivery_distance_source" text,"delivery_fee_computed_at" timestamp with time zone);
create table payment_intents("id" uuid,"order_id" uuid,"provider" text,"amount_aoa" numeric(12,2),"store_amount_aoa" numeric(12,2),"platform_fee_aoa" numeric(12,2),"commission_pct" numeric(5,2),"reference" text,"external_id" text,"status" text,"raw_payload" jsonb,"created_at" timestamp with time zone,"updated_at" timestamp with time zone,"verified_at" timestamp with time zone,"verified_source" text,"shipping_aoa" numeric(12,2));
create table payout_requests("id" uuid,"user_id" uuid,"kind" text,"amount_aoa" numeric(14,2),"method" text,"destination" jsonb,"status" text,"due_at" timestamp with time zone,"processed_at" timestamp with time zone,"note" text,"created_at" timestamp with time zone,"updated_at" timestamp with time zone);
create table payouts("id" uuid,"order_id" uuid,"store_id" uuid,"gross_brl" numeric(12,2),"commission_pct" numeric(5,2),"net_brl" numeric(12,2),"release_at" timestamp with time zone,"released_at" timestamp with time zone,"status" payout_status,"created_at" timestamp with time zone,"gross_aoa" numeric(12,2),"platform_fee_aoa" numeric(12,2),"net_aoa" numeric(12,2),"shipping_aoa" numeric(12,2));
create table platform_fiscal_identity("id" uuid,"singleton" boolean,"legal_name" text,"trade_name" text,"nif" text,"fiscal_address" text,"province" text,"municipality" text,"country_code" text,"email" text,"phone" text,"tax_regime" text,"currency_code" text,"is_active" boolean,"created_at" timestamp with time zone,"updated_at" timestamp with time zone,"entity_type" text,"vat_regime" text);
create table staff_members("user_id" uuid,"role_id" uuid,"status" text,"permissions" text[],"version" bigint,"invited_by" uuid,"invited_at" timestamp with time zone,"accepted_at" timestamp with time zone,"invite_token_hash" bytea,"invite_expires_at" timestamp with time zone,"invitation_delivery" text,"updated_at" timestamp with time zone);
create table staff_roles("id" uuid,"name" text,"category" text,"permissions" text[],"version" bigint,"created_by" uuid,"created_at" timestamp with time zone,"updated_at" timestamp with time zone);
create table store_signup_fees("id" uuid,"store_id" uuid,"amount_aoa" numeric,"method" text,"reference" text,"proof_url" text,"status" text,"reviewed_by" uuid,"reviewed_at" timestamp with time zone,"rejection_reason" text,"created_at" timestamp with time zone,"updated_at" timestamp with time zone);
create table store_subscriptions("id" uuid,"store_id" uuid,"plan" text,"status" text,"price_aoa" numeric(12,2),"payment_method" text,"proof_url" text,"started_at" timestamp with time zone,"expires_at" timestamp with time zone,"created_at" timestamp with time zone,"updated_at" timestamp with time zone,"rejection_reason" text,"reference" text,"external_id" text,"provider" text,"raw_payload" jsonb,"cancelled_at" timestamp with time zone,"cancel_reason" text,"grace_until" timestamp with time zone,"verified_at" timestamp with time zone,"verified_source" text);
create table store_withdrawals("id" uuid,"store_id" uuid,"requested_by" uuid,"amount_aoa" numeric(14,2),"status" text,"destination" jsonb,"reviewed_by" uuid,"reviewed_at" timestamp with time zone,"processed_by" uuid,"processed_at" timestamp with time zone,"paid_by" uuid,"paid_at" timestamp with time zone,"bank_reference" text,"proof_path" text,"rejection_reason" text,"created_at" timestamp with time zone,"updated_at" timestamp with time zone);
create table stores("id" uuid,"owner_id" uuid,"name" text,"slug" text,"description" text,"category" text,"logo_url" text,"cover_url" text,"phone" text,"status" store_status,"rejection_reason" text,"rating" numeric(3,2),"created_at" timestamp with time zone,"updated_at" timestamp with time zone,"province_id" uuid,"municipality_id" uuid,"lat" numeric(10,7),"lng" numeric(10,7),"signup_fee_required" boolean,"is_online" boolean,"last_seen_at" timestamp with time zone,"country_id" uuid,"district_id" uuid,"partner_type" partner_type,"service_category" text,"opening_hours" text,"whatsapp" text,"service_tags" text[],"is_suspended" boolean,"registration_position" integer,"signup_fee_aoa" numeric,"signup_fee_status" text,"signup_fee_waived_by" uuid,"signup_fee_waived_at" timestamp with time zone,"signup_fee_waived_reason" text,"review_state" text);
create table subscription_invoices("id" uuid,"subscription_id" uuid,"store_id" uuid,"number" text,"plan_code" text,"plan_name" text,"amount_aoa" numeric(12,2),"currency_code" text,"payment_method" text,"reference" text,"period_start" timestamp with time zone,"period_end" timestamp with time zone,"status" text,"issued_at" timestamp with time zone,"customer_snapshot" jsonb,"created_at" timestamp with time zone,"updated_at" timestamp with time zone);
create table subscription_payments("id" uuid,"subscription_id" uuid,"store_id" uuid,"amount_aoa" numeric,"method" text,"reference" text,"external_id" text,"status" text,"raw_payload" jsonb,"paid_at" timestamp with time zone,"created_at" timestamp with time zone);
create table user_roles("id" uuid,"user_id" uuid,"role" app_role,"created_at" timestamp with time zone);
create table real_estate_agencies(id uuid,owner_id uuid);
create table user_notifications(user_id uuid,kind text,title text,body text,url text,ref_id uuid);
create function fin_audit(text,text,text,text,text,text,text default null,jsonb default '{}'::jsonb) returns void language sql as $$select$$; -- Only an audit stub; audit behavior is NOT tested.
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$function$;

CREATE OR REPLACE FUNCTION public.staff_inviter_valid(_user uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
 SELECT _user='ec01cf61-f7cb-438e-a864-2e7020198658'::uuid
 AND EXISTS(SELECT 1 FROM auth.users u WHERE u.id=_user
 AND lower(btrim(u.email))='manager@local.test' AND u.email_confirmed_at IS NOT NULL)
 AND public.has_role(_user,'admin')
 AND NOT EXISTS(SELECT 1 FROM public.staff_members m WHERE m.user_id=_user AND m.status<>'active')
$function$;

CREATE OR REPLACE FUNCTION public.staff_permissions_valid(_permissions text[], _category text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION public.staff_can(_permission text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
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
    AND lower(btrim(u.email))='manager@local.test' AND u.email_confirmed_at IS NOT NULL);
 END IF;
 RETURN public.staff_inviter_valid(a) AND _permission=ANY(ARRAY[
 'team.read','team.manage','team.approve','limits.read','finance.view','finance.prepare',
 'finance.approve','finance.process','finance.reject','finance.invoice.register']::text[]);
END $function$;

CREATE OR REPLACE FUNCTION public.admin_approve_agency_live_fee(_fee_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'not_authorized'; END IF;
  UPDATE public.agency_live_fees SET status='approved', approved_at=now(), rejection_reason=NULL, updated_at=now() WHERE id=_fee_id;
END; $function$;

CREATE OR REPLACE FUNCTION public.admin_confirm_signup_fee(_fee_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_store uuid;
BEGIN
  IF NOT public.has_role(auth.uid(),'admin'::app_role) THEN RAISE EXCEPTION 'not_authorized'; END IF;
  UPDATE public.store_signup_fees SET status='paid', reviewed_by=auth.uid(), reviewed_at=now()
   WHERE id=_fee_id RETURNING store_id INTO v_store;
  IF v_store IS NULL THEN RAISE EXCEPTION 'fee_not_found'; END IF;
  UPDATE public.stores SET signup_fee_status='paid', updated_at=now() WHERE id=v_store;
  PERFORM public.log_security_event('signup_fee.confirmed','info',auth.uid(),v_store,
    jsonb_build_object('fee_id',_fee_id));
END; $function$;

CREATE OR REPLACE FUNCTION public.admin_financial_summary()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE res jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  WITH verified_orders AS (
    SELECT o.* FROM public.orders o
    WHERE o.paid_at IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.payment_intents pi
        WHERE pi.order_id = o.id AND pi.status = 'paid'
          AND pi.verified_at IS NOT NULL
          AND public.is_trusted_payment_source(pi.verified_source)
      )
  ), unverified_orders AS (
    SELECT o.* FROM public.orders o
    WHERE o.paid_at IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM public.payment_intents pi
        WHERE pi.order_id = o.id AND pi.status = 'paid'
          AND pi.verified_at IS NOT NULL
          AND public.is_trusted_payment_source(pi.verified_source)
      )
  )
  SELECT jsonb_build_object(
    'orders_total', (SELECT count(*) FROM public.orders),
    'orders_paid', (SELECT count(*) FROM verified_orders),
    'orders_pending', (SELECT count(*) FROM public.orders WHERE status = 'pending'),
    'orders_cancelled', (SELECT count(*) FROM public.orders WHERE status = 'cancelled'),
    'gross_aoa', COALESCE((SELECT sum(total_aoa) FROM verified_orders), 0),
    'commission_aoa', COALESCE((SELECT sum(o.subtotal_aoa * public.store_commission_pct(o.store_id) / 100) FROM verified_orders o), 0),
    'net_sellers_aoa', COALESCE((SELECT sum(o.subtotal_aoa - (o.subtotal_aoa * public.store_commission_pct(o.store_id) / 100)) FROM verified_orders o), 0),
    'gross_unverified_aoa', COALESCE((SELECT sum(total_aoa) FROM unverified_orders), 0),
    'orders_unverified', (SELECT count(*) FROM unverified_orders),
    'signup_fees_paid_aoa', COALESCE((SELECT sum(amount_aoa) FROM public.store_signup_fees WHERE status = 'paid'), 0),
    'signup_fees_pending_aoa', COALESCE((SELECT sum(amount_aoa) FROM public.store_signup_fees WHERE status = 'pending'), 0),
    'subscriptions_active', (SELECT count(*) FROM public.store_subscriptions WHERE status = 'active' AND verified_at IS NOT NULL),
    'subscriptions_paid_aoa', COALESCE((
      SELECT sum(sp.amount_aoa) FROM public.subscription_payments sp
      JOIN public.store_subscriptions ss ON ss.id = sp.subscription_id
      WHERE sp.status = 'paid' AND sp.paid_at IS NOT NULL
        AND ss.verified_at IS NOT NULL
        AND public.is_trusted_payment_source(ss.verified_source)), 0),
    'subscriptions_unverified_aoa', COALESCE((
      SELECT sum(ss.price_aoa) FROM public.store_subscriptions ss
      WHERE ss.verified_at IS NULL AND ss.status <> 'rejected'), 0),
    'payouts_pending_aoa', COALESCE((SELECT sum(amount_aoa) FROM public.payout_requests WHERE status IN ('pending','approved','processing')), 0),
    'payouts_paid_aoa', COALESCE((SELECT sum(amount_aoa) FROM public.payout_requests WHERE status = 'paid'), 0),
    'stores_total', (SELECT count(*) FROM public.stores),
    'stores_active', (SELECT count(*) FROM public.stores WHERE status = 'active')
  ) INTO res;
  RETURN res;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_financial_transactions(_status text DEFAULT NULL::text, _store_id uuid DEFAULT NULL::uuid, _method text DEFAULT NULL::text, _from timestamp with time zone DEFAULT NULL::timestamp with time zone, _to timestamp with time zone DEFAULT NULL::timestamp with time zone, _limit integer DEFAULT 100)
 RETURNS TABLE(id uuid, created_at timestamp with time zone, paid_at timestamp with time zone, status text, customer_name text, store_name text, store_id uuid, gross_aoa numeric, commission_aoa numeric, net_aoa numeric, payment_method text, reference text, items integer, verified boolean, verified_source text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  RETURN QUERY
  SELECT o.id, o.created_at, o.paid_at, o.status::text,
         COALESCE(p.display_name, 'Cliente'), s.name, s.id,
         o.total_aoa,
         round(o.subtotal_aoa * public.store_commission_pct(o.store_id) / 100, 2),
         round(o.subtotal_aoa - (o.subtotal_aoa * public.store_commission_pct(o.store_id) / 100), 2),
         COALESCE(o.payment_method, '—'),
         (SELECT pi.reference FROM public.payment_intents pi WHERE pi.order_id = o.id ORDER BY pi.created_at DESC LIMIT 1),
         (SELECT count(*)::int FROM public.order_items oi WHERE oi.order_id = o.id),
         EXISTS (SELECT 1 FROM public.payment_intents pi WHERE pi.order_id = o.id AND pi.status = 'paid'
                   AND pi.verified_at IS NOT NULL AND public.is_trusted_payment_source(pi.verified_source)),
         (SELECT pi.verified_source FROM public.payment_intents pi WHERE pi.order_id = o.id AND pi.verified_at IS NOT NULL
            ORDER BY pi.verified_at DESC LIMIT 1)
  FROM public.orders o
  JOIN public.stores s ON s.id = o.store_id
  LEFT JOIN public.profiles p ON p.id = o.customer_id
  WHERE (_status IS NULL OR o.status::text = _status)
    AND (_store_id IS NULL OR o.store_id = _store_id)
    AND (_method IS NULL OR o.payment_method = _method)
    AND (_from IS NULL OR o.created_at >= _from)
    AND (_to IS NULL OR o.created_at <= _to)
  ORDER BY o.created_at DESC
  LIMIT GREATEST(1, LEAST(COALESCE(_limit, 100), 500));
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_list_subscriptions(_status text DEFAULT NULL::text)
 RETURNS TABLE(id uuid, store_id uuid, store_name text, owner_email text, plan text, plan_name text, status text, price_aoa numeric, reference text, payment_method text, external_id text, started_at timestamp with time zone, expires_at timestamp with time zone, cancelled_at timestamp with time zone, created_at timestamp with time zone, invoice_count integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN RAISE EXCEPTION 'not_authorized'; END IF;
  RETURN QUERY
  SELECT ss.id, ss.store_id, s.name, u.email::text, ss.plan, sp.name, ss.status, ss.price_aoa,
         ss.reference, ss.payment_method, ss.external_id, ss.started_at, ss.expires_at,
         ss.cancelled_at, ss.created_at,
         (SELECT COUNT(*)::int FROM public.subscription_invoices si WHERE si.subscription_id = ss.id)
    FROM public.store_subscriptions ss
    JOIN public.stores s ON s.id = ss.store_id
    LEFT JOIN public.subscription_plans sp ON sp.code = ss.plan
    LEFT JOIN auth.users u ON u.id = s.owner_id
   WHERE (_status IS NULL OR ss.status = _status)
   ORDER BY ss.created_at DESC;
END; $function$;

CREATE OR REPLACE FUNCTION public.admin_payout_requests()
 RETURNS TABLE(id uuid, user_id uuid, user_name text, kind text, amount_aoa numeric, method text, status text, created_at timestamp with time zone, due_at timestamp with time zone, processed_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  RETURN QUERY
  SELECT pr.id, pr.user_id, COALESCE(p.display_name, 'Utilizador'), pr.kind,
         pr.amount_aoa, pr.method, pr.status, pr.created_at, pr.due_at, pr.processed_at
  FROM public.payout_requests pr
  LEFT JOIN public.profiles p ON p.id = pr.user_id
  ORDER BY pr.created_at DESC
  LIMIT 200;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_platform_fiscal_documents(_state text DEFAULT NULL::text, _limit integer DEFAULT 100)
 RETURNS TABLE(id uuid, doc_kind text, full_number text, series text, number bigint, store_id uuid, store_name text, order_id uuid, subscription_id uuid, total_aoa numeric, currency_code text, issued_at timestamp with time zone, fiscal_state text, agt_number text, agt_series text, agt_issued_at timestamp with time zone, agt_total_aoa numeric, agt_pdf_path text, agt_registered_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT i.id, i.doc_kind, i.full_number, i.series, i.number,
         i.store_id, s.name, i.order_id, i.subscription_id,
         i.total_aoa, i.currency_code, i.issued_at,
         i.fiscal_state, i.agt_number, i.agt_series, i.agt_issued_at,
         i.agt_total_aoa, i.agt_pdf_path, i.agt_registered_at
    FROM public.invoices i
    LEFT JOIN public.stores s ON s.id = i.store_id
   WHERE public.has_role(auth.uid(), 'admin')
     AND i.issuer_kind = 'platform'
     AND (_state IS NULL OR i.fiscal_state = _state)
   ORDER BY i.issued_at DESC
   LIMIT GREATEST(1, LEAST(COALESCE(_limit, 100), 500));
$function$;

CREATE OR REPLACE FUNCTION public.admin_register_external_invoice(_invoice_id uuid, _number text, _series text, _issued_at timestamp with time zone, _total_aoa numeric, _pdf_path text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_inv record;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;
  IF _number IS NULL OR btrim(_number) = '' THEN RAISE EXCEPTION 'invalid_document_number'; END IF;
  IF _series IS NULL OR btrim(_series) = '' THEN RAISE EXCEPTION 'invalid_document_series'; END IF;
  IF _issued_at IS NULL THEN RAISE EXCEPTION 'invalid_issue_date'; END IF;
  IF _total_aoa IS NULL OR _total_aoa < 0 THEN RAISE EXCEPTION 'invalid_amount'; END IF;

  SELECT * INTO v_inv FROM public.invoices WHERE id = _invoice_id;
  IF v_inv.id IS NULL THEN RAISE EXCEPTION 'invoice_not_found'; END IF;
  IF v_inv.issuer_kind <> 'platform' THEN RAISE EXCEPTION 'only_platform_documents'; END IF;
  IF v_inv.fiscal_state = 'externally_issued' THEN RAISE EXCEPTION 'already_registered'; END IF;

  UPDATE public.invoices
     SET fiscal_state = 'externally_issued',
         agt_number = btrim(_number),
         agt_series = btrim(_series),
         agt_issued_at = _issued_at,
         agt_total_aoa = round(_total_aoa, 2),
         agt_pdf_path = _pdf_path,
         agt_registered_by = auth.uid(),
         agt_registered_at = now(),
         updated_at = now()
   WHERE id = _invoice_id;

  RETURN _invoice_id;
END; $function$;

CREATE OR REPLACE FUNCTION public.admin_reject_agency_live_fee(_fee_id uuid, _reason text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'not_authorized'; END IF;
  UPDATE public.agency_live_fees SET status='rejected', rejection_reason=COALESCE(_reason,'Sem motivo'), updated_at=now() WHERE id=_fee_id;
END; $function$;

CREATE OR REPLACE FUNCTION public.admin_reject_signup_fee(_fee_id uuid, _reason text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_store uuid;
BEGIN
  IF NOT public.has_role(auth.uid(),'admin'::app_role) THEN RAISE EXCEPTION 'not_authorized'; END IF;
  UPDATE public.store_signup_fees SET status='rejected', rejection_reason=_reason,
         reviewed_by=auth.uid(), reviewed_at=now()
   WHERE id=_fee_id RETURNING store_id INTO v_store;
  IF v_store IS NULL THEN RAISE EXCEPTION 'fee_not_found'; END IF;
  UPDATE public.stores SET signup_fee_status='pending', updated_at=now() WHERE id=v_store;
  PERFORM public.log_security_event('signup_fee.rejected','warning',auth.uid(),v_store,
    jsonb_build_object('fee_id',_fee_id,'reason',_reason));
END; $function$;

CREATE OR REPLACE FUNCTION public.admin_reprocess_subscription(_reference text, _approve boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_sub record;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN RAISE EXCEPTION 'not_authorized'; END IF;

  SELECT * INTO v_sub FROM public.store_subscriptions WHERE reference = _reference;
  IF v_sub.id IS NULL THEN RETURN jsonb_build_object('ok', false, 'reason', 'not_found'); END IF;

  IF _approve THEN
    -- só é possível reprocessar um payload já validado pelo gateway
    IF v_sub.verified_at IS NULL OR NOT public.is_trusted_payment_source(v_sub.verified_source) THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'gateway_confirmation_required',
                                'subscription_id', v_sub.id, 'status', v_sub.status);
    END IF;
    RETURN public.activate_subscription_by_reference(
      _reference, v_sub.external_id,
      COALESCE(v_sub.raw_payload, '{}'::jsonb) || jsonb_build_object('reprocessed_by', auth.uid(), 'reprocessed_at', now()),
      v_sub.verified_source);
  END IF;

  RETURN public.reject_subscription_by_reference(_reference, 'rejected',
    jsonb_build_object('source', 'admin_reprocess', 'at', now(), 'admin', auth.uid()));
END; $function$;

CREATE OR REPLACE FUNCTION public.admin_settle_payout(_payout_id uuid, _status text DEFAULT 'paid'::text, _note text DEFAULT NULL::text, _bank_reference text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE w public.payout_requests;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'not_authorized'; END IF;
 SELECT * INTO w FROM public.payout_requests WHERE id=_payout_id FOR UPDATE;
 IF w.id IS NULL THEN RETURN jsonb_build_object('ok',false,'reason','not_found'); END IF;
 IF w.user_id=auth.uid() THEN RETURN jsonb_build_object('ok',false,'reason','self_approval_forbidden'); END IF;
 IF w.status IN ('paid','rejected','cancelled') THEN RETURN jsonb_build_object('ok',false,'reason','invalid_transition','current_status',w.status); END IF;
 IF _status='paid' THEN RETURN jsonb_build_object('ok',false,'reason','bank_confirmation_required'); END IF;
 IF NOT ((w.status='pending' AND _status IN ('approved','rejected','cancelled')) OR
  (w.status='approved' AND _status IN ('processing','rejected','cancelled'))) THEN
  RETURN jsonb_build_object('ok',false,'reason','invalid_transition','current_status',w.status); END IF;
 IF _status IN ('rejected','cancelled') AND nullif(trim(_note),'') IS NULL THEN RETURN jsonb_build_object('ok',false,'reason','reason_required'); END IF;
 IF _status IN ('approved','processing') AND coalesce(w.destination->>'version','')<>'1' THEN
  RETURN jsonb_build_object('ok',false,'reason','bank_account_required'); END IF;
 UPDATE public.payout_requests SET status=_status,note=coalesce(_note,note),
  processed_at=CASE WHEN _status IN ('rejected','cancelled') THEN now() ELSE processed_at END,updated_at=now() WHERE id=w.id;
 PERFORM public.fin_audit('payout_'||_status,w.kind,w.id::text,w.status,_status,'ok',NULL,
  jsonb_build_object('user_id',w.user_id,'amount_aoa',w.amount_aoa,'account_suffix',right(coalesce(w.destination->>'iban',w.destination->>'account',''),4)));
 INSERT INTO public.user_notifications(user_id,kind,title,body,url,ref_id)
 VALUES(w.user_id,'payout.'||_status,
  CASE _status WHEN 'approved' THEN 'Levantamento aprovado' WHEN 'processing' THEN 'Levantamento em processamento'
   WHEN 'rejected' THEN 'Levantamento rejeitado' ELSE 'Levantamento cancelado' END,
  'A aprovação não confirma uma transferência bancária.',CASE WHEN w.kind='affiliate' THEN '/afiliados' ELSE '/transportador' END,w.id);
 RETURN jsonb_build_object('ok',true,'status',_status);
END $function$;

CREATE OR REPLACE FUNCTION public.admin_signup_fees()
 RETURNS TABLE(id uuid, store_id uuid, store_name text, registration_index integer, first_50 boolean, amount_aoa numeric, status text, method text, reference text, created_at timestamp with time zone, reviewed_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  RETURN QUERY
  WITH ranked AS (
    SELECT st.id, st.name, row_number() OVER (ORDER BY st.created_at)::int AS idx
    FROM public.stores st
  )
  SELECT f.id, f.store_id, r.name, r.idx, (r.idx <= 50),
         f.amount_aoa, f.status, f.method, f.reference, f.created_at, f.reviewed_at
  FROM public.store_signup_fees f
  JOIN ranked r ON r.id = f.store_id
  ORDER BY f.created_at DESC
  LIMIT 200;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_waive_signup_fee(_store_id uuid, _reason text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.has_role(auth.uid(),'admin'::app_role) THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF _reason IS NULL OR length(btrim(_reason)) < 3 THEN RAISE EXCEPTION 'reason_required'; END IF;
  UPDATE public.stores
     SET signup_fee_status='waived', signup_fee_waived_by=auth.uid(), signup_fee_waived_at=now(), signup_fee_waived_reason=_reason, updated_at=now()
   WHERE id=_store_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'store_not_found'; END IF;
  PERFORM public.log_security_event('signup_fee.waived','warning',auth.uid(),_store_id,
    jsonb_build_object('reason',_reason));
END; $function$;

CREATE OR REPLACE FUNCTION public.admin_withdrawal_action(_id uuid, _action text, _bank_reference text DEFAULT NULL::text, _proof_path text DEFAULT NULL::text, _reason text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE w public.store_withdrawals; v_owner uuid; v_new text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN
    PERFORM public.fin_audit('withdrawal_'||coalesce(_action,'?'),'withdrawal',_id::text,NULL,NULL,'rejected:not_admin',NULL);
    RAISE EXCEPTION 'not_authorized';
  END IF;
  SELECT * INTO w FROM public.store_withdrawals WHERE id=_id FOR UPDATE;
  IF w.id IS NULL THEN RAISE EXCEPTION 'not_found'; END IF;
  SELECT owner_id INTO v_owner FROM public.stores WHERE id = w.store_id;
  IF v_owner = auth.uid() OR w.requested_by = auth.uid() THEN
    PERFORM public.fin_audit('withdrawal_'||_action,'withdrawal',_id::text,w.status,NULL,'rejected:self_approval',NULL);
    RAISE EXCEPTION 'self_approval_forbidden';
  END IF;
  v_new := CASE _action WHEN 'approve' THEN 'APPROVED' WHEN 'process' THEN 'PROCESSING' WHEN 'pay' THEN 'PAID' WHEN 'reject' THEN 'REJECTED' END;
  IF v_new IS NULL THEN RAISE EXCEPTION 'invalid_action'; END IF;
  IF v_new='PAID' THEN RETURN jsonb_build_object('ok',false,'reason','bank_confirmation_required'); END IF;
  IF v_new IN ('APPROVED','PROCESSING') AND coalesce(w.destination->>'version','')<>'1' THEN RETURN jsonb_build_object('ok',false,'reason','bank_account_required'); END IF;
  IF v_new='REJECTED' AND coalesce(trim(_reason),'') = '' THEN RAISE EXCEPTION 'reason_required'; END IF;

  UPDATE public.store_withdrawals SET status=v_new,
    reviewed_by = CASE WHEN v_new IN ('APPROVED','REJECTED') THEN auth.uid() ELSE reviewed_by END,
    reviewed_at = CASE WHEN v_new IN ('APPROVED','REJECTED') THEN now() ELSE reviewed_at END,
    processed_by = CASE WHEN v_new='PROCESSING' THEN auth.uid() ELSE processed_by END,
    processed_at = CASE WHEN v_new='PROCESSING' THEN now() ELSE processed_at END,
    paid_by = CASE WHEN v_new='PAID' THEN auth.uid() ELSE paid_by END,
    paid_at = CASE WHEN v_new='PAID' THEN now() ELSE paid_at END,
    bank_reference = COALESCE(_bank_reference, bank_reference),
    proof_path = COALESCE(_proof_path, proof_path),
    rejection_reason = COALESCE(_reason, rejection_reason)
  WHERE id=_id;

  IF v_new='REJECTED' THEN
    INSERT INTO public.ledger_entries(store_id, withdrawal_id, kind, net_aoa, delta_available, delta_reserved, origin, event_ref, idempotency_key, created_by)
    VALUES (w.store_id, w.id, 'withdrawal_release', w.amount_aoa, w.amount_aoa, -w.amount_aoa, 'withdrawal_rejected', 'withdrawal:'||w.id, 'wd_release:'||w.id, auth.uid());
  END IF;
  PERFORM public.fin_audit('withdrawal_'||_action,'withdrawal',_id::text,w.status,v_new,'ok','withdrawal:'||w.id,
    jsonb_build_object('account_suffix',right(coalesce(w.destination->>'iban',w.destination->>'account',''),4)));
  RETURN jsonb_build_object('ok',true,'status',v_new);
END $function$;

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
  IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(),'admin'::app_role) THEN
    NEW.status := 'pending';
    NEW.reviewed_by := NULL; NEW.reviewed_at := NULL;
  END IF;
  RETURN NEW;
END; $function$;

CREATE OR REPLACE FUNCTION public.enforce_subscription_integrity()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE p record; is_admin boolean := public.has_role(auth.uid(), 'admin'::app_role);
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT * INTO p FROM public.subscription_plans WHERE code = NEW.plan AND is_active = true;
    IF p.id IS NULL THEN RAISE EXCEPTION 'plan_not_found'; END IF;
    NEW.price_aoa := p.price_aoa;
    IF auth.uid() IS NOT NULL AND NOT is_admin THEN
      NEW.status := 'pending';
      NEW.started_at := NULL; NEW.expires_at := NULL; NEW.grace_until := NULL;
      NEW.cancelled_at := NULL; NEW.external_id := NULL; NEW.raw_payload := NULL;
    END IF;
    RETURN NEW;
  END IF;

  IF auth.uid() IS NOT NULL AND NOT is_admin THEN
    NEW.plan := OLD.plan;
    NEW.price_aoa := OLD.price_aoa;
    NEW.status := OLD.status;
    NEW.started_at := OLD.started_at;
    NEW.expires_at := OLD.expires_at;
    NEW.grace_until := OLD.grace_until;
    NEW.external_id := OLD.external_id;
    NEW.raw_payload := OLD.raw_payload;
    NEW.reference := OLD.reference;
    NEW.store_id := OLD.store_id;
  END IF;
  RETURN NEW;
END; $function$;

CREATE OR REPLACE FUNCTION public.guard_status_admin_only()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status
     AND NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'status_change_admin_only';
  END IF;
  RETURN NEW;
END; $function$;

CREATE OR REPLACE FUNCTION public.store_ledger_summary(_store_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_owner uuid; b record; v_sales numeric; v_comm numeric; v_withdrawn numeric;
        v_max numeric; v_min numeric; v_today numeric;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  SELECT owner_id INTO v_owner FROM public.stores WHERE id = _store_id;
  IF v_owner IS NULL THEN RAISE EXCEPTION 'store_not_found'; END IF;
  IF v_owner <> auth.uid() AND NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'not_authorized'; END IF;
  SELECT * INTO b FROM public.ledger_balances(_store_id);
  SELECT COALESCE(SUM(gross_aoa),0), COALESCE(SUM(commission_aoa),0) INTO v_sales, v_comm
    FROM public.ledger_entries WHERE store_id=_store_id AND kind='sale_credit';
  SELECT COALESCE(SUM(net_aoa),0) INTO v_withdrawn
    FROM public.ledger_entries WHERE store_id=_store_id AND kind='withdrawal_paid';
  v_max := public.max_daily_withdrawal_aoa();
  v_min := public.min_withdrawal_aoa();
  v_today := public.store_withdrawn_today(_store_id);
  RETURN jsonb_build_object('available_aoa', b.available, 'pending_aoa', b.pending, 'reserved_aoa', b.reserved,
    'sales_aoa', v_sales, 'commissions_aoa', v_comm, 'withdrawn_aoa', v_withdrawn,
    'min_amount_aoa', v_min, 'below_minimum', b.available < v_min,
    'max_daily_withdrawal_aoa', v_max, 'withdrawn_today_aoa', v_today,
    'remaining_today_aoa', GREATEST(v_max - v_today, 0));
END $function$;

grant select,insert,update,delete on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
create policy "affiliate_commissions_select_own" on affiliate_commissions for SELECT to authenticated using ((has_role(auth.uid(),'admin'::app_role) OR (EXISTS ( SELECT 1
   FROM affiliate_accounts a
  WHERE ((a.id = affiliate_commissions.affiliate_id) AND (a.user_id = auth.uid()))))));
alter table affiliate_commissions enable row level security;
create policy "agency_live_fees_insert_owner" on agency_live_fees for INSERT to authenticated with check (((status = 'pending'::agency_live_fee_status) AND (approved_at IS NULL) AND (amount_aoa = (5000)::numeric) AND (EXISTS ( SELECT 1
   FROM real_estate_agencies a
  WHERE ((a.id = agency_live_fees.agency_id) AND (a.owner_id = auth.uid()))))));
alter table agency_live_fees enable row level security;
create policy "agency_live_fees_select" on agency_live_fees for SELECT to authenticated using ((has_role(auth.uid(), 'admin'::app_role) OR (EXISTS ( SELECT 1
   FROM real_estate_agencies a
  WHERE ((a.id = agency_live_fees.agency_id) AND (a.owner_id = auth.uid()))))));
alter table agency_live_fees enable row level security;
create policy "agency_live_fees_update_admin" on agency_live_fees for UPDATE to authenticated using ((has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'admin'::app_role))) with check ((has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'admin'::app_role)));
alter table agency_live_fees enable row level security;
create policy "agency_live_fees_update_owner_pending" on agency_live_fees for UPDATE to authenticated using (((status = 'pending'::agency_live_fee_status) AND (EXISTS ( SELECT 1
   FROM real_estate_agencies a
  WHERE ((a.id = agency_live_fees.agency_id) AND (a.owner_id = auth.uid())))))) with check (((status = 'pending'::agency_live_fee_status) AND (EXISTS ( SELECT 1
   FROM real_estate_agencies a
  WHERE ((a.id = agency_live_fees.agency_id) AND (a.owner_id = auth.uid()))))));
alter table agency_live_fees enable row level security;
create policy "financial_settings_read" on financial_settings for SELECT to authenticated using (has_role(auth.uid(),'admin'::app_role));
alter table financial_settings enable row level security;
create policy "invoice_items_read_via_owned_invoice" on invoice_items for SELECT to authenticated using ((EXISTS ( SELECT 1
   FROM invoices i
  WHERE ((i.id = invoice_items.invoice_id) AND (has_role(auth.uid(),'admin'::app_role) OR ((i.store_id IS NOT NULL) AND (EXISTS ( SELECT 1
           FROM stores s
          WHERE ((s.id = i.store_id) AND (s.owner_id = auth.uid()))))) OR ((i.order_id IS NOT NULL) AND (EXISTS ( SELECT 1
           FROM orders o
          WHERE ((o.id = i.order_id) AND (o.customer_id = auth.uid()))))))))));
alter table invoice_items enable row level security;
create policy "invoice_series_admin_read" on invoice_series for SELECT to authenticated using (has_role(auth.uid(),'admin'::app_role));
alter table invoice_series enable row level security;
create policy "invoices_admin_read" on invoices for SELECT to authenticated using (has_role(auth.uid(),'admin'::app_role));
alter table invoices enable row level security;
create policy "invoices_customer_read" on invoices for SELECT to authenticated using (((order_id IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM orders o
  WHERE ((o.id = invoices.order_id) AND (o.customer_id = auth.uid()))))));
alter table invoices enable row level security;
create policy "invoices_store_owner_read" on invoices for SELECT to authenticated using (((store_id IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM stores s
  WHERE ((s.id = invoices.store_id) AND (s.owner_id = auth.uid()))))));
alter table invoices enable row level security;
create policy "ledger_select_owner_admin" on ledger_entries for SELECT to authenticated using ((has_role(auth.uid(),'admin'::app_role) OR (EXISTS ( SELECT 1
   FROM stores s
  WHERE ((s.id = ledger_entries.store_id) AND (s.owner_id = auth.uid()))))));
alter table ledger_entries enable row level security;
create policy "finance_payout_snapshot_read_scope" on payout_requests for SELECT to authenticated using ((user_id = auth.uid()));
alter table payout_requests enable row level security;
create policy "own payout requests" on payout_requests for SELECT to authenticated using (((user_id = auth.uid()) OR has_role(auth.uid(),'admin'::app_role)));
alter table payout_requests enable row level security;
create policy "payouts_select_owner_or_admin" on payouts for SELECT to authenticated using ((has_role(auth.uid(),'admin'::app_role) OR (EXISTS ( SELECT 1
   FROM stores s
  WHERE ((s.id = payouts.store_id) AND (s.owner_id = auth.uid()))))));
alter table payouts enable row level security;
create policy "pfi_admin_insert" on platform_fiscal_identity for INSERT to authenticated with check (has_role(auth.uid(),'admin'::app_role));
alter table platform_fiscal_identity enable row level security;
create policy "pfi_admin_select" on platform_fiscal_identity for SELECT to authenticated using (has_role(auth.uid(),'admin'::app_role));
alter table platform_fiscal_identity enable row level security;
create policy "pfi_admin_update" on platform_fiscal_identity for UPDATE to authenticated using (has_role(auth.uid(),'admin'::app_role)) with check (has_role(auth.uid(),'admin'::app_role));
alter table platform_fiscal_identity enable row level security;
create policy "ssf_admin_update" on store_signup_fees for UPDATE to authenticated using ((has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'admin'::app_role))) with check ((has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'admin'::app_role)));
alter table store_signup_fees enable row level security;
create policy "ssf_owner_insert" on store_signup_fees for INSERT to authenticated with check (((status = 'pending'::text) AND (reviewed_by IS NULL) AND (reviewed_at IS NULL) AND (EXISTS ( SELECT 1
   FROM stores s
  WHERE ((s.id = store_signup_fees.store_id) AND (s.owner_id = auth.uid()))))));
alter table store_signup_fees enable row level security;
create policy "ssf_owner_select" on store_signup_fees for SELECT to authenticated using ((has_role(auth.uid(), 'admin'::app_role) OR (EXISTS ( SELECT 1
   FROM stores s
  WHERE ((s.id = store_signup_fees.store_id) AND (s.owner_id = auth.uid()))))));
alter table store_signup_fees enable row level security;
create policy "store_subs_insert_owner" on store_subscriptions for INSERT to authenticated with check (((status = 'pending'::text) AND (EXISTS ( SELECT 1
   FROM stores s
  WHERE ((s.id = store_subscriptions.store_id) AND (s.owner_id = auth.uid()))))));
alter table store_subscriptions enable row level security;
create policy "store_subs_select_owner_or_admin" on store_subscriptions for SELECT to authenticated using ((has_role(auth.uid(), 'admin'::app_role) OR (EXISTS ( SELECT 1
   FROM stores s
  WHERE ((s.id = store_subscriptions.store_id) AND (s.owner_id = auth.uid()))))));
alter table store_subscriptions enable row level security;
create policy "store_subs_update_admin" on store_subscriptions for UPDATE to authenticated using ((has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'admin'::app_role))) with check ((has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'admin'::app_role)));
alter table store_subscriptions enable row level security;
create policy "store_subs_update_owner_pending" on store_subscriptions for UPDATE to authenticated using (((status = 'pending'::text) AND (EXISTS ( SELECT 1
   FROM stores s
  WHERE ((s.id = store_subscriptions.store_id) AND (s.owner_id = auth.uid())))))) with check (((status = 'pending'::text) AND (EXISTS ( SELECT 1
   FROM stores s
  WHERE ((s.id = store_subscriptions.store_id) AND (s.owner_id = auth.uid()))))));
alter table store_subscriptions enable row level security;
create policy "finance_store_snapshot_read_scope" on store_withdrawals for SELECT to authenticated using ((EXISTS ( SELECT 1
   FROM stores s
  WHERE ((s.id = store_withdrawals.store_id) AND (s.owner_id = auth.uid())))));
alter table store_withdrawals enable row level security;
create policy "withdrawals_select_owner_admin" on store_withdrawals for SELECT to authenticated using ((has_role(auth.uid(),'admin'::app_role) OR (EXISTS ( SELECT 1
   FROM stores s
  WHERE ((s.id = store_withdrawals.store_id) AND (s.owner_id = auth.uid()))))));
alter table store_withdrawals enable row level security;
create policy "invoices_owner_read" on subscription_invoices for SELECT to authenticated using (((EXISTS ( SELECT 1
   FROM stores s
  WHERE ((s.id = subscription_invoices.store_id) AND (s.owner_id = auth.uid())))) OR has_role(auth.uid(),'admin'::app_role)));
alter table subscription_invoices enable row level security;
create policy "sub_payments_owner_read" on subscription_payments for SELECT to authenticated using (((EXISTS ( SELECT 1
   FROM stores s
  WHERE ((s.id = subscription_payments.store_id) AND (s.owner_id = auth.uid())))) OR has_role(auth.uid(),'admin'::app_role)));
alter table subscription_payments enable row level security;