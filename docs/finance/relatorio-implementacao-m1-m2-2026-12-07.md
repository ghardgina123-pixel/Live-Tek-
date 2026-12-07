# Live Teká — implementação real M1/M2 — 07/12/2026

## Estado executado

- **M2 aplicado na base real:** `0017_m2_team_roles_invitations.sql`.
- **M1 aplicado na base real:** `0018_m1_reviewed_withdrawal_limits.sql`.
- **Separação de leitura aplicada:** `0019_m2_separate_team_and_limit_proposal_reads.sql`.
- Não houve reconstrução da autenticação, de `user_roles`, da auditoria, de carteiras, levantamentos, comissões ou Ledger.

## Estruturas instaladas

- Tabelas: `staff_roles`, `staff_members`, `staff_invitations`, `staff_change_requests`.
- Dois modelos sem pessoas atribuídas: revisor inicial de equipa (`team.read`, `team.approve`) e aprovador exclusivo de limites (`limits.review`).
- Autorização e identidade: `staff_can`, `staff_authorize`, `staff_inviter_valid`, `staff_invite_authorize`, `staff_permissions_valid`.
- Equipa: `admin_request_staff_change`, `admin_review_staff_change`, `admin_invite_staff`, `admin_revoke_staff_invitation`, `accept_staff_invite`, `admin_set_staff_status`.
- Transporte privado: `staff_invitation_recipient`, `staff_invitation_delivery`; tokens não são devolvidos ao browser nem incluídos na auditoria.
- Integridade: `staff_request_immutable_guard`, triggers de imutabilidade da decisão e bloqueio de TRUNCATE nas tabelas M2 e na auditoria existente.
- M1: `withdrawal_limit_aoa_required`, `admin_save_withdrawal_limit`, `admin_review_withdrawal_limit`; `min_withdrawal_aoa`, `max_daily_withdrawal_aoa` e `withdrawal_day_start` continuam a ser as funções usadas pelos validadores existentes.
- RLS: membros veem o próprio registo; equipa autorizada vê equipa; autor vê as suas propostas; revisor de equipa não vê propostas de limites; aprovador de limites vê apenas essas propostas; hashes não estão no GRANT de leitura dos autenticados.

## Funcionalidades ligadas ao painel

- Criar e editar funções por proposta, com categoria, versão e permissões limitadas.
- Convidar por email exclusivamente com a identidade protegida do Gestor Geral.
- Consultar membros, alterar função/permissões por proposta, suspender, reativar e revogar.
- Consultar convites e estados de fila/aceitação; revogar convites pendentes.
- Consultar propostas e aprovar/rejeitar por pessoa diferente do autor.
- Propor limites sem os alterar imediatamente; revisão independente com controlo de versão.
- Consultar auditoria de equipa e limites.
- `/convite` implementada: token no fragmento, autenticação/regresso, email confirmado, aceitação voluntária e invalidação após uso. Login e cadastro preservam o regresso sem colocar o token na query string.

## Estado financeiro e auditoria real

- Consulta final real: mínimo **10.000 AOA**, máximo diário **200.000 AOA**, `Africa/Luanda`, revisão **1**.
- A submissão no painel com os mesmos valores devolveu `unchanged`; não criou proposta nem alterou dados.
- Estado final real: **0 membros, 0 convites e 0 propostas**. Não foram criados aprovadores, contas ou dados financeiros fictícios.
- `fin_audit` não foi substituído. INSERT de `service_role` em `financial_audit_log` permanece autorizado; 23 registos históricos foram preservados na consulta final.
- A continuidade de escrita foi exercitada nos testes locais; não se criou um evento financeiro artificial na base real apenas para testar.

## Resultados individuais — ensaio M2 descartável

Base PostgreSQL local com TCP desativado e socket Unix; ambiente limpo; sem ligação à base real, M1 ou fornecedor de email. Resultado: **74 PASS, 0 falhas**.

| Teste | Resultado real |
|---|---|
| 01 installation creates templates only, no accounts or members | PASS |
| 02 explicit bootstrap nomination and voluntary verified acceptance | PASS |
| 03 bootstrap rejects missing or unconfirmed nominees | PASS |
| 04 bootstrap cannot nominate oneself or another administrator | PASS |
| 05 bootstrap cannot accept as another identity | PASS |
| 06 bootstrap closes permanently even after member revocation | PASS |
| 07 initial reviewer has no financial or limit permissions | PASS |
| 08 generic administrators inherit no staff or financial permissions | PASS |
| 09 pinned manager loses authority when email or verification changes | PASS |
| 10 self approval is refused by the review RPC | PASS |
| 11 independent reviewer approves a role and audit records both actors | PASS |
| 12 approved decisions cannot be reviewed or rewritten again | PASS |
| 13 rejected decisions are terminal and do not create roles | PASS |
| 14 pending payloads cannot be rewritten or deleted | PASS |
| 15 accountant payment execution and invalid categories are rejected | PASS |
| 16 limit reviewer has only limits.review and cannot invite or review team | PASS |
| 17 tokens are hashed, absent from RPC metadata and financial audit | PASS |
| 18 tokens reject wrong recipient and single-use replay | PASS |
| 19 unconfirmed email cannot accept a valid invitation | PASS |
| 20 matching email on a different UUID does not bypass nomination | PASS |
| 21 accountless invitation creates no account and binds only on verified acceptance | PASS |
| 22 expiry refuses even a retained queue token | PASS |
| 23 revocation invalidates token retained in local DLQ | PASS |
| 24 reissue invalidates old token and increments invitation version | PASS |
| 25 suppressed and unsubscribed recipients cause no queue or token writes | PASS |
| 26 local queue and DLQ payloads are inaccessible to all application roles | PASS |
| 27 token columns cannot be selected even by the manager | PASS |
| 28 RLS hides every team table from outsider and generic admin | PASS |
| 29 member sees own member and role but not team invitations | PASS |
| 30 manager and initial team reviewer can consult team metadata | PASS |
| 31 direct writes and TRUNCATE are forbidden to all app roles | PASS |
| 32 private recipient/delivery/authorization RPCs cannot be called by app roles | PASS |
| 33 public RPC grants exclude anonymous and service callers | PASS |
| 34 suspended and revoked membership immediately blocks all staff authority | PASS |
| 35 stale member versions and self status changes fail | PASS |
| 36 concurrent token acceptances produce one member and one success | PASS |
| 37 concurrent nominations cannot create two pending bootstrap reviewers | PASS |
| 38 concurrent reviews yield one terminal decision and one role creation | PASS |
| 39 role change invalidates previously issued invitation | PASS |
| 40 concurrent role review and invitation never activate stale permissions | PASS |
| 41 existing audit writer and service INSERT ACL remain unchanged | PASS |
| 43 member permissions require independent review and stay inside role ceiling | PASS |
| 44 administrators cannot be promoted through member permission review | PASS |
| 45 loss of requester authority blocks an already pending decision | PASS |
| 46 queue failure rolls back invitation, unsubscribe token and audit writes | PASS |
| 47 concurrent permission changes apply only one matching member version | PASS |
| 48 team reviewer cannot read limit proposals; only author and limit reviewer can | PASS |
| 42 no M1, financial changes, subscriptions or administrator promotion | PASS |
| keeps only the correct manager email, excluding the erroneous 370 | PASS |
| pins the invitation issuer to the protected UUID and verified auth identity | PASS |
| requires active staff instead of falling back to generic admin access | PASS |
| requires permission subsets of the assigned role | PASS |
| keeps the limit reviewer restricted to limits.review and no admin inheritance | PASS |
| has no misspelled limit reviewer category | PASS |
| does not create personal accounts or admin roles | PASS |
| creates an explicit bootstrap role with team-only review permissions | PASS |
| bootstrap nomination requires a different non-admin verified person | PASS |
| permanently closes bootstrap after accepted invitation even if membership is revoked | PASS |
| protects bootstrap templates from reviewed role edits or direct reassignment | PASS |
| rejects self-review through both the RPC and the request trigger | PASS |
| rejects self-elevation and stale permission requests | PASS |
| generates 256-bit tokens and stores only their SHA-256 digest in invitation rows | PASS |
| never returns token or queue payload from the browser-accessible invitation RPC | PASS |
| uses the existing transactional queue and fails if enqueue is not confirmed | PASS |
| does not grant browser or service callers internal recipient and delivery helpers | PASS |
| acceptance requires verified identity, matching email/hash and a pending unexpired invitation | PASS |
| pins existing-account invitations to the nominated UUID, not only the email | PASS |
| refuses suppressed or unsubscribed recipients before generating the invitation token | PASS |
| rejects invitation acceptance after role changes or issuer revocation | PASS |
| does not give the accountant execution or processing authority | PASS |
| preserves existing audit ACL, RLS and audit-writing functions | PASS |
| adds only a truncate guard without weakening the audit immutability trigger | PASS |
| does not alter balances, commissions, limits or existing settlement RPCs | PASS |
| each new public table grants access before enabling RLS | PASS |

## Resultados individuais — ensaio M1/M2 descartável

Base PostgreSQL local descartável, ambiente limpo e credenciais da aplicação ausentes. Inclui a contenção de subscrições somente no ensaio; essa contenção não foi aplicada na base real nesta fase. Resultado: **20 PASS, 0 falhas**.

| Teste | Resultado real |
|---|---|
| M1 does not replace withdrawal, balance, Ledger or settlement functions | PASS |
| M1 preserves service-role INSERT on the existing financial audit | PASS |
| M1 preserves transaction-stable now() for the Luanda daily boundary | PASS |
| M1 and M2 leave transaction control to the migration tool | PASS |
| preserves Angola 10,000/200,000 AOA and Africa/Luanda after installation | PASS |
| only the designated Gestor 1 can issue invitations | PASS |
| a member cannot approve their own role request | PASS |
| rejects permissions forbidden to an accountant | PASS |
| a proposal does not change limits before independent approval | PASS |
| the proposer cannot approve their own limit request through the RPC | PASS |
| the independent reviewer approves and only then applies the exact values | PASS |
| a rejected proposal leaves the active values unchanged | PASS |
| an approved proposal is terminal and cannot be reviewed again | PASS |
| a stale proposal cannot overwrite a newer approved revision | PASS |
| the reviewer cannot read general configuration, financial audit or other permissions | PASS |
| two simultaneous reviews cannot apply two proposals for the same revision | PASS |
| suspension immediately overrides limit-review authorization | PASS |
| an invitation token cannot be accepted by another person or used twice | PASS |
| an expired invitation cannot be accepted | PASS |
| subscription calls fail before creating a local reference, request or notification | PASS |

## Verificação da aplicação

- Verificação de tipos: sem erros.
- Compilação da pré-visualização: `build OK`.
- Gestor Geral autenticado: painel de equipa e limites carregou dados reais; modelos, formulários e valores corretos visíveis; nova função abriu e cancelou sem gravar.
- Desktop 1280 px e mobile 390 px: sem overflow horizontal.
- Conta sem permissões M2: ambas as áreas apresentaram “Acesso reservado”; nenhum dado foi devolvido.
- `/convite` sem token: estado inválido; token inválido autenticado: recusa real sem alteração; destinatário anónimo: regresso a `/login?next=%2Fconvite`.
- Erros de execução no navegador nestes percursos finais: nenhum.

## Não executado / pendente

- Nenhum convite real foi enviado ou aceite: o Gestor Geral ainda não indicou as pessoas independentes. A fila e o domínio de email estão ativos, mas “na fila” não significa entrega.
- Publicação solicitada e página pública `/convite` confirmada em `https://www.livemarketplece.live/convite`; os testes autenticados do painel foram feitos na pré-visualização ligada à base real, não na página publicada.
- Verificação básica de segurança após a publicação: nenhum problema encontrado; este resultado não equivale a uma análise profunda de código.
- Nenhum teste Banco Atlântico, pagamento, levantamento ou confirmação bancária foi executado. Integração depende de documentação e credenciais oficiais.
- A contenção de referências locais de subscrições foi testada apenas localmente; não foi aplicada nesta fase.
