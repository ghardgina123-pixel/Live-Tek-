# Alertas de consulta bancária — aprovação do SQL

A regra permanente do projeto exige revisão do SQL financeiro antes da aplicação. **Nada foi aplicado à base de dados nesta etapa.**

Critérios iniciais propostos:
- Cinco ou mais consultas integrais em dez minutos pelo mesmo responsável.
- Três ou mais consultas ao mesmo beneficiário e tipo em dez minutos.
- Consulta antes das 06:00 ou a partir das 22:00, em Africa/Luanda.
- Intervalo de quinze minutos para não repetir alertas do mesmo responsável com as mesmas regras; um novo tipo de ocorrência pode gerar outro alerta.

As notificações aparecem no sino existente, apenas na conta protegida do Gestor Geral, com ligação à auditoria. Não incluem BI, IBAN, conta completa ou justificativa. O histórico conserva os critérios, contagens e identificação do registo original. Não se trata de email nem de confirmação de fraude.

Não altera permissões existentes, limites, saldos, Ledger, levantamentos, comissões, destinos bancários ou M1/M2. A consulta integral continua exclusiva do Gestor Geral, justificada e auditada. A falha do registo ou da notificação impede a revelação nesta operação, mantendo tudo na mesma transação.

Esta proposta deteta padrões de **consultas autorizadas concluídas**. Não promete deteção por IP, dispositivo ou localização, nem registo persistente das recusas que atualmente revertem a transação.

## SQL completo

```sql
-- Proposed only: no financial movements; apply only after explicit SQL approval.
DO $$ BEGIN
 IF to_regprocedure('public.finance_reveal_bank(uuid,text,text)') IS NULL
 OR to_regprocedure('public.staff_inviter_valid(uuid)') IS NULL
 OR to_regprocedure('public.fin_audit(text,text,text,text,text,text,text,jsonb)') IS NULL
 OR to_regclass('public.user_notifications') IS NULL THEN
  RAISE EXCEPTION 'bank_access_alert_dependencies_missing';
 END IF;
END $$;

-- Private trigger: successful full-bank consultations only; no secrets in alerts.
CREATE OR REPLACE FUNCTION public.finance_bank_access_alert() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp'
AS $$
DECLARE accesses bigint; repeated bigint; local_hour integer; rules text[] := '{}';
BEGIN
 IF NEW.action <> 'bank.details.viewed' THEN RETURN NEW; END IF;
 IF NEW.actor_id IS DISTINCT FROM auth.uid()
 OR NOT coalesce(public.staff_inviter_valid(NEW.actor_id),false) THEN
  RAISE EXCEPTION 'bank_access_alert_actor_invalid';
 END IF;
 SELECT count(*),count(*) FILTER (WHERE resource_id=NEW.resource_id AND metadata->>'kind'=NEW.metadata->>'kind')
 INTO accesses,repeated FROM public.financial_audit_log
 WHERE action='bank.details.viewed' AND actor_id=NEW.actor_id
 AND created_at >= NEW.created_at - interval '10 minutes' AND created_at <= NEW.created_at;
 local_hour := extract(hour FROM NEW.created_at AT TIME ZONE 'Africa/Luanda');
 IF accesses>=5 THEN rules:=array_append(rules,'high_frequency'); END IF;
 IF repeated>=3 THEN rules:=array_append(rules,'repeated_beneficiary'); END IF;
 IF local_hour<6 OR local_hour>=22 THEN rules:=array_append(rules,'outside_hours'); END IF;
 IF cardinality(rules)=0 THEN RETURN NEW; END IF;
 -- Per actor/rule cooldown; a new type of anomaly still creates an alert.
 IF EXISTS (SELECT 1 FROM public.financial_audit_log a
 WHERE a.action='bank.access.unusual' AND a.actor_id=NEW.actor_id
 AND a.created_at>=NEW.created_at-interval '15 minutes' AND a.created_at<=NEW.created_at
 AND (a.metadata->'rules') @> to_jsonb(rules)) THEN RETURN NEW; END IF;
 PERFORM public.fin_audit('bank.access.unusual','bank_beneficiary',NEW.resource_id,NULL,NULL,'alerted',NEW.id::text,
 jsonb_build_object('source_audit_id',NEW.id,'beneficiary_id',NEW.resource_id,'kind',NEW.metadata->>'kind',
 'rules',rules,'accesses_10_minutes',accesses,'same_beneficiary_10_minutes',repeated,'timezone','Africa/Luanda'));
 INSERT INTO public.user_notifications(user_id,kind,title,body,url,ref_id)
 VALUES(NEW.actor_id,'bank.access.unusual','Alerta de acesso bancário incomum',
 'Foi detetado um padrão incomum de consultas integrais. Consulte a auditoria financeira.',
 '/admin/auditoria',NEW.id);
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.finance_bank_access_alert() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER finance_bank_access_alert AFTER INSERT ON public.financial_audit_log
FOR EACH ROW WHEN (NEW.action='bank.details.viewed') EXECUTE FUNCTION public.finance_bank_access_alert();

-- Preserve the existing authorization, justification and atomic disclosure audit.
-- Serialize before the INSERT so simultaneous RPCs cannot miss frequency counts.
CREATE OR REPLACE FUNCTION public.finance_reveal_bank(_id uuid,_kind text,_reason text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp'
AS $$
DECLARE b record; BEGIN
 IF NOT public.staff_can('finance.view') OR NOT public.staff_inviter_valid(auth.uid()) THEN RAISE EXCEPTION 'not_authorized'; END IF;
 IF length(btrim(coalesce(_reason,'')))<10 OR length(_reason)>500 THEN RAISE EXCEPTION 'justification_required'; END IF;
 SELECT * INTO b FROM public.finance_beneficiary_sources() WHERE beneficiary_id=_id AND kind=_kind;
 IF NOT FOUND THEN RAISE EXCEPTION 'beneficiary_not_found'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('liveteka:bank-access:'||auth.uid()::text,0));
 PERFORM public.fin_audit('bank.details.viewed','bank_beneficiary',_id::text,NULL,NULL,'viewed',gen_random_uuid()::text,jsonb_build_object('reason',_reason,'beneficiary_id',_id,'user_id',b.user_id,'kind',_kind));
 RETURN jsonb_build_object('holder',b.holder,'bank',b.bank,'account',b.identifier,'bi',b.bi);
END $$;
-- Existing finance_reveal_bank grants remain unchanged by CREATE OR REPLACE.

```
