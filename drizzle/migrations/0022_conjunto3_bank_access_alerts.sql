-- PROPOSTA FINAL: NAO EXECUTADA. A ferramenta de migracao gere a transacao.
-- Preserva finance_reveal_bank, staff_can, staff_inviter_valid e fin_audit.
DO $preflight$
DECLARE expected record;
BEGIN
 IF to_regprocedure('public.finance_reveal_bank(uuid,text,text)') IS NULL
 OR to_regprocedure('public.staff_inviter_valid(uuid)') IS NULL
 OR to_regprocedure('public.staff_can(text)') IS NULL
 OR to_regprocedure('public.fin_audit(text,text,text,text,text,text,text,jsonb)') IS NULL
 OR to_regclass('public.financial_audit_log') IS NULL
 OR to_regclass('public.user_notifications') IS NULL THEN
  RAISE EXCEPTION 'bank_access_alert_dependencies_missing';
 END IF;
 IF NOT has_function_privilege(current_user,
  'public.fin_audit(text,text,text,text,text,text,text,jsonb)','EXECUTE') THEN
  RAISE EXCEPTION 'bank_access_alert_owner_not_authorized';
 END IF;
 FOR expected IN SELECT * FROM (VALUES
  ('financial_audit_log','id','uuid'),
  ('financial_audit_log','actor_id','uuid'),
  ('financial_audit_log','action','text'),
  ('financial_audit_log','resource','text'),
  ('financial_audit_log','resource_id','text'),
  ('financial_audit_log','previous_state','text'),
  ('financial_audit_log','new_state','text'),
  ('financial_audit_log','result','text'),
  ('financial_audit_log','operation_id','text'),
  ('financial_audit_log','metadata','jsonb'),
  ('financial_audit_log','created_at','timestamptz'),
  ('user_notifications','id','uuid'),
  ('user_notifications','user_id','uuid'),
  ('user_notifications','kind','text'),
  ('user_notifications','title','text'),
  ('user_notifications','body','text'),
  ('user_notifications','url','text'),
  ('user_notifications','ref_id','uuid'),
  ('user_notifications','read_at','timestamptz'),
  ('user_notifications','created_at','timestamptz')
 ) AS columns_required(table_name,column_name,udt_name)
 LOOP
  IF NOT EXISTS(SELECT 1 FROM information_schema.columns c
   WHERE c.table_schema='public' AND c.table_name=expected.table_name
    AND c.column_name=expected.column_name AND c.udt_name=expected.udt_name) THEN
   RAISE EXCEPTION 'bank_access_alert_schema_mismatch:%.%',
    expected.table_name,expected.column_name;
  END IF;
 END LOOP;
 -- Aborta em vez de substituir uma implementacao que entretanto tenha surgido.
 IF to_regprocedure('public.finance_bank_access_prepare()') IS NOT NULL
 OR to_regprocedure('public.finance_bank_access_alert()') IS NOT NULL
 OR EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.financial_audit_log'::regclass
  AND tgname IN ('finance_bank_access_prepare','finance_bank_access_alert'))
 OR to_regclass('public.idx_fin_bank_access_actor_time') IS NOT NULL THEN
  RAISE EXCEPTION 'bank_access_alert_already_present_review_required';
 END IF;
END;
$preflight$;

CREATE INDEX idx_fin_bank_access_actor_time
ON public.financial_audit_log(actor_id,created_at DESC)
WHERE action IN ('bank.details.viewed','bank.access.unusual');

-- Bloqueio antes do INSERT; data real depois da espera, nao inicio da transacao.
CREATE FUNCTION public.finance_bank_access_prepare() RETURNS trigger
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path TO 'pg_catalog','pg_temp'
AS $prepare$
BEGIN
 IF NEW.action='bank.details.viewed' THEN
  IF current_setting('transaction_isolation')<>'read committed' THEN
   RAISE EXCEPTION 'bank_access_requires_read_committed';
  END IF;
  IF NEW.actor_id IS NULL OR NEW.actor_id IS DISTINCT FROM auth.uid()
  OR NOT coalesce(public.staff_inviter_valid(NEW.actor_id),false)
  OR NOT coalesce(public.staff_can('finance.view'),false)
  OR NEW.resource IS DISTINCT FROM 'bank_beneficiary'
  OR NEW.result IS DISTINCT FROM 'viewed' THEN
   RAISE EXCEPTION 'bank_access_alert_actor_or_event_invalid';
  END IF;
  PERFORM pg_advisory_xact_lock(
   hashtextextended('liveteka:bank-access:'||NEW.actor_id::text,0));
 END IF;
 NEW.created_at:=clock_timestamp();
 RETURN NEW;
END;
$prepare$;
REVOKE ALL ON FUNCTION public.finance_bank_access_prepare()
FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.finance_bank_access_alert() RETURNS trigger
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path TO 'pg_catalog','pg_temp'
AS $alert$
DECLARE
 accesses bigint; repeated bigint; local_hour integer;
 rules text[]:='{}'; notification_error text;
BEGIN
 IF NEW.action IS DISTINCT FROM 'bank.details.viewed' THEN RETURN NEW; END IF;
 -- O INSERT atual ja e visivel; conta uma vez e inclui commits anteriores ao bloqueio.
 SELECT count(*),count(*) FILTER (
  WHERE resource_id=NEW.resource_id AND metadata->>'kind'=NEW.metadata->>'kind')
 INTO accesses,repeated
 FROM public.financial_audit_log
 WHERE action='bank.details.viewed' AND actor_id=NEW.actor_id
 AND created_at>=NEW.created_at-interval '10 minutes'
 AND created_at<=NEW.created_at;
 local_hour:=extract(hour FROM NEW.created_at AT TIME ZONE 'Africa/Luanda');
 IF accesses>=5 THEN rules:=array_append(rules,'high_frequency'); END IF;
 IF repeated>=3 THEN rules:=array_append(rules,'repeated_beneficiary'); END IF;
 IF local_hour<6 OR local_hour>=22 THEN rules:=array_append(rules,'outside_hours'); END IF;
 IF cardinality(rules)=0 THEN RETURN NEW; END IF;
 IF EXISTS(SELECT 1 FROM public.financial_audit_log a
  WHERE a.action='bank.access.unusual' AND a.actor_id=NEW.actor_id
  AND a.created_at>=NEW.created_at-interval '15 minutes'
  AND a.created_at<=NEW.created_at
  AND (a.metadata->'rules') @> to_jsonb(rules)) THEN RETURN NEW; END IF;

 -- Obrigatorio: se a auditoria falhar, a revelacao nao e concluida.
 PERFORM public.fin_audit('bank.access.unusual','bank_beneficiary',
  NEW.resource_id,NULL,NULL,'alerted',NEW.id::text,
  jsonb_build_object('source_audit_id',NEW.id,'beneficiary_id',NEW.resource_id,
   'kind',NEW.metadata->>'kind','rules',rules,'accesses_10_minutes',accesses,
   'same_beneficiary_10_minutes',repeated,'timezone','Africa/Luanda'));

 -- O actor foi validado como identidade protegida do Gestor Geral no BEFORE.
 -- Apenas a gravacao da notificacao e tolerante a falhas; nao a auditoria.
 BEGIN
  INSERT INTO public.user_notifications(user_id,kind,title,body,url,ref_id)
  VALUES(NEW.actor_id,'bank.access.unusual','Alerta de acesso bancário incomum',
   'Foi detetado um padrão incomum de consultas integrais. Consulte a auditoria financeira.',
   '/admin/auditoria',NEW.id);
 EXCEPTION WHEN OTHERS THEN
  GET STACKED DIAGNOSTICS notification_error=RETURNED_SQLSTATE;
  -- Sem SQLERRM, dados bancarios ou justificativa no registo de falha.
  PERFORM public.fin_audit('bank.access.notification_failed','bank_beneficiary',
   NEW.resource_id,NULL,NULL,'notification_failed',NEW.id::text,
   jsonb_build_object('source_audit_id',NEW.id,'sqlstate',notification_error,
    'channel','user_notifications'));
 END;
 RETURN NEW;
END;
$alert$;
REVOKE ALL ON FUNCTION public.finance_bank_access_alert()
FROM PUBLIC,anon,authenticated,service_role;

CREATE TRIGGER finance_bank_access_prepare
BEFORE INSERT ON public.financial_audit_log FOR EACH ROW
WHEN (NEW.action IN ('bank.details.viewed','bank.access.unusual','bank.access.notification_failed'))
EXECUTE FUNCTION public.finance_bank_access_prepare();

CREATE TRIGGER finance_bank_access_alert
AFTER INSERT ON public.financial_audit_log FOR EACH ROW
WHEN (NEW.action='bank.details.viewed')
EXECUTE FUNCTION public.finance_bank_access_alert();

-- Sem alteracoes a finance_reveal_bank, ACLs, RLS ou triggers existentes.
-- Sem tabelas novas, movimentos financeiros ou reescrita de auditoria historica.

-- Projecao segura dos motivos e contagens dos alertas na pesquisa existente.
-- Preserva assinatura, filtros, autorizacao e grants de finance_audit_search.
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
 SELECT jsonb_build_object('total',(SELECT count(*) FROM filtered),'rows',coalesce((SELECT jsonb_agg(jsonb_build_object('id',a.id,'actor_id',a.actor_id,'actor_name',(SELECT display_name FROM public.profiles WHERE id=a.actor_id),'action',a.action,'resource',a.resource,'resource_id',a.resource_id,'result',a.result,'operation_id',a.operation_id,'created_at',a.created_at,'alert',CASE WHEN a.action IN ('bank.access.unusual','bank.access.notification_failed') THEN jsonb_build_object('rules',coalesce(a.metadata->'rules','[]'::jsonb),'accesses_10_minutes',a.metadata->'accesses_10_minutes','same_beneficiary_10_minutes',a.metadata->'same_beneficiary_10_minutes','sqlstate',a.metadata->>'sqlstate') ELSE NULL END)) FROM page a),'[]')) INTO res; RETURN res;
END; $$;
