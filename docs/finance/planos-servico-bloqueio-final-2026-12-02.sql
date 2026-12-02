-- LIVE TEKÁ — contenção de referências locais em planos de serviço.
-- REVISÃO FINAL 02/12/2026. NÃO APLICADO. Requer aprovação expressa separada.
-- Não altera histórico, planos, preços, subscrições ou confirmações já registados.
-- Não contém BEGIN/COMMIT: a ferramenta de migração controla a transação.

DO $preflight$
BEGIN
  IF to_regprocedure('public.create_subscription_intent(uuid,text,text)') IS NULL THEN
    RAISE EXCEPTION 'existing_subscription_intent_required';
  END IF;
END $preflight$;

-- Fail closed antes de consultar plano, gerar referência, inserir subscrição ou notificar.
-- Uma configuração de catálogo ou uma referência local nunca prova iniciação no fornecedor.
CREATE OR REPLACE FUNCTION public.create_subscription_intent(
  _store_id uuid,_plan_code text,_payment_method text DEFAULT 'multicaixa_express'::text
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $fn$
BEGIN
  RAISE EXCEPTION 'official_provider_initiation_required';
END $fn$;
ALTER FUNCTION public.create_subscription_intent(uuid,text,text) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.create_subscription_intent(uuid,text,text)
  FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.create_subscription_intent(uuid,text,text)
  TO authenticated,service_role;

COMMENT ON FUNCTION public.create_subscription_intent(uuid,text,text) IS
  'Bloqueado: não gera referências locais. Substituir somente por fluxo oficial validado, com referência e confirmação autenticada do fornecedor.';

-- Não remover este bloqueio quando as credenciais chegarem. A ativação exige nova
-- proposta baseada no contrato oficial: validar loja/plano/preço, comunicar com o
-- fornecedor antes de anunciar pagamento, persistir a operação real devolvida e
-- confirmar pagamento apenas por evidência autenticada. Nenhum endpoint é presumido.
