# Separação da gestão financeira — resultado dos Blocos A e B

## Autorização e aplicação

António Garcia autorizou expressamente «Aplicar os Blocos A e B» na pergunta «SQL financeiro», enviada em 24/12/2026 às 07:11 UTC. A aplicação foi confirmada pela ferramenta como `0032_finance_management_permission_separation.sql`, na instância Lovable Cloud partilhada pela pré-visualização e aplicação publicada. Não foi feita publicação.

O SQL é o proposto em 23/12, sem as instruções BEGIN/COMMIT internas: a ferramenta gere uma só transação. As 16 funções passaram de `has_role(admin)` para `staff_can` e as políticas previstas foram alteradas. Nenhuma linha de negócio foi inserida, atualizada ou apagada pela migração.

## Verificações da base real

- As 16 funções já usam a autorização nova; nenhuma conserva `has_role` no corpo.
- As políticas das 12 tabelas do Bloco A deixam de conceder acesso geral pelo papel admin. Políticas de titulares foram preservadas.
- As três políticas de alteração do Bloco B exigem aprovação ou rejeição expressa.
- Contagens antes/depois: Ledger 0; levantamentos 0; pedidos de pagamento 0; payouts 0; pedidos 0; faturas 0; auditoria financeira 33; taxas de adesão 0; subscrições 3; taxas de live 0; pagamentos de subscrição 0; configuração de limites 1; membros 0; administradores 1.
- Limites atuais: mínimo 10.000 AOA / máximo diário 200.000 AOA. Sem alteração de cálculos.
- Não foi feito um hash prévio de cada linha: a comparação feita é de contagens e da ausência de instruções de alteração de dados no SQL, não uma comparação byte a byte de todos os registos.
- Tentativas de executar RPCs através da ferramenta de consulta foram recusadas por permissões do ambiente de inspeção. Não são testes de um utilizador autenticado e não contam como PASS.

## Interface

A abertura de Financeiro e Subscrições de parceiros passou a consultar `finance.view` em vez de exigir o papel admin, recusando também erros na consulta de permissão. Não foram alterados cálculos, formulários de pagamentos nem operações financeiras. As consultas e decisões continuam protegidas por RPCs na base.

## Testes executados

- **53/53 testes PostgreSQL isolados**: `docs/finance/run-finance-permissions-isolated.sh` e `src/lib/__tests__/finance-permission-separation.integration.test.ts`.
- Cluster descartável, socket Unix, TCP desativado e ambiente limpo; nenhuma ligação à base real.
- O ensaio aplica a migração completa sobre cópias das formas de tabelas e definições de funções. As funções anteriores são reconstruídas revertendo só a expressão aprovada. Dados e emails fictícios existem apenas no cluster de ensaio. A identidade de email do Gestor Geral foi substituída por email local para o ensaio; a função da base real não foi alterada.
- Cobertura: seis permissões do Gestor Geral; recusa de admin genérico em 15 RPCs e ausência de documentos na 16.ª; RLS em Ledger, payouts, levantamentos, pedidos de pagamento e faturas; titular mantém leitura; consulta não dá permissão de decisão; permissões individuais; suspensão, revogação e retirada de consulta; confirmação bancária obrigatória; autoaprovação recusada; aprovar e rejeitar subscrição são decisões distintas.
- O helper de auditoria no ensaio é um stub. Os testes não comprovam o comportamento real da auditoria, a emissão de notificações ou decisões financeiras bem-sucedidas.
- As primeiras execuções falharam na preparação do ensaio (separadores de funções, coluna da fixture e email local); após correção, a execução final passou integralmente.
- Navegador, sessão real sem permissão, 1280×1800: Perfil sem «Consulta de beneficiários» e abertura direta de Financeiro redirecionada para Perfil. Não foram usadas contas fictícias na base real.
- Compilação final: `build OK` após alteração dos dois acessos.

## Limitações confirmadas e pendências

1. **Bloco B ainda tem guardas antigas**: `guard_status_admin_only` (subscrições e taxas de live) exige admin; `enforce_subscription_integrity` conserva estado/campos quando o autor não é admin. Um colaborador com a permissão financeira mas sem papel admin pode passar pelo RPC e continuar impedido de efetuar a decisão. Estas regras não estavam no SQL aprovado e não foram alteradas. Qualquer correção adicional requer SQL completo e nova autorização.
2. As leituras diretas de taxas de adesão, subscrições e taxas de live continuam com admin, conforme a exclusão explícita do Bloco B. Dados privados de lojas e as leituras administrativas de pedidos também não foram abrangidos. Portanto não se deve declarar isolamento financeiro total em toda a aplicação.
3. Navegador com Gestor Geral e colaborador financeiro autorizado: pendente de sessões apropriadas; não existem membros atribuídos. Mantém-se a segunda pessoa na revisão de novas funções/permissões.
4. Métricas continuam exclusivas do Gestor Geral no RPC, embora a entrada de navegação use finance.view. Esse desalinhamento não foi corrigido por este SQL.
5. Revisão independente apontou fragilidade de portabilidade na substituição textual das funções. Não foi alterada a migração já aplicada: a instância é única para pré-visualização/publicação e as 16 substituições foram confirmadas. Aplicar a outro ambiente com definições divergentes pode falhar deliberadamente, sem executar parcialmente as alterações. Não foi validada portabilidade para outra base.

## Integridade

Nenhum saldo, movimento, pagamento, levantamento ou dado fictício foi escrito na base real. A migração altera autorização, não confirma pagamentos. Nenhuma publicação foi feita.
