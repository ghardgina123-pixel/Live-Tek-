-- LIVE TEKÁ — contenção/reversão segura do bloqueio de planos de serviço.
-- SOMENTE REVISÃO. NÃO EXECUTADO. Requer autorização separada.
-- Não restaura o gerador antigo de referências locais e não apaga histórico.

DO $guard$
BEGIN
  IF to_regprocedure('public.create_subscription_intent(uuid,text,text)') IS NULL THEN
    RAISE EXCEPTION 'subscription_intent_not_installed';
  END IF;
END $guard$;

-- Congela todas as chamadas até existir uma proposta oficial revista e aprovada.
REVOKE ALL ON FUNCTION public.create_subscription_intent(uuid,text,text)
  FROM PUBLIC,anon,authenticated,service_role;

COMMENT ON FUNCTION public.create_subscription_intent(uuid,text,text) IS
  'CONTIDO: chamadas revogadas; não restaurar referências locais. Ativação depende de fluxo oficial validado e autorização expressa.';
