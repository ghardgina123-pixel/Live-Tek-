-- Conjunto 2: pedidos aprovados continuam por pagar e devem integrar o resumo existente.
-- Preserva byte a byte todos os restantes cálculos da função.
DO $$
DECLARE definition text; updated_definition text;
BEGIN
 SELECT pg_get_functiondef('public.admin_financial_summary()'::regprocedure) INTO definition;
 IF strpos(definition, 'status IN (''pending'',''processing'')')=0 THEN
  RAISE EXCEPTION 'expected_summary_definition_not_found';
 END IF;
 updated_definition := replace(definition, 'status IN (''pending'',''processing'')', 'status IN (''pending'',''approved'',''processing'')');
 EXECUTE updated_definition;
END $$;