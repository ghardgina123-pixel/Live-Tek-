# Live Teká — M2 corrigido e consolidado

**Estado: proposta para nova revisão, NÃO APLICADA.**

Retoma do pedido de 04/12/2026, preparado em 05/12 e verificado em 06/12/2026 (UTC). O SQL integral permanece em `docs/finance/m2-seguranca-final-2026-12-01.sql`; a data do nome original foi preservada para manter a referência, mas o cabeçalho identifica a revisão consolidada de 06/12.

## 1. O que foi efetivamente feito

- Corrigido apenas o SQL proposto de M2 e os seus testes/documentação.
- Não executado SQL, nem mesmo em PostgreSQL local nesta etapa; não aberta ligação à base real.
- Não chamada ferramenta de migração, nem alteradas contas, limites, saldos, pedidos, comissões ou Ledger.
- Não aplicado M1, não enviados emails, não criada página de aceitação ou ativados controlos na aplicação.
- Não criado aprovador, membro ou conta. O único email configurado continua a ser `antoniogarciagarcia375@gmail.com`, associado à identidade protegida já prevista na proposta.

## 2. Bootstrap sem dependência circular

O SQL contém **dois modelos explícitos de função**, não contas nem membros:

| Modelo | Categoria | Permissões exatas |
|---|---|---|
| Revisor inicial de equipa | `gestor` | `team.read`, `team.approve` |
| Aprovador exclusivo de limites | `aprovador_limites` | `limits.review` |

A criação desses modelos faz parte do SQL entregue para aprovação; não atribui automaticamente nenhuma permissão a uma pessoa.

Processo proposto:

1. Após aprovação/aplicação e integração do percurso de aceitação, o Gestor Geral nomeia explicitamente uma pessoa diferente para o primeiro modelo.
2. A pessoa precisa de uma conta existente e email confirmado, não pode ser o Gestor Geral nem possuir o papel genérico `admin`.
3. O convite guarda o UUID da conta nomeada, além do email, versão da função e permissões. Só essa conta verificada pode aceitar.
4. A aceitação voluntária cria o membro ativo com acesso **apenas à revisão da equipa**, sem acesso financeiro.
5. A evidência de primeira aceitação fecha permanentemente o bootstrap. Suspensão ou revogação não reabre a exceção. Só pode existir uma nomeação inicial pendente; trocar o nomeado requer revogar a anterior.
6. Outras funções e mudanças de permissões seguem a fila existente de propostas M2 e revisão por pessoa distinta. O Gestor Geral não aprova a própria proposta.
7. A identidade do aprovador de limites continua por indicar. Esse aprovador é separado do primeiro revisor de equipa; não são papéis intercambiáveis.

Os modelos iniciais são protegidos contra edição por RPC; atribuição do modelo inicial de equipa não pode contornar o convite através de `member.permissions`. Aceitações são terminais: a proposta recusa reemitir um convite já aceite para o mesmo email, preservando a evidência. Reintegração desse caso exige revisão posterior explícita, não um bypass oculto.

## 3. Tokens e envio

- `admin_invite_staff` continua reservado à identidade protegida do Gestor Geral.
- Gera 32 bytes aleatórios, guarda apenas SHA-256 na tabela de convites.
- O token não aparece no retorno da RPC nem nas serializações da auditoria; a resposta contém identificador, versão, validade e estado de fila, ou `ok:false / email_suppressed`.
- O envio é enfileirado **internamente pelo servidor da base** através do `enqueue_email(text,jsonb)` existente, na mesma transação do convite. Não existe RPC de leitura do token para o browser.
- `staff_invitation_recipient` e `staff_invitation_delivery` são helpers privados: execução revogada a `PUBLIC`, `anon`, `authenticated` e `service_role`; apenas o proprietário das RPCs os usa.
- Reutilizados os bloqueios existentes de `suppressed_emails` e de cancelamento (`email_unsubscribe_tokens.used_at`), antes da geração do convite. O payload inclui o token de cancelamento existente/reutilizado conforme o contrato atual.
- Falha ou resultado nulo do enfileiramento lança erro e desfaz a transação do convite. `queued` significa apenas enfileirado, nunca entregue.
- Aceitação exige sessão, email verificado, UUID nomeado quando havia conta, token correspondente, convite pendente/não expirado, função ainda compatível e emissor ainda autorizado. O token é invalidado após aceitação/revogação.
- Para destinatário sem conta, não é criada conta nem membro: só uma futura conta com email confirmado pode aceitar; o bootstrap inicial exige conta já verificada.

**Limitação real:** não foi implementado nem validado um wrapper de envio na aplicação. A proposta substitui a exposição do token por enfileiramento interno SQL, mas esse percurso só foi inspecionado, não executado. Não se declara envio seguro de ponta a ponta ou entrega confirmada.

O payload privado da fila contém o link e pode permanecer na fila de falhas (DLQ) existente; não está limitado a “até ao envio”. Não foram alteradas retenção nem processamento da fila. Revogação/expiração inutiliza o token na aceitação, mas não apaga o payload da DLQ. O processador atual usa TTL transacional de 60 minutos; isso é diferente da validade de sete dias do convite.

A página `/convite` ainda não existe. Os links propostos não constituem um fluxo utilizável até essa página e a ligação autenticada serem implementadas e testadas após autorização. Nenhum email foi enviado nesta etapa.

## 4. Autorização e menor privilégio

`staff_can` deixou de devolver permissões pelo simples facto de existir `user_roles.admin`.

- Membros dependem de registo ativo, categoria válida, permissões explícitas e subconjunto da função; suspensão/revogação prevalecem.
- Contas não verificadas não recebem autorização M2.
- Só a identidade protegida do Gestor Geral recebe a lista explícita: `team.read`, `team.manage`, `team.approve`, `limits.read`, `limits.manage`, `finance.view`, `finance.prepare`, `finance.approve`, `finance.process`, `finance.reject`, `finance.invoice.register`.
- `limits.manage` é reservado ao Gestor Geral; `limits.review` não é herdado e exige o aprovador exclusivo não-admin.
- `finance.execute` não é concedido por esta proposta. Contabilistas não recebem execução nem processamento.
- Pedidos de equipa revalidam autoridade do proponente, versões, teto da função e delegação; não permitem mudar a própria função/permissões nem promover um admin.
- Decisões terminais são imutáveis. A RPC e o trigger recusam autoaprovação.

**Alcance:** esta correção é de M2. Não reescreve as RPCs financeiras antigas, cuja autorização existente permanece. A presença de uma permissão no catálogo M2 não ativa automaticamente uma operação financeira nem substitui a validação bancária. Não afirmar que todos os módulos antigos passaram a usar RBAC M2.

## 5. RPCs, RLS e privilégios

| Grupo | Acesso proposto |
|---|---|
| `staff_can` | Autenticados; resposta booleana, sem admin genérico |
| `admin_request_staff_change` | Autenticados, com `team.manage` e restrições de delegação/identidade |
| `admin_review_staff_change` | Autenticados, com `team.approve`, nunca autor da proposta |
| `admin_invite_staff`, `admin_revoke_staff_invitation` | Autenticados, exclusivamente Gestor Geral fixado |
| `accept_staff_invite` | Autenticados, identidade verificada e convite válido |
| `admin_set_staff_status` | Autenticados, `team.manage`, sem alteração própria/admin |
| Helpers de autorização, validação, destinatário e fila | Sem execução direta por papéis da aplicação |

As quatro tabelas propostas têm GRANT imediatamente após CREATE, depois RLS. Não existe INSERT/UPDATE/DELETE/TRUNCATE direto por papéis da aplicação nas tabelas M2. Hashes ficam fora dos GRANT SELECT por coluna dos autenticados.

Políticas de leitura:
- Funções: `team.read` ou função associada ao próprio membro.
- Membros: próprio membro ou `team.read`.
- Convites: `team.read`; sem hash acessível ao autenticado.
- Propostas: autor, `team.read`, ou proposta de limites para `limits.review`.

Triggers preservam imutabilidade da decisão e bloqueiam TRUNCATE das tabelas M2. Functions usam `search_path` restrito; funções privilegiadas têm proprietário `postgres` não herdável pelos papéis da aplicação segundo o preflight. O preflight recusa estruturas equivalentes existentes e dependências ausentes: não tenta instalar uma segunda fundação.

## 6. Auditoria preservada

Inventário **por leitura dos ficheiros do projeto**, não consulta do catálogo real nesta etapa:

| Escritor | Origem inspeccionada |
|---|---|
| `fin_audit` | `drizzle/migrations/0000_store_ledger.sql`; INSERT central |
| `ledger_from_payout` | mesma migração; eventos de crédito/libertação |
| `request_store_withdrawal` | 0000, 0005, 0007 e definição revista 0015 |
| `request_payout` | 0007 e definição revista 0015 |
| `admin_settle_payout` | 0007 e definição revista 0015 |
| `admin_withdrawal_action` | 0000 e definição revista 0015 |

Não foi encontrado escritor direto da aplicação fora dessas chamadas nos ficheiros pesquisados; não se declara esse inventário como confirmação de todos os processos externos ou do catálogo instalado.

M2 não revoga privilégios globais de INSERT nem muda ACL/RLS de `financial_audit_log`, não substitui `fin_audit` e não remove o trigger existente de UPDATE/DELETE. Acrescenta somente proteção de TRUNCATE. Pedidos/revisões/convites/aceitação/estados continuam a chamar a auditoria existente, sem token/hash no conteúdo registado.

**Bloqueio identificado na proposta M1:** o ficheiro M1 ainda altera a política de leitura da auditoria e revoga INSERT de `service_role`. Isso pode interromper escritores diretos e contradiz a preservação agora explícita em M2. M1 não foi alterado nesta correção exclusiva de M2. Não aplicar M1 junto de M2 sem rever essa incompatibilidade e validar os escritores reais.

## 7. Resultados reais desta etapa

| Verificação | Resultado real | O que NÃO comprova |
|---|---|---|
| 26 regressões de conteúdo M2 | 26 aprovadas | Execução de RPC, RLS, triggers ou bootstrap |
| 3 verificações de conteúdo existentes M1/M2 | 3 aprovadas | Migração M1 ou compatibilidade total |
| 16 testes PostgreSQL de integração existentes | **Não executados — ignorados** | Não contam como aprovados |
| Analisador PostgreSQL `pglast` | 68 instruções SQL e 15 definições PL/pgSQL analisadas | Resolução real de dependências, privilégios ou concorrência |
| Revisão independente por inspeção | UUID nomeado e supressão corrigidos; conflito M1 e integração pendentes | Ensaio de produção ou email real |

**Total: 29 verificações de conteúdo aprovadas; zero testes de execução SQL nesta etapa.**

Comandos de reprodução sem base de dados:

```text
bunx vitest run src/lib/__tests__/m2-proposal-review.test.ts src/lib/__tests__/m1-m2-security.integration.test.ts --maxWorkers=2
python3 docs/finance/check-m2-syntax.py
```

O segundo comando requer `pglast`. Não definir `M1_M2_LOCAL_TEST=1` sem nova autorização: isso ativaria os ensaios PostgreSQL preparados. As fixtures foram adaptadas ao novo transporte local, mas **não executadas nem validadas**. Os 19 testes SQL locais de uma versão anterior não são prova desta versão.

## 8. Pendências e decisão

1. Nova revisão e autorização expressa do SQL M2 integral.
2. Autorização separada para ensaio descartável: bootstrap, RPCs, RLS/GRANT, identidade transferida de email, tokens, supressão, concorrência, terminalidade e continuidade da auditoria.
3. Indicação explícita de pessoa independente para revisão inicial de equipa; indicação do aprovador de limites permanece pendente, sem criação automática.
4. Implementação/validação de `/convite`, ligação de gestão e envio real, com confirmação do estado da fila e comportamento de falhas — sem declarar “entregue” por estar enfileirado.
5. Correção/revisão do conflito de auditoria M1 antes de eventual aplicação conjunta.
6. Banco Atlântico e confirmação bancária real continuam fora desta etapa, não testados nem ativados.

**Não considerar M2 operacional ou migração concluída.** Foi entregue a proposta corrigida para revisão, sem executar SQL ou alterar dados.
