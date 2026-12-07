-- LIVE TEKÁ M1 — limites com proposta e aprovação independente.
-- REVISÃO FINAL 02/12/2026. APLICADO em 07/12/2026 pela migration 0018.
-- Compatibilidade de auditoria corrigida: INSERT de service_role preservado.
-- Substitui proposta-m1-integracao-revisada.sql: não reescreve levantamentos, saldos,
-- comissões, Ledger, liquidações nem a contabilização diária por categoria.
-- Não contém BEGIN/COMMIT: a ferramenta de migração controla a transação.

DO $preflight$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.withdrawal_limits
    WHERE currency='AOA' AND min_amount=10000 AND max_daily_amount=200000
      AND timezone='Africa/Luanda'
  ) THEN RAISE EXCEPTION 'angola_limits_mismatch'; END IF;
  IF to_regprocedure('public.staff_can(text)') IS NULL
    OR to_regprocedure('public.staff_authorize(text)') IS NULL
    OR to_regprocedure('public.staff_inviter_valid(uuid)') IS NULL
    OR to_regclass('public.staff_change_requests') IS NULL THEN
    RAISE EXCEPTION 'reviewed_m2_required';
  END IF;
  IF to_regprocedure('public.fin_audit(text,text,text,text,text,text,text,jsonb)') IS NULL
    OR to_regclass('public.financial_audit_log') IS NULL THEN
    RAISE EXCEPTION 'existing_audit_required';
  END IF;
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='withdrawal_limits'
      AND column_name IN ('country_code','market_code','revision')
  ) THEN RAISE EXCEPTION 'equivalent_columns_require_reaudit'; END IF;
  IF to_regprocedure('public.admin_save_withdrawal_limit(text,text,text,numeric,numeric,bigint,text)') IS NOT NULL
    OR to_regprocedure('public.admin_review_withdrawal_limit(uuid,boolean,text)') IS NOT NULL THEN
    RAISE EXCEPTION 'equivalent_functions_require_reaudit';
  END IF;
END $preflight$;

ALTER TABLE public.withdrawal_limits ADD COLUMN country_code text;
ALTER TABLE public.withdrawal_limits ADD COLUMN market_code text;
ALTER TABLE public.withdrawal_limits ADD COLUMN revision bigint NOT NULL DEFAULT 1;

-- Backfill apenas de contexto e versão; os valores monetários e o fuso não mudam.
UPDATE public.withdrawal_limits
SET country_code='AO', market_code='AO-main'
WHERE currency='AOA';

COMMENT ON COLUMN public.withdrawal_limits.country_code IS
  'Contexto explícito; apenas Angola é suportado pelo motor AOA atual.';
COMMENT ON COLUMN public.withdrawal_limits.market_code IS
  'Mercado da configuração existente; a chave currency é preservada.';
COMMENT ON COLUMN public.withdrawal_limits.revision IS
  'Versão otimista da configuração; propostas antigas não podem ser aplicadas.';
COMMENT ON COLUMN public.financial_settings.min_withdrawal_aoa IS
  'DEPRECATED: withdrawal_limits.min_amount é a única autoridade; não usar como fallback.';

CREATE FUNCTION public.withdrawal_limit_aoa_required()
RETURNS public.withdrawal_limits
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp
AS $fn$
DECLARE r public.withdrawal_limits;
BEGIN
  SELECT * INTO STRICT r FROM public.withdrawal_limits WHERE currency='AOA';
  IF r.country_code IS DISTINCT FROM 'AO' OR r.market_code IS DISTINCT FROM 'AO-main'
    OR r.timezone IS DISTINCT FROM 'Africa/Luanda'
    OR r.min_amount IS NULL OR r.max_daily_amount IS NULL
    OR r.min_amount::text IN ('NaN','Infinity','-Infinity')
    OR r.max_daily_amount::text IN ('NaN','Infinity','-Infinity')
    OR r.min_amount<=0 OR r.max_daily_amount<r.min_amount
    OR round(r.min_amount,2)<>r.min_amount
    OR round(r.max_daily_amount,2)<>r.max_daily_amount THEN
    RAISE EXCEPTION 'financial_configuration_missing_or_invalid';
  END IF;
  RETURN r;
END $fn$;
ALTER FUNCTION public.withdrawal_limit_aoa_required() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.withdrawal_limit_aoa_required() FROM PUBLIC,anon,authenticated,service_role;

-- Os validadores existentes continuam a chamar estas mesmas funções. Não há fallback
-- para financial_settings nem alteração das fórmulas diárias por beneficiário.
CREATE OR REPLACE FUNCTION public.min_withdrawal_aoa() RETURNS numeric
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $fn$
BEGIN
  -- Mesmo suspenso/revogado, um membro da categoria exclusiva não recupera RPCs gerais.
  IF EXISTS(SELECT 1 FROM public.staff_members m JOIN public.staff_roles r ON r.id=m.role_id
    WHERE m.user_id=auth.uid() AND r.category='aprovador_limites')
    AND NOT public.staff_can('limits.read') THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;
  RETURN (public.withdrawal_limit_aoa_required()).min_amount;
END $fn$;

CREATE OR REPLACE FUNCTION public.max_daily_withdrawal_aoa() RETURNS numeric
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $fn$
BEGIN
  IF EXISTS(SELECT 1 FROM public.staff_members m JOIN public.staff_roles r ON r.id=m.role_id
    WHERE m.user_id=auth.uid() AND r.category='aprovador_limites')
    AND NOT public.staff_can('limits.read') THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;
  RETURN (public.withdrawal_limit_aoa_required()).max_daily_amount;
END $fn$;

CREATE OR REPLACE FUNCTION public.withdrawal_day_start(_currency text DEFAULT 'AOA')
RETURNS timestamptz
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $fn$
DECLARE r public.withdrawal_limits;
BEGIN
  IF _currency IS DISTINCT FROM 'AOA' THEN RAISE EXCEPTION 'unsupported_market_currency'; END IF;
  r:=public.withdrawal_limit_aoa_required();
  RETURN date_trunc('day',now() AT TIME ZONE r.timezone) AT TIME ZONE r.timezone;
END $fn$;

REVOKE ALL ON FUNCTION public.min_withdrawal_aoa(),public.max_daily_withdrawal_aoa() FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.withdrawal_day_start(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.min_withdrawal_aoa(),public.max_daily_withdrawal_aoa()
  TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.withdrawal_day_start(text) TO authenticated,service_role;

-- Apesar do nome histórico, esta RPC NÃO grava limites: cria uma proposta pendente.
-- O Gestor Geral é a única identidade com limits.manage no M2 revisto.
CREATE FUNCTION public.admin_save_withdrawal_limit(
  _country text,_market text,_currency text,
  _min numeric,_max numeric,_revision bigint,_reason text
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $fn$
DECLARE a uuid; r public.withdrawal_limits; id uuid; payload jsonb;
BEGIN
  a:=public.staff_authorize('limits.manage');
  PERFORM pg_advisory_xact_lock(hashtextextended('liveteka:limits:configuration',0));

  IF _country IS DISTINCT FROM 'AO' OR _market IS DISTINCT FROM 'AO-main'
    OR _currency IS DISTINCT FROM 'AOA' THEN
    RAISE EXCEPTION 'unsupported_market_currency';
  END IF;
  IF _min IS NULL OR _max IS NULL OR _revision IS NULL
    OR _reason IS NULL OR length(btrim(_reason))<3 OR length(_reason)>2000
    OR _min::text IN ('NaN','Infinity','-Infinity')
    OR _max::text IN ('NaN','Infinity','-Infinity')
    OR _min<=0 OR _max<_min OR round(_min,2)<>_min OR round(_max,2)<>_max THEN
    RAISE EXCEPTION 'invalid_limit';
  END IF;

  SELECT * INTO r FROM public.withdrawal_limits WHERE currency='AOA' FOR UPDATE;
  IF NOT FOUND OR r.revision IS DISTINCT FROM _revision THEN
    RAISE EXCEPTION 'configuration_changed_reload';
  END IF;
  PERFORM public.withdrawal_limit_aoa_required();
  IF r.min_amount=_min AND r.max_daily_amount=_max THEN
    RETURN jsonb_build_object('ok',true,'unchanged',true,'revision',r.revision);
  END IF;

  payload:=jsonb_build_object(
    'country','AO','market','AO-main','currency','AOA','revision',r.revision,
    'previous',jsonb_build_object(
      'min_amount',r.min_amount,'max_daily_amount',r.max_daily_amount,
      'timezone',r.timezone,'revision',r.revision),
    'requested',jsonb_build_object('min_amount',_min,'max_daily_amount',_max)
  );

  INSERT INTO public.staff_change_requests(operation,payload,requested_by,reason)
  VALUES('limits.change',payload,a,btrim(_reason))
  RETURNING staff_change_requests.id INTO id;

  PERFORM public.fin_audit(
    'limits.change.requested','withdrawal_limits','AOA',to_jsonb(r)::text,payload::text,
    'ok',id::text,jsonb_build_object('requested_by',a,'reason',btrim(_reason))
  );
  RETURN jsonb_build_object('ok',true,'request_id',id,'status','pending','revision',r.revision);
END $fn$;
ALTER FUNCTION public.admin_save_withdrawal_limit(text,text,text,numeric,numeric,bigint,text) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.admin_save_withdrawal_limit(text,text,text,numeric,numeric,bigint,text)
  FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.admin_save_withdrawal_limit(text,text,text,numeric,numeric,bigint,text)
  TO authenticated;

-- Só um membro ativo, verificado, não admin e exclusivamente limits.review pode decidir.
CREATE FUNCTION public.admin_review_withdrawal_limit(
  _id uuid,_approve boolean,_reason text
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $fn$
DECLARE
  a uuid; q public.staff_change_requests;
  r public.withdrawal_limits; n public.withdrawal_limits;
  new_min numeric; new_max numeric; target text;
BEGIN
  a:=public.staff_authorize('limits.review');
  PERFORM pg_advisory_xact_lock(hashtextextended('liveteka:limits:configuration',0));

  IF _id IS NULL OR _approve IS NULL OR _reason IS NULL
    OR length(btrim(_reason))<3 OR length(_reason)>2000 THEN
    RAISE EXCEPTION 'reason_required';
  END IF;

  SELECT * INTO q FROM public.staff_change_requests WHERE id=_id FOR UPDATE;
  IF NOT FOUND OR q.operation<>'limits.change' OR q.status<>'pending' THEN
    RAISE EXCEPTION 'missing_or_terminal_request';
  END IF;
  IF q.requested_by=a THEN RAISE EXCEPTION 'self_approval_forbidden'; END IF;
  IF NOT public.staff_inviter_valid(q.requested_by) THEN
    RAISE EXCEPTION 'requester_no_longer_authorized';
  END IF;

  SELECT * INTO r FROM public.withdrawal_limits WHERE currency='AOA' FOR UPDATE;
  IF NOT FOUND OR q.payload->>'currency' IS DISTINCT FROM 'AOA'
    OR q.payload->>'country' IS DISTINCT FROM 'AO'
    OR q.payload->>'market' IS DISTINCT FROM 'AO-main'
    OR (q.payload->>'revision')::bigint IS DISTINCT FROM r.revision
    OR (q.payload->'previous'->>'min_amount')::numeric IS DISTINCT FROM r.min_amount
    OR (q.payload->'previous'->>'max_daily_amount')::numeric IS DISTINCT FROM r.max_daily_amount
    OR q.payload->'previous'->>'timezone' IS DISTINCT FROM r.timezone THEN
    RAISE EXCEPTION 'configuration_changed_reload';
  END IF;

  new_min:=(q.payload->'requested'->>'min_amount')::numeric;
  new_max:=(q.payload->'requested'->>'max_daily_amount')::numeric;
  IF new_min IS NULL OR new_max IS NULL
    OR new_min::text IN ('NaN','Infinity','-Infinity')
    OR new_max::text IN ('NaN','Infinity','-Infinity')
    OR new_min<=0 OR new_max<new_min
    OR round(new_min,2)<>new_min OR round(new_max,2)<>new_max THEN
    RAISE EXCEPTION 'invalid_limit';
  END IF;

  target:=CASE WHEN _approve THEN 'approved' ELSE 'rejected' END;
  IF _approve THEN
    UPDATE public.withdrawal_limits
    SET min_amount=new_min,max_daily_amount=new_max,
      revision=revision+1,updated_at=clock_timestamp()
    WHERE currency='AOA'
    RETURNING * INTO n;
    PERFORM public.withdrawal_limit_aoa_required();
  ELSE
    n:=r;
  END IF;

  UPDATE public.staff_change_requests
  SET status=target,reviewed_by=a,reviewed_at=clock_timestamp(),review_reason=btrim(_reason)
  WHERE id=q.id;

  PERFORM public.fin_audit(
    'limits.change.'||target,'withdrawal_limits','AOA',to_jsonb(r)::text,to_jsonb(n)::text,
    'ok',q.id::text,jsonb_build_object(
      'requested_by',q.requested_by,'reviewed_by',a,'reason',btrim(_reason))
  );
  RETURN jsonb_build_object(
    'ok',true,'status',target,'revision',r.revision,
    'applied_revision',CASE WHEN _approve THEN n.revision ELSE NULL END
  );
END $fn$;
ALTER FUNCTION public.admin_review_withdrawal_limit(uuid,boolean,text) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.admin_review_withdrawal_limit(uuid,boolean,text)
  FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.admin_review_withdrawal_limit(uuid,boolean,text) TO authenticated;

-- Gestor/administradores e staff com limits.read leem a configuração. O aprovador
-- independente lê apenas propostas limits.change; não recebe leitura financeira geral.
ALTER POLICY withdrawal_limits_read ON public.withdrawal_limits
USING((select public.staff_can('limits.read')));
GRANT SELECT ON public.withdrawal_limits TO authenticated;

ALTER POLICY fin_audit_select_admin ON public.financial_audit_log USING(
  (resource IN ('staff_members','staff_roles') AND (select public.staff_can('team.read')))
  OR (resource='withdrawal_limits' AND (select public.staff_can('limits.read')))
  OR (resource NOT IN ('staff_members','staff_roles','withdrawal_limits')
      AND (select public.staff_can('finance.view')))
);

-- Nenhuma escrita direta pela aplicação; as RPCs pertencem a postgres e passam pela
-- fila imutável do M2. SELECT de serviço permanece, sem poder contornar a dupla autorização.
REVOKE INSERT,UPDATE,DELETE,TRUNCATE ON public.withdrawal_limits
  FROM PUBLIC,anon,authenticated,service_role;
-- Preservar INSERT de service_role: escritores existentes e processos de serviço
-- continuam a usar a auditoria central. Apenas clientes anónimos/autenticados não
-- podem inserir diretamente; fin_audit permanece SECURITY DEFINER e inalterado.
REVOKE INSERT ON public.financial_audit_log FROM PUBLIC,anon,authenticated;
REVOKE UPDATE,DELETE,TRUNCATE ON public.financial_audit_log
  FROM PUBLIC,anon,authenticated,service_role;

-- Deliberadamente ausentes: CREATE/REPLACE de request_store_withdrawal, request_payout,
-- store_withdrawn_today, payout_withdrawn_today, user_withdrawn_today, Ledger,
-- admin_settle_payout, admin_withdrawal_action ou qualquer outra operação financeira.
