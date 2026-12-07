-- Conjunto 3: leitura segura sobre estruturas existentes. Transação gerida pela ferramenta.
DO $$ BEGIN
 IF to_regprocedure('public.staff_can(text)') IS NULL OR to_regprocedure('public.staff_inviter_valid(uuid)') IS NULL
 OR to_regprocedure('public.fin_audit(text,text,text,text,text,text,text,jsonb)') IS NULL
 OR to_regprocedure('public.withdrawal_bank_identifier_valid(text)') IS NULL THEN RAISE EXCEPTION 'conjunto3_dependencies_missing'; END IF;
END; $$;
CREATE OR REPLACE FUNCTION public.finance_mask(_value text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path=pg_catalog AS $$
 SELECT CASE WHEN nullif(btrim(_value),'') IS NULL THEN NULL ELSE '•••• '||CASE WHEN length(regexp_replace(_value,'[[:space:]]','','g'))>4 THEN right(regexp_replace(_value,'[[:space:]]','','g'),4) ELSE '••••' END END
$$;
CREATE OR REPLACE FUNCTION public.finance_beneficiary_sources()
RETURNS TABLE(beneficiary_id uuid,user_id uuid,kind text,name text,email text,bank text,holder text,identifier text,bi text,registered_at timestamptz,validation text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
 WITH sources AS (
 SELECT s.id beneficiary_id,s.owner_id user_id,'store'::text kind,s.name name,u.email::text email,b.bank_name bank,b.bank_holder holder,b.bank_account identifier,i.bi_normalized bi,s.created_at registered_at,
 i.identity_locked_at,i.identity_conflict,i.legal_name,b.legal_name company_name
 FROM public.stores s JOIN auth.users u ON u.id=s.owner_id LEFT JOIN public.store_private b ON b.store_id=s.id LEFT JOIN public.customer_fiscal_profiles i ON i.user_id=s.owner_id
 UNION ALL
 SELECT c.id,c.user_id,'courier',c.full_name,u.email::text,b.bank_name,b.account_holder,coalesce(nullif(btrim(b.iban),''),b.account_number),i.bi_normalized,c.created_at,i.identity_locked_at,i.identity_conflict,i.legal_name,NULL
 FROM public.couriers c JOIN auth.users u ON u.id=c.user_id LEFT JOIN public.customer_fiscal_profiles i ON i.user_id=c.user_id
 LEFT JOIN LATERAL (SELECT a.* FROM public.user_payment_accounts a WHERE a.user_id=c.user_id AND a.method_type='bank_transfer' ORDER BY a.is_default DESC,a.updated_at DESC,a.id LIMIT 1) b ON true
 UNION ALL
 SELECT c.id,c.user_id,'affiliate',coalesce(i.legal_name,p.display_name),u.email::text,b.bank_name,b.account_holder,coalesce(nullif(btrim(b.iban),''),b.account_number),i.bi_normalized,c.created_at,i.identity_locked_at,i.identity_conflict,i.legal_name,NULL
 FROM public.affiliate_accounts c JOIN auth.users u ON u.id=c.user_id LEFT JOIN public.profiles p ON p.id=c.user_id LEFT JOIN public.customer_fiscal_profiles i ON i.user_id=c.user_id
 LEFT JOIN LATERAL (SELECT a.* FROM public.user_payment_accounts a WHERE a.user_id=c.user_id AND a.method_type='bank_transfer' ORDER BY a.is_default DESC,a.updated_at DESC,a.id LIMIT 1) b ON true
 ) SELECT beneficiary_id,user_id,kind,name,email,bank,holder,identifier,bi,registered_at,
 CASE WHEN nullif(btrim(identifier),'') IS NULL OR nullif(btrim(bank),'') IS NULL OR nullif(btrim(holder),'') IS NULL THEN 'missing'
 WHEN identity_locked_at IS NULL OR coalesce(identity_conflict,false) OR nullif(bi,'') IS NULL OR nullif(btrim(legal_name),'') IS NULL THEN 'identity_required'
 WHEN NOT public.withdrawal_bank_identifier_valid(upper(regexp_replace(identifier,'[[:space:]]','','g'))) THEN 'invalid'
 WHEN lower(regexp_replace(btrim(holder),'[[:space:]]+',' ','g')) IS DISTINCT FROM lower(regexp_replace(btrim(legal_name),'[[:space:]]+',' ','g'))
 AND (kind<>'store' OR lower(regexp_replace(btrim(holder),'[[:space:]]+',' ','g')) IS DISTINCT FROM lower(regexp_replace(btrim(coalesce(company_name,'')),'[[:space:]]+',' ','g'))) THEN 'holder_mismatch'
 ELSE 'registered' END FROM sources
$$;
CREATE OR REPLACE FUNCTION public.finance_beneficiaries(_filters jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE res jsonb; BEGIN
 IF NOT public.staff_can('finance.view') THEN RAISE EXCEPTION 'not_authorized'; END IF;
 WITH filtered AS (SELECT * FROM public.finance_beneficiary_sources() b WHERE
 (coalesce(_filters->>'search','')='' OR concat_ws(' ',b.name,b.email) ILIKE '%'||left(_filters->>'search',120)||'%')
 AND (coalesce(_filters->>'kind','')='' OR b.kind=_filters->>'kind')
 AND (coalesce(_filters->>'bank','')='' OR b.bank ILIKE '%'||left(_filters->>'bank',120)||'%')
 AND (coalesce(_filters->>'validation','')='' OR b.validation=_filters->>'validation')
 AND (nullif(_filters->>'from','') IS NULL OR b.registered_at>=(_filters->>'from')::timestamptz)
 AND (nullif(_filters->>'to','') IS NULL OR b.registered_at<(_filters->>'to')::date+interval '1 day')),
 page AS (SELECT * FROM filtered ORDER BY registered_at DESC,beneficiary_id LIMIT 50 OFFSET greatest(0,least(coalesce((_filters->>'offset')::int,0),100000)))
 SELECT jsonb_build_object('canReveal',public.staff_inviter_valid(auth.uid()),'total',(SELECT count(*) FROM filtered),'rows',coalesce((SELECT jsonb_agg(jsonb_build_object('id',b.beneficiary_id,'user_id',b.user_id,'kind',b.kind,'name',b.name,'email',b.email,'bank',b.bank,'holder',b.holder,'account',public.finance_mask(b.identifier),'bi',public.finance_mask(b.bi),'created_at',b.registered_at,'validation',b.validation)) FROM page b),'[]'::jsonb)) INTO res;
 RETURN res;
END; $$;
CREATE OR REPLACE FUNCTION public.finance_reveal_bank(_id uuid,_kind text,_reason text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE b record; BEGIN
 IF NOT public.staff_can('finance.view') OR NOT public.staff_inviter_valid(auth.uid()) THEN RAISE EXCEPTION 'not_authorized'; END IF;
 IF length(btrim(coalesce(_reason,'')))<10 OR length(_reason)>500 THEN RAISE EXCEPTION 'justification_required'; END IF;
 SELECT * INTO b FROM public.finance_beneficiary_sources() WHERE beneficiary_id=_id AND kind=_kind;
 IF NOT FOUND THEN RAISE EXCEPTION 'beneficiary_not_found'; END IF;
 PERFORM public.fin_audit('bank.details.viewed','bank_beneficiary',_id::text,NULL,NULL,'viewed',gen_random_uuid()::text,jsonb_build_object('reason',_reason,'beneficiary_id',_id,'user_id',b.user_id,'kind',_kind));
 RETURN jsonb_build_object('holder',b.holder,'bank',b.bank,'account',b.identifier,'bi',b.bi);
END; $$;
CREATE OR REPLACE FUNCTION public.finance_beneficiary_history(_id uuid,_kind text,_offset int DEFAULT 0) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE b record;res jsonb; BEGIN
 IF NOT public.staff_can('finance.view') THEN RAISE EXCEPTION 'not_authorized'; END IF;
 SELECT * INTO b FROM public.finance_beneficiary_sources() WHERE beneficiary_id=_id AND kind=_kind;
 IF NOT FOUND THEN RAISE EXCEPTION 'beneficiary_not_found'; END IF;
 WITH history AS (
 SELECT w.id,w.amount_aoa,w.status,w.created_at,w.updated_at,public.finance_mask(coalesce(w.destination->>'iban',w.destination->>'account')) account FROM public.store_withdrawals w WHERE _kind='store' AND w.store_id=_id
 UNION ALL
 SELECT w.id,w.amount_aoa,w.status,w.created_at,w.updated_at,public.finance_mask(coalesce(w.destination->>'iban',w.destination->>'account')) FROM public.payout_requests w WHERE _kind IN ('courier','affiliate') AND w.user_id=b.user_id AND w.kind=_kind),
 page AS(SELECT * FROM history ORDER BY created_at DESC,id LIMIT 50 OFFSET greatest(0,least(_offset,100000)))
 SELECT jsonb_build_object('total',(SELECT count(*) FROM history),'rows',coalesce((SELECT jsonb_agg(to_jsonb(page)) FROM page),'[]')) INTO res; RETURN res;
END; $$;
CREATE OR REPLACE FUNCTION public.finance_audit_search(_filters jsonb DEFAULT '{}') RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE res jsonb;b record; BEGIN
 IF NOT public.staff_can('finance.view') THEN RAISE EXCEPTION 'not_authorized'; END IF;
 IF nullif(_filters->>'beneficiary','') IS NOT NULL THEN
 SELECT * INTO b FROM public.finance_beneficiary_sources() WHERE beneficiary_id=(_filters->>'beneficiary')::uuid AND kind=_filters->>'kind';
 IF NOT FOUND THEN RAISE EXCEPTION 'beneficiary_not_found'; END IF; END IF;
 WITH filtered AS (SELECT a.* FROM public.financial_audit_log a WHERE a.resource NOT IN ('staff_members','staff_roles','withdrawal_limits')
 AND (coalesce(_filters->>'action','')='' OR a.action ILIKE '%'||left(_filters->>'action',100)||'%')
 AND (coalesce(_filters->>'actor','')='' OR a.actor_id::text=_filters->>'actor' OR EXISTS(SELECT 1 FROM auth.users u LEFT JOIN public.profiles p ON p.id=u.id WHERE u.id=a.actor_id AND concat_ws(' ',u.email,p.display_name) ILIKE '%'||left(_filters->>'actor',120)||'%'))
 AND (coalesce(_filters->>'status','')='' OR a.result=_filters->>'status' OR a.new_state=_filters->>'status')
 AND (nullif(_filters->>'from','') IS NULL OR a.created_at>=(_filters->>'from')::timestamptz)
 AND (nullif(_filters->>'to','') IS NULL OR a.created_at<(_filters->>'to')::date+interval '1 day')
 AND (nullif(_filters->>'beneficiary','') IS NULL OR a.resource_id=_filters->>'beneficiary' OR a.metadata->>'beneficiary_id'=_filters->>'beneficiary'
 OR (_filters->>'kind'='store' AND (a.metadata->>'store_id'=_filters->>'beneficiary' OR a.resource_id IN(SELECT id::text FROM public.store_withdrawals WHERE store_id=(_filters->>'beneficiary')::uuid)))
 OR (_filters->>'kind' IN ('courier','affiliate') AND (a.metadata->>'user_id' IN(SELECT user_id::text FROM public.finance_beneficiary_sources() WHERE beneficiary_id=(_filters->>'beneficiary')::uuid AND kind=_filters->>'kind') OR a.resource_id IN(SELECT w.id::text FROM public.payout_requests w JOIN public.finance_beneficiary_sources() s ON s.user_id=w.user_id AND s.kind=w.kind WHERE s.beneficiary_id=(_filters->>'beneficiary')::uuid))))
 ), page AS(SELECT * FROM filtered ORDER BY created_at DESC,id LIMIT 50 OFFSET greatest(0,least(coalesce((_filters->>'offset')::int,0),100000)))
 SELECT jsonb_build_object('total',(SELECT count(*) FROM filtered),'rows',coalesce((SELECT jsonb_agg(jsonb_build_object('id',a.id,'actor_id',a.actor_id,'actor_name',(SELECT display_name FROM public.profiles WHERE id=a.actor_id),'action',a.action,'resource',a.resource,'resource_id',a.resource_id,'result',a.result,'operation_id',a.operation_id,'created_at',a.created_at)) FROM page a),'[]')) INTO res; RETURN res;
END; $$;
CREATE OR REPLACE FUNCTION public.finance_bank_change_audit() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE old_bank jsonb;new_bank jsonb;rid text;uid uuid; BEGIN
 IF TG_OP<>'INSERT' THEN old_bank=to_jsonb(OLD); END IF;
 IF TG_OP<>'DELETE' THEN new_bank=to_jsonb(NEW); END IF;
 IF TG_TABLE_NAME='store_private' THEN
 rid=coalesce(new_bank->>'store_id',old_bank->>'store_id'); SELECT owner_id INTO uid FROM public.stores WHERE id=rid::uuid;
 ELSE rid=coalesce(new_bank->>'id',old_bank->>'id');uid=coalesce(new_bank->>'user_id',old_bank->>'user_id')::uuid; END IF;
 IF TG_OP<>'UPDATE' OR (old_bank->>'bank_account',old_bank->>'iban',old_bank->>'account_number',old_bank->>'bank_name',old_bank->>'bank_holder',old_bank->>'account_holder',old_bank->>'is_default',old_bank->>'method_type') IS DISTINCT FROM (new_bank->>'bank_account',new_bank->>'iban',new_bank->>'account_number',new_bank->>'bank_name',new_bank->>'bank_holder',new_bank->>'account_holder',new_bank->>'is_default',new_bank->>'method_type') THEN
 PERFORM public.fin_audit('bank.details.'||lower(TG_OP),'bank_account',rid,
 public.finance_mask(coalesce(old_bank->>'iban',old_bank->>'account_number',old_bank->>'bank_account')),
 public.finance_mask(coalesce(new_bank->>'iban',new_bank->>'account_number',new_bank->>'bank_account')),
 'recorded',gen_random_uuid()::text,jsonb_build_object('source',TG_TABLE_NAME,'user_id',uid,'store_id',CASE WHEN TG_TABLE_NAME='store_private' THEN rid ELSE NULL END));
 END IF; IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END; $$;
CREATE TRIGGER finance_store_bank_audit AFTER INSERT OR UPDATE OR DELETE ON public.store_private FOR EACH ROW EXECUTE FUNCTION public.finance_bank_change_audit();
CREATE TRIGGER finance_user_bank_audit AFTER INSERT OR UPDATE OR DELETE ON public.user_payment_accounts FOR EACH ROW EXECUTE FUNCTION public.finance_bank_change_audit();
-- Impedir que a leitura administrativa antiga contorne a consulta integral auditada.
-- Os dados fiscais não bancários e os escritores existentes são preservados.
REVOKE SELECT ON public.store_private FROM authenticated;
GRANT SELECT(store_id,nif,bank_name,created_at,updated_at,legal_name,fiscal_address,fiscal_province,fiscal_municipality,fiscal_email,fiscal_phone,tax_regime) ON public.store_private TO authenticated;
REVOKE SELECT(bank_account,bank_holder) ON public.store_private FROM authenticated;
-- Acrescentar fronteira restritiva aos dados não bancários sem substituir a política existente.
CREATE POLICY finance_store_private_read_scope ON public.store_private AS RESTRICTIVE FOR SELECT TO authenticated
 USING (public.staff_can('finance.view') OR EXISTS(SELECT 1 FROM public.stores s WHERE s.id=store_id AND s.owner_id=auth.uid()));
REVOKE ALL ON FUNCTION public.finance_beneficiary_sources(),public.finance_bank_change_audit() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.finance_mask(text),public.finance_beneficiaries(jsonb),public.finance_reveal_bank(uuid,text,text),public.finance_beneficiary_history(uuid,text,int),public.finance_audit_search(jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.finance_beneficiaries(jsonb),public.finance_reveal_bank(uuid,text,text),public.finance_beneficiary_history(uuid,text,int),public.finance_audit_search(jsonb) TO authenticated;
