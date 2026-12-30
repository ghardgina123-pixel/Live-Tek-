-- LIVE TEKÁ — ADENDA (PROPOSTA, NÃO APLICADA). Aguarda autorização expressa.
-- Dois defeitos comprovados no ensaio de 30/12, fora do SQL complementar aprovado.
-- Só altera regras existentes; não altera nenhuma linha, valor, limite ou saldo.

-- A. Taxa de adesão: o gatilho das lojas repunha em silêncio o estado da taxa quando
-- quem decide é um colaborador financeiro sem papel de administrador.
CREATE OR REPLACE FUNCTION public.guard_store_campaign_fields()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE fee_decision boolean := false;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    -- O titular nunca decide a taxa da própria loja, mesmo que integre a equipa.
    IF OLD.owner_id IS DISTINCT FROM auth.uid() THEN
      fee_decision := CASE
        WHEN NEW.signup_fee_status IN ('paid','waived') THEN public.staff_can('finance.approve')
        WHEN NEW.signup_fee_status = 'pending' THEN public.staff_can('finance.reject')
        ELSE false END;
    END IF;
    IF NOT COALESCE(fee_decision,false) THEN
      NEW.signup_fee_status := OLD.signup_fee_status;
      NEW.signup_fee_waived_by := OLD.signup_fee_waived_by;
      NEW.signup_fee_waived_at := OLD.signup_fee_waived_at;
      NEW.signup_fee_waived_reason := OLD.signup_fee_waived_reason;
    END IF;
    NEW.registration_position := OLD.registration_position;
    NEW.signup_fee_aoa := OLD.signup_fee_aoa;
    NEW.review_state := OLD.review_state;
    NEW.partner_type := OLD.partner_type;
    NEW.owner_id := OLD.owner_id;
  END IF;
  RETURN NEW;
END;
$function$;

-- B. Expiração automática: a tarefa horária da própria base (sem utilizador, sessão
-- «postgres») só pode fazer ativa→carência e carência→suspensa. A API liga-se sempre
-- com outra sessão («authenticator»), pelo que nenhum cliente alcança esta exceção.
DO $patch$
DECLARE d text; f text; needle text;
BEGIN
  FOREACH f IN ARRAY ARRAY['guard_status_admin_only','enforce_subscription_integrity'] LOOP
    d := pg_get_functiondef(('public.'||f||'()')::regprocedure);
    needle := CASE f WHEN 'guard_status_admin_only'
      THEN E'  IF TG_TABLE_NAME = \'store_subscriptions\' THEN\n'
      ELSE E'  IF COALESCE(service_call,false) THEN RETURN NEW; END IF;\n' END;
    IF (length(d)-length(replace(d,needle,'')))/length(needle) <> 1 THEN RAISE EXCEPTION 'unexpected_definition: %', f; END IF;
    d := replace(d, needle,
      CASE f WHEN 'guard_status_admin_only' THEN needle ELSE '' END ||
      E'    IF auth.uid() IS NULL AND session_user = \'postgres\' AND (\n' ||
      E'      (OLD.status = \'active\' AND NEW.status = \'grace\' AND OLD.expires_at <= now()) OR\n' ||
      E'      (OLD.status = \'grace\' AND NEW.status = \'suspended\' AND OLD.grace_until <= now())) THEN RETURN NEW; END IF;\n' ||
      CASE f WHEN 'guard_status_admin_only' THEN '' ELSE needle END);
    EXECUTE d;
  END LOOP;
END $patch$;
