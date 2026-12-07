# Live Teká — Conjunto 3: relatório consolidado

Data: 7 de dezembro de 2026. Implementação autorizada sobre a base real e a aplicação existente.

## 1. Alterações efetivamente aplicadas

- Migração transacional `0020_conjunto3_secure_beneficiaries_audit`: consulta de beneficiários, pesquisa, filtros, histórico de levantamentos, revelação integral auditada e auditoria automática de alterações bancárias.
- Migração transacional `0021_conjunto3_mask_existing_withdrawal_reads`: impede que consultas administrativas antigas devolvam snapshots integrais de outros titulares. O painel recebe projeções mascaradas; as carteiras continuam a ler os próprios pedidos.
- **Nenhuma tabela nova.** Reutilizados `stores`, `store_private`, `user_payment_accounts`, `customer_fiscal_profiles`, `couriers`, `affiliate_accounts`, `store_withdrawals`, `payout_requests`, `financial_audit_log` e `fin_audit`.
- Nenhum saldo, comissão, pedido, destino original, estado de pagamento ou movimento de Ledger foi criado ou alterado. Nenhum convite, membro ou proposta M1/M2 foi criado.

## 2. Funções, políticas e triggers

### Oito funções instaladas

| Função | Finalidade e acesso |
|---|---|
| `finance_mask(text)` | Mascaramento sem expor valores curtos completos. |
| `finance_beneficiary_sources()` | Fonte interna que reutiliza os registos existentes; execução revogada para browser e anónimos. |
| `finance_beneficiaries(jsonb)` | Lista paginada mascarada; exige `staff_can('finance.view')`. Pesquisa por nome/email, tipo, banco, validação e datas. |
| `finance_reveal_bank(uuid,text,text)` | Só identidade protegida do Gestor Geral, com sessão e permissão válida. Justificativa obrigatória de 10–500 caracteres. Auditoria e resposta ocorrem na mesma transação. |
| `finance_beneficiary_history(uuid,text,int)` | Histórico de levantamentos por beneficiário, com destino mascarado e paginação. Não inventa saldos históricos. |
| `finance_audit_search(jsonb)` | Auditoria real filtrada por beneficiário, operação, responsável, resultado/estado e datas. Projeta campos seguros, sem devolver payloads bancários. |
| `finance_bank_change_audit()` | Trigger interno que regista criação, alteração e remoção bancária em `fin_audit`, com sufixos e actor. |
| `finance_withdrawal_consultation(text)` | Consulta mascarada para os painéis de levantamentos existentes; exige `finance.view`. |

### Três políticas RLS restritivas novas

- `finance_store_private_read_scope`: acrescenta fronteira de consulta sem substituir a política anterior. As colunas bancárias integrais deixam de ter SELECT direto para `authenticated`; os dados fiscais não bancários permanecem consultáveis conforme as regras existentes.
- `finance_store_snapshot_read_scope`: leitura direta dos pedidos de loja limitada ao titular; consulta administrativa através de projeção mascarada.
- `finance_payout_snapshot_read_scope`: leitura direta de pedidos de entregadores/afiliados limitada ao próprio titular; consulta administrativa através de projeção mascarada.

As políticas e funções do M2 não foram reescritas. As operações administrativas existentes, executadas por RPC, continuam a preservar os controlos de autorização e de pagamento do Conjunto 2.

### Dois triggers novos

- `finance_store_bank_audit`: após INSERT/UPDATE/DELETE em `store_private`.
- `finance_user_bank_audit`: após INSERT/UPDATE/DELETE em `user_payment_accounts`.

Os triggers de imutabilidade da auditoria e de proteção dos destinos de levantamento foram preservados. `fin_audit` não foi substituída e o INSERT de `service_role` na auditoria foi mantido.

## 3. Aplicação funcional

- `/admin/beneficiarios`: beneficiários reais, pesquisa/filtros, paginação, ficha, identificação mascarada e histórico de levantamentos.
- `/admin/auditoria`: registos reais, filtros por beneficiário/tipo, ação, responsável, resultado/estado e datas; ligação direta a partir da ficha.
- Gestor Geral: consulta integral exige justificativa, cria auditoria real e permite ocultar os dados. Os valores integrais ficam apenas em memória local da ficha, não em cache de consultas, e são ocultados após 60 segundos ou ao abandonar a aba.
- Acesso pelo painel administrativo e pelo perfil dos membros com `finance.view`. Ter uma função `admin` genérica não concede acesso ao novo módulo.
- Painéis existentes de financeiro e aprovação de lojas passaram a receber dados bancários mascarados. Não foram acrescentados controlos de edição bancária, liquidação ou novos mecanismos financeiros.
- Funções da aplicação autenticadas, validação dos pedidos e `Cache-Control: private, no-store`.
- Títulos e descrições específicos das novas páginas, com metadados Live Teká e `noindex`.

## 4. Testes executados — resultados reais

### PostgreSQL descartável: 29/29 aprovados

Execução: `docs/finance/run-conjunto3-isolated.sh`. Cluster temporário por socket Unix, TCP desativado, ambiente limpo, sem credenciais ou ligação à produção; destruído no final. Usa o SQL M2 existente, o validador original do Conjunto 2 e exatamente o SQL aplicado nas migrações 0020/0021.

Cobertura efetiva:

1. Consulta dos beneficiários do ensaio.
2. Pesquisa por nome.
3. Pesquisa por email.
4. Filtro de tipo.
5. Filtro de banco.
6. Estado de validação sem alegar confirmação bancária.
7. Filtro de data.
8. Paginação.
9. Conta e BI mascarados, inclusive para Gestor Geral.
10. Membro com `finance.view` consulta sem receber autorização de revelação.
11. Admin genérico não herda consulta.
12. Fonte interna inacessível por RPC direta.
13. SELECT integral administrativo direto bloqueado.
14. Membro financeiro não revela dados.
15. Justificativa obrigatória.
16. Revelação autorizada e auditoria com ator/motivo, sem conta integral no registo.
17. Histórico com destino mascarado.
18. Auditoria filtrada por beneficiário, ação, responsável e resultado.
19. Alteração bancária regista sufixos e ator.
20. UPDATE/DELETE da auditoria recusados.
21. Suspensão de membro elimina acesso.
22. Admin não lê snapshot integral de outro titular.
23. Titular continua a ler o próprio snapshot.
24. Consulta administrativa de snapshots mascarada no servidor.
25. Conta sem permissão recusada.
26. Consulta anónima recusada.
27. Outro titular não lê contas pessoais.
28. TRUNCATE da auditoria bloqueado.
29. Limites, Ledger, destino original e escritor legítimo preservados.

Os dados financeiros de ensaio existiram **apenas nessa base descartável**.

### Validação e regressão: 15/15 aprovados

- 3 testes de validação da consulta financeira.
- 3 testes existentes de apresentação de levantamentos.
- 9 testes internos existentes de comparação de confirmação bancária; **não são testes do Banco Atlântico nem prova de integração bancária**.

**Total executado: 44 testes automatizados aprovados.** A primeira execução isolada encontrou erro de sintaxe; foi corrigido e o ensaio final passou antes da aplicação real. Nenhuma tentativa com erro foi enviada para a base real.

### Navegador autenticado e base real

- Gestor Geral confirmado: `antoniogarciagarcia375@gmail.com`.
- Computador 1440×1000 e telemóvel 390×844: consulta de dois beneficiários existentes, pesquisa sem resultado, limpeza, ficha e histórico; sem overflow e sem erros JavaScript.
- Consulta integral real com justificativa: confirmou a resposta, foi imediatamente ocultada e a operação apareceu na auditoria do próprio beneficiário. Nenhum valor integral foi impresso ou fotografado.
- Conta real sem `finance.view`: “Acesso reservado” em ambas as páginas.
- Financeiro, aprovação de lojas, equipa e limites carregaram com sessão real do Gestor Geral, sem erros observados; não foram efetuadas aprovações ou operações financeiras.
- Último estado automático da aplicação: `build OK`.
- Verificação básica de segurança: nenhum problema encontrado; não equivale a análise profunda do código.

### Preservação verificada na base real

| Indicador | Antes | Depois |
|---|---:|---:|
| Movimentos Ledger | 0 | 0 |
| Pedidos de lojistas | 0 | 0 |
| Pedidos de afiliados/entregadores | 0 | 0 |
| Lojas | 1 | 1 |
| Contas de pagamento | 2 | 2 |
| Membros de equipa | 0 | 0 |
| Propostas | 0 | 0 |
| Auditoria | 23 | 24 |

A diferença de auditoria é **uma consulta integral real autorizada**, não uma operação financeira. As oito funções foram confirmadas na base real.

Limites intactos: **10.000 AOA mínimo, 200.000 AOA máximo diário, Africa/Luanda, revisão 1**.

## 5. Publicação e limitações reais

Publicação final solicitada para `https://www.livemarketplece.live`, após guardar a implementação. O domínio respondeu HTTP 200 e o pacote das novas páginas foi identificado. A publicação final permanece agendada pela plataforma: a última proteção adicional já está aplicada na base real e testada na aplicação local, mas o seu pacote financeiro atualizado ainda não foi confirmado no domínio durante esta validação. Não se declara essa confirmação como concluída.

- Os beneficiários reais consultados não têm destino bancário preenchido válido: a interface mostra dados em falta, não “validado pelo banco”. A revelação real confirmou os dados existentes/BI; a revelação de IBAN/conta preenchidos foi comprovada no ensaio isolado, não com uma conta real preenchida.
- Não existem pedidos reais de levantamento para apresentar histórico populado na produção. Esse cenário foi validado na base descartável, sem criar pedidos fictícios na produção.
- “Registado” significa consistência sintática/identidade conforme o Conjunto 2; não comprova titularidade ou validação externa bancária.
- O histórico implementado nesta ficha é o de **pedidos de levantamento**. Não foi criado um extrato paralelo de saldo, Ledger ou comissões.
- Registos históricos sem actor, operação, justificação ou evento original não foram completados artificialmente. Os novos triggers não inventam alterações bancárias anteriores à instalação.
- Banco Atlântico continua dependente de documentação, credenciais e confirmação oficiais. Nenhuma transferência ou pagamento foi simulado ou ativado.
- O Conjunto 4 não foi alterado; esta entrega não declara uma nova validação integral de todas as suas funcionalidades.
- A validação autenticada ocorreu em localhost sobre a base real; não se declara um ensaio autenticado equivalente no domínio publicado.
