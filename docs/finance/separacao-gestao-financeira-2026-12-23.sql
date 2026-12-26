-- =====================================================================
-- LIVE TEKÁ — SEPARAÇÃO ENTRE PAPEL DE ADMINISTRADOR E GESTÃO FINANCEIRA
-- PROPOSTA — NÃO APLICADA. Fica fora das migrations executáveis até
-- aprovação expressa. Data: 23/12/2026.
--
-- Objetivo: o papel «admin» deixa de abrir, só por si, o módulo
-- Financeiro. Cada operação passa a exigir a permissão financeira
-- correspondente, verificada por public.staff_can(), que já existe:
--   * Gestor Geral verificado  -> todas as permissões finance.*
--   * colaborador ativo        -> só as permissões que lhe foram atribuídas
--   * colaborador suspenso/revogado, ou administrador sem atribuição -> nada
--
-- O que NÃO muda: nenhuma tabela, coluna, linha, saldo, movimento,
-- levantamento, pagamento ou liquidação; nenhuma regra de cálculo; os
-- limites 10.000 / 200.000 AOA; a proibição de aprovar o próprio pedido;
-- a exigência de confirmação bancária para marcar «pago»; o acesso de
-- cada titular aos seus próprios registos. Não cria funções, tabelas,
-- permissões nem cargos novos.
--
-- Técnica: o corpo de cada função é lido da base, troca-se APENAS a
-- expressão de autorização e a função é regravada. Se a expressão não
-- existir exatamente uma vez, a transação inteira é desfeita.
-- =====================================================================

-- =====================================================================
-- BLOCO A — MÓDULO FINANCEIRO (ecrã «Financeiro», levantamentos,
--           pagamentos a lojas, Ledger, faturas, definições financeiras)
-- =====================================================================
BEGIN;

-- A.1 Operações (RPC) --------------------------------------------------
DO $patch$
DECLARE r record; d text; n int;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    -- Consulta: resumo, transações, pedidos de pagamento, documentos fiscais
    ('admin_financial_summary',
     $o$NOT public.has_role(auth.uid(), 'admin'::app_role)$o$,
     $n$NOT public.staff_can('finance.view')$n$),
    ('admin_financial_transactions',
     $o$NOT public.has_role(auth.uid(), 'admin'::app_role)$o$,
     $n$NOT public.staff_can('finance.view')$n$),
    ('admin_payout_requests',
     $o$NOT public.has_role(auth.uid(), 'admin'::app_role)$o$,
     $n$NOT public.staff_can('finance.view')$n$),
    ('admin_platform_fiscal_documents',
     $o$WHERE public.has_role(auth.uid(), 'admin')$o$,
     $n$WHERE public.staff_can('finance.view')$n$),
    -- Carteira da loja: o titular continua a ver a sua; terceiros só com finance.view
    ('store_ledger_summary',
     $o$NOT public.has_role(auth.uid(),'admin')$o$,
     $n$NOT public.staff_can('finance.view')$n$),
    -- Registo de fatura emitida no portal fiscal
    ('admin_register_external_invoice',
     $o$NOT public.has_role(auth.uid(), 'admin')$o$,
     $n$NOT public.staff_can('finance.invoice.register')$n$),
    -- Pedidos de pagamento de afiliados e entregadores: permissão conforme a decisão
    ('admin_settle_payout',
     $o$NOT public.has_role(auth.uid(),'admin')$o$,
     $n$NOT public.staff_can(CASE _status WHEN 'approved' THEN 'finance.approve' WHEN 'processing' THEN 'finance.process' WHEN 'paid' THEN 'finance.process' WHEN 'rejected' THEN 'finance.reject' WHEN 'cancelled' THEN 'finance.reject' END)$n$),
    -- Levantamentos das lojas: permissão conforme a ação
    ('admin_withdrawal_action',
     $o$NOT public.has_role(auth.uid(),'admin')$o$,
     $n$NOT public.staff_can(CASE _action WHEN 'approve' THEN 'finance.approve' WHEN 'process' THEN 'finance.process' WHEN 'pay' THEN 'finance.process' WHEN 'reject' THEN 'finance.reject' END)$n$)
  ) AS t(fn, old_expr, new_expr)
  LOOP
    SELECT pg_get_functiondef(p.oid) INTO STRICT d
      FROM pg_proc p JOIN pg_namespace s ON s.oid = p.pronamespace
     WHERE s.nspname = 'public' AND p.proname = r.fn;
    n := (length(d) - length(replace(d, r.old_expr, ''))) / length(r.old_expr);
    IF n <> 1 THEN
      RAISE EXCEPTION 'bloco A: % tem % ocorrencias da regra antiga (esperada 1); nada foi alterado', r.fn, n;
    END IF;
    EXECUTE replace(d, r.old_expr, r.new_expr);
  END LOOP;
END
$patch$;

-- A.2 Regras de leitura (RLS) ------------------------------------------
-- Em todas: o titular mantém exatamente o acesso que tinha; a parte
-- «qualquer administrador» passa a «quem tem finance.view».

ALTER POLICY ledger_select_owner_admin ON public.ledger_entries
  USING ((SELECT public.staff_can('finance.view')) OR EXISTS (
    SELECT 1 FROM public.stores s WHERE s.id = ledger_entries.store_id AND s.owner_id = auth.uid()));

ALTER POLICY payouts_select_owner_or_admin ON public.payouts
  USING ((SELECT public.staff_can('finance.view')) OR EXISTS (
    SELECT 1 FROM public.stores s WHERE s.id = payouts.store_id AND s.owner_id = auth.uid()));

ALTER POLICY "own payout requests" ON public.payout_requests
  USING (user_id = auth.uid() OR (SELECT public.staff_can('finance.view')));

ALTER POLICY withdrawals_select_owner_admin ON public.store_withdrawals
  USING ((SELECT public.staff_can('finance.view')) OR EXISTS (
    SELECT 1 FROM public.stores s WHERE s.id = store_withdrawals.store_id AND s.owner_id = auth.uid()));

ALTER POLICY invoices_admin_read ON public.invoices
  USING ((SELECT public.staff_can('finance.view')));

ALTER POLICY invoice_items_read_via_owned_invoice ON public.invoice_items
  USING (EXISTS (
    SELECT 1 FROM public.invoices i
     WHERE i.id = invoice_items.invoice_id
       AND ((SELECT public.staff_can('finance.view'))
         OR (i.store_id IS NOT NULL AND EXISTS (
               SELECT 1 FROM public.stores s WHERE s.id = i.store_id AND s.owner_id = auth.uid()))
         OR (i.order_id IS NOT NULL AND EXISTS (
               SELECT 1 FROM public.orders o WHERE o.id = i.order_id AND o.customer_id = auth.uid())))));

ALTER POLICY invoice_series_admin_read ON public.invoice_series
  USING ((SELECT public.staff_can('finance.view')));

ALTER POLICY financial_settings_read ON public.financial_settings
  USING ((SELECT public.staff_can('finance.view')));

ALTER POLICY affiliate_commissions_select_own ON public.affiliate_commissions
  USING ((SELECT public.staff_can('finance.view')) OR EXISTS (
    SELECT 1 FROM public.affiliate_accounts a
     WHERE a.id = affiliate_commissions.affiliate_id AND a.user_id = auth.uid()));

ALTER POLICY sub_payments_owner_read ON public.subscription_payments
  USING (EXISTS (SELECT 1 FROM public.stores s
                  WHERE s.id = subscription_payments.store_id AND s.owner_id = auth.uid())
         OR (SELECT public.staff_can('finance.view')));

ALTER POLICY invoices_owner_read ON public.subscription_invoices
  USING (EXISTS (SELECT 1 FROM public.stores s
                  WHERE s.id = subscription_invoices.store_id AND s.owner_id = auth.uid())
         OR (SELECT public.staff_can('finance.view')));

-- Identidade fiscal da plataforma: consulta com finance.view;
-- criação/alteração só com finance.invoice.register.
ALTER POLICY pfi_admin_select ON public.platform_fiscal_identity
  USING ((SELECT public.staff_can('finance.view')));
ALTER POLICY pfi_admin_insert ON public.platform_fiscal_identity
  WITH CHECK ((SELECT public.staff_can('finance.invoice.register')));
ALTER POLICY pfi_admin_update ON public.platform_fiscal_identity
  USING ((SELECT public.staff_can('finance.invoice.register')))
  WITH CHECK ((SELECT public.staff_can('finance.invoice.register')));

-- A.3 Verificação dentro da mesma transação ----------------------------
DO $check$
DECLARE c int;
BEGIN
  SELECT count(*) INTO c FROM pg_proc p JOIN pg_namespace s ON s.oid = p.pronamespace
   WHERE s.nspname = 'public'
     AND p.proname IN ('admin_financial_summary','admin_financial_transactions','admin_payout_requests',
                       'admin_platform_fiscal_documents','store_ledger_summary',
                       'admin_register_external_invoice','admin_settle_payout','admin_withdrawal_action')
     AND (pg_get_functiondef(p.oid) ~ 'has_role\(' OR pg_get_functiondef(p.oid) !~ 'staff_can\(');
  IF c <> 0 THEN RAISE EXCEPTION 'bloco A: % operacoes ainda dependem do papel admin', c; END IF;

  SELECT count(*) INTO c FROM pg_policies
   WHERE schemaname = 'public'
     AND tablename IN ('ledger_entries','payouts','payout_requests','store_withdrawals','invoices',
                       'invoice_items','invoice_series','financial_settings','affiliate_commissions',
                       'subscription_payments','subscription_invoices','platform_fiscal_identity')
     AND (coalesce(qual,'') || coalesce(with_check,'')) ~ 'has_role';
  IF c <> 0 THEN RAISE EXCEPTION 'bloco A: % regras de leitura ainda dependem do papel admin', c; END IF;
END
$check$;

COMMIT;

-- =====================================================================
-- BLOCO B — DECISÕES DE PAGAMENTO FORA DO ECRÃ «FINANCEIRO»
-- (taxa de adesão das lojas, subscrições de parceiros, taxa de live das
--  imobiliárias). Aprovável em separado do Bloco A.
-- As LEITURAS destas tabelas e dos dados privados das lojas ficam como
-- estão: os ecrãs de aprovação de lojas e imobiliárias dependem delas e
-- só podem ser separadas quando existirem permissões operacionais e
-- comerciais (Etapa B da proposta de 20/12/2026).
-- =====================================================================
BEGIN;

DO $patch$
DECLARE r record; d text; n int;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('admin_signup_fees',
     $o$NOT public.has_role(auth.uid(), 'admin'::app_role)$o$,
     $n$NOT public.staff_can('finance.view')$n$),
    ('admin_confirm_signup_fee',
     $o$NOT public.has_role(auth.uid(),'admin'::app_role)$o$,
     $n$NOT public.staff_can('finance.approve')$n$),
    ('admin_waive_signup_fee',
     $o$NOT public.has_role(auth.uid(),'admin'::app_role)$o$,
     $n$NOT public.staff_can('finance.approve')$n$),
    ('admin_reject_signup_fee',
     $o$NOT public.has_role(auth.uid(),'admin'::app_role)$o$,
     $n$NOT public.staff_can('finance.reject')$n$),
    ('admin_list_subscriptions',
     $o$NOT public.has_role(auth.uid(), 'admin'::app_role)$o$,
     $n$NOT public.staff_can('finance.view')$n$),
    ('admin_reprocess_subscription',
     $o$NOT public.has_role(auth.uid(), 'admin'::app_role)$o$,
     $n$NOT public.staff_can(CASE WHEN _approve THEN 'finance.approve' ELSE 'finance.reject' END)$n$),
    ('admin_approve_agency_live_fee',
     $o$NOT public.has_role(auth.uid(), 'admin')$o$,
     $n$NOT public.staff_can('finance.approve')$n$),
    ('admin_reject_agency_live_fee',
     $o$NOT public.has_role(auth.uid(), 'admin')$o$,
     $n$NOT public.staff_can('finance.reject')$n$)
  ) AS t(fn, old_expr, new_expr)
  LOOP
    SELECT pg_get_functiondef(p.oid) INTO STRICT d
      FROM pg_proc p JOIN pg_namespace s ON s.oid = p.pronamespace
     WHERE s.nspname = 'public' AND p.proname = r.fn;
    n := (length(d) - length(replace(d, r.old_expr, ''))) / length(r.old_expr);
    IF n <> 1 THEN
      RAISE EXCEPTION 'bloco B: % tem % ocorrencias da regra antiga (esperada 1); nada foi alterado', r.fn, n;
    END IF;
    EXECUTE replace(d, r.old_expr, r.new_expr);
  END LOOP;
END
$patch$;

-- Alterações diretas ao estado de pagamento: só quem aprova ou rejeita.
ALTER POLICY ssf_admin_update ON public.store_signup_fees
  USING ((SELECT public.staff_can('finance.approve')) OR (SELECT public.staff_can('finance.reject')))
  WITH CHECK ((SELECT public.staff_can('finance.approve')) OR (SELECT public.staff_can('finance.reject')));

ALTER POLICY store_subs_update_admin ON public.store_subscriptions
  USING ((SELECT public.staff_can('finance.approve')) OR (SELECT public.staff_can('finance.reject')))
  WITH CHECK ((SELECT public.staff_can('finance.approve')) OR (SELECT public.staff_can('finance.reject')));

ALTER POLICY agency_live_fees_update_admin ON public.agency_live_fees
  USING ((SELECT public.staff_can('finance.approve')) OR (SELECT public.staff_can('finance.reject')))
  WITH CHECK ((SELECT public.staff_can('finance.approve')) OR (SELECT public.staff_can('finance.reject')));

COMMIT;

-- =====================================================================
-- REVERSÃO (só se for necessária; repõe a regra anterior, sem tocar em dados)
-- Bloco A: executar o mesmo DO $patch$ com old_expr e new_expr trocados e
-- repor has_role(auth.uid(),'admin'::app_role) no lugar de
-- (SELECT public.staff_can(...)) em cada ALTER POLICY acima.
-- Bloco B: idem. As definições atuais ficam guardadas no histórico das
-- migrations 0005–0031 e podem ser regravadas tal como estão.
-- =====================================================================

-- HISTÓRICO: Blocos A e B autorizados em 24/12/2026 às 07:11 UTC e aplicados como 0032.
-- Este ficheiro preserva a proposta original; não deve voltar a ser executado.
-- Resultado e pendências: docs/finance/resultado-separacao-financeira.md.
