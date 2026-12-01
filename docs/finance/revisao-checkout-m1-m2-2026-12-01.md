# Revisão — Checkout digital, M1 e M2 (01/12/2026)

Somente revisão; nenhum código, dado ou SQL foi alterado ou executado.

## Estado confirmado
- Limites ativos: mínimo 10.000 AOA por levantamento, máximo diário 200.000 AOA (Africa/Luanda), aplicados na base de dados.
- Checkout: só métodos digitais; falha antes de criar pedido ou intenção de pagamento enquanto não existir iniciação oficial no fornecedor. Nenhuma cobrança digital está ativa.
- M1 (edição de limites) e M2 (equipa/convites): NÃO aplicados. Propostas em docs/finance (proposta-m1-integracao-revisada.sql, proposta-m2-integracao-revisada.sql); versões v2 retiradas.
- 18 testes de lógica aprovados (unitários; não são testes bancários nem de produção).

## Bloqueios
1. Falta aprovador independente para alterações de limites (o Gestor 1 não pode aprovar sozinho as próprias alterações) — decisão do responsável.
2. Propostas antigas M1/M2 tinham incompatibilidades com as funções atuais; usar apenas as versões "integracao-revisada".
3. Planos de serviço criam referência local antes de verificar a configuração do gateway — corrigir antes de ativar pagamentos.
4. Banco Atlântico: aguarda credenciais, documentação e confirmação autenticada.

## Não validado
- Execução dos SQL M1/M2 em ambiente isolado.
- Fluxos de pagamento reais e painel do gestor com sessão admin.

## Próximo passo
Aprovação expressa do SQL M2 e depois M1, e indicação do aprovador independente.
