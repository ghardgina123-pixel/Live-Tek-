# Live Teká — Conjunto 2: destinos bancários imutáveis

## Estado real

**Implementação aplicada; validação integral em contas reais ainda pendente.**

Oito grupos de testes executados em PostgreSQL local descartável, com as funções de dependência capturadas da implementação existente e o SQL efetivamente aplicado da migração 0015. Os dados, identidades e saldos fictícios desses testes existiram apenas na base local. Este ensaio não equivale a homologação bancária nem a uma operação financiada na aplicação real.

## Alterações efetivamente aplicadas

- `0015_conjunto2_immutable_withdrawal_destinations.sql`: reutiliza `store_private`, `store_withdrawals`, `user_payment_accounts` e `payout_requests`; não cria tabelas ou carteiras paralelas.
- Captura, no servidor e durante o pedido, o utilizador beneficiário, identidade pessoal registada, titular bancário, banco, IBAN/número de conta, origem da informação, moeda AOA e momento da captura.
- O destino recebido do telemóvel é substituído pelos dados registados do próprio titular. Contas de afiliados/entregadores são selecionadas entre `bank_transfer`, primeiro a predefinida e depois a mais recentemente atualizada, com desempate por identificador.
- Exige identidade pessoal completa e sem conflito, banco/titular/identificador preenchidos, formato bancário válido e correspondência do titular com o nome registado. Lojas podem usar o titular empresarial registado em `store_private.legal_name`.
- Valida o checksum ISO do IBAN; números domésticos recebem apenas validação sintática. **Nenhuma destas validações prova externamente que a conta existe ou pertence à pessoa: essa comprovação depende do banco.**
- Bloqueia alteração de destino, montante, beneficiário e campos de identificação do pedido; alterações posteriores ou eliminação da conta bancária não reescrevem pedidos anteriores. Pedidos de afiliados/entregadores não podem ser eliminados; as proteções preexistentes dos lojistas permanecem.
- Afiliados/entregadores passam a distinguir `pending`, `approved`, `processing`, `rejected`, `paid` e `cancelled`, preservando os registos antigos. As carteiras consideram `approved` como pedido aberto e continuam a reservar esse valor pelas fórmulas existentes.
- Corrige `admin_settle_payout`: deixa de escrever colunas inexistentes, exige gestor autenticado, impede autoaprovação, valida transições e exige motivo para rejeitar/cancelar. A rejeição repõe a disponibilidade segundo as fórmulas já existentes.
- Corrige `admin_withdrawal_action` para recusar pagamento manual e preservar a reserva/libertação existente no Ledger. As ações administrativas não autorizam transferências.
- `0016_conjunto2_include_approved_payouts_in_summary.sql`: inclui pedidos aprovados nos valores ainda por pagar do resumo financeiro existente, sem alterar os restantes cálculos.
- Não altera RLS, papéis, comissões, funções de cálculo dos limites, M1/M2 ou vínculos empresariais de entregadores. Não implementa GPO nem integração bancária.

## Interfaces existentes

- Carteiras de lojistas, afiliados e entregadores apresentam o destino histórico com número mascarado e estados reais; afiliados/entregadores passam a ter histórico de até 30 pedidos.
- Recusas `ok:false` não geram avisos de sucesso; o motivo real é explicado, incluindo falta de identidade/conta, titular diferente e mínimo insuficiente.
- A oferta automática de saque só fica ativa quando o valor atinge o mínimo devolvido pelo servidor.
- Painel do gestor oferece aprovação, processamento e rejeição conforme o estado permitido; exige motivo para rejeitar. Os botões de marcar manualmente como pago foram removidos.
- Pagamento permanece bloqueado tanto nas RPCs como nas alterações diretas de estado, mesmo com referência manual ou configuração de sessão falsificada. Não existe adaptador bancário oficial autorizado a pagar nesta implementação.

## Testes executados: 38 aprovados

| Grupo pedido | Evidência local executada | Resultado |
|---|---|---|
| 1. Pedido com banco válido | Lojista: pedido de 10.000 AOA, disponível 40.000/reservado 10.000 a partir de 50.000 locais; afiliado e entregador: captura própria e reserva de 50.000 | Aprovado localmente |
| 2. Pedido sem banco | Recusa nos três fluxos, sem pedido ou reserva; identidade incompleta e IBAN inválido também recusados | Aprovado localmente |
| 3. Imutabilidade | Alterar conta da loja/conta pessoal ou eliminar a conta não modifica snapshot; tentativa direta de alterar destino é bloqueada | Aprovado localmente |
| 4. Titular correto | Payload falsificado ignorado; titular diferente e perfis não habilitados recusados; outro utilizador não lê destinos nem solicita levantamento de loja alheia | Aprovado localmente |
| 5. Aprovação/rejeição | Aprovado permanece reservado, pode avançar a processamento, não é pago; autoaprovação/não-admin recusados; referência/flag manual não paga | Aprovado localmente |
| 6. Saldos | Reserva mantém-se após aprovação; rejeição lojista liberta uma só vez; rejeição afiliado/entregador devolve disponibilidade pelas fórmulas existentes | Aprovado localmente |
| 7. Respostas reais | RPCs devolvem `ok:false` para transição inválida, motivo ausente, pedido inexistente e pedido aberto; auditoria não contém o número completo de conta | Aprovado localmente |
| 8. Limites | 9.999 recusado, 10.000 aceite, 200.001 recusado para loja; teto automático 200.000 por tipo existente; início do dia em Africa/Luanda | Aprovado localmente |

- **26 testes de integração PostgreSQL**, executando a migração 0015 efetivamente aplicada.
- **3 testes de lógica de apresentação**, incluindo não tratar `ok:false` como sucesso, máscara bancária e mínimo de 10.000 AOA.
- **9 testes internos de comparação de identidade bancária**, regressão já existente. Não são testes de integração com um banco.
- A migração 0016 foi confirmada na definição da função real: inclui `approved`. Não foi testado um total não vazio dessa função em produção.
- A compilação mais recente registou `build OK`.

## Verificação real, sem criar dinheiro

- A base principal confirmou os dois novos guards e os estados permitidos após aplicação.
- Os limites reais permanecem: mínimo **10.000 AOA**, máximo diário **200.000 AOA**, fuso **Africa/Luanda**.
- Carteira de afiliado aberta no navegador com sessão efetivamente iniciada, em 1440 × 1000 e 390 × 844; sem deslocamento horizontal nem erros JavaScript não tratados.
- A carteira mostrou saldo real zero, limites corretos, botão de saque desativado, acesso à conta bancária e histórico vazio.
- Uma chamada real à RPC de pedido devolveu `{"ok":false,"reason":"insufficient_balance","available_aoa":0}`. Não foi criado pedido nem reserva.
- A sessão disponível não tem autorização administrativa: o painel redirecionou para Perfil e a RPC administrativa recusou o acesso. Isto confirma a recusa, **não** confirma os controles visíveis numa sessão de gestor.
- Antes e depois destes ensaios reais: **0 `store_withdrawals` e 0 `payout_requests`**. Não foram inseridos produtos, contas bancárias fictícias, saldos ou transferências em produção.

## Limitações e pendências

1. **Painel do gestor no navegador:** requer sessão autorizada com admin e um pedido real; a sessão fornecida não tem esse papel. Não foi elevado nenhum utilizador para contornar esta limitação.
2. **Fluxo financiado integral na aplicação real:** exige identidade e conta bancária legítimas e saldo real disponível. O ensaio positivo foi local, não uma transferência de produção.
3. **Banco Atlântico/Pago:** documentação, credenciais, autenticação de confirmação e homologação continuam pendentes. Nenhuma transferência, confirmação bancária ou teste oficial de banco foi simulado ou declarado aprovado.
4. **Comportamento diário preexistente preservado:** rejeitar um pedido de afiliado/entregador restitui a disponibilidade, mas o pedido rejeitado continua a contar no limite diário; nos lojistas, rejeitados deixam de contar. O teste comprovou a diferença, mantida porque esta intervenção proíbe mudar cálculos/limites.
5. **Concorrência e integração externa:** os locks existentes foram preservados, mas esta ronda não executou ensaio concorrente nem teste bancário externo.
6. **Publicação:** não foi solicitada nesta retoma. As alterações da base já estão aplicadas; as alterações de ecrã são código guardado e pré-visualizado, não uma nova publicação.

## Reprodução dos testes

Usar um cluster PostgreSQL **novo e descartável**, apenas em `127.0.0.1:55442`, utilizador local `lovable`, base `postgres`, sem credenciais da plataforma. A fixture cria as dependências e os testes aplicam o ficheiro 0015. Não executar contra outra base.

```text
WITHDRAWAL_LOCAL_TEST=1 bunx vitest run src/lib/__tests__/withdrawal-destination.integration.test.ts src/lib/__tests__/withdrawal-display.test.ts src/lib/__tests__/bank-confirmation.test.ts
```

O nome do ficheiro de teste bancário interno não significa que tenha ocorrido autenticação, pagamento ou contacto com o Banco Atlântico.