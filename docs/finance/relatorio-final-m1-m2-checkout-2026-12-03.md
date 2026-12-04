# LIVE TEKÁ — Relatório final de segurança M1/M2 e Checkout

**Data:** 03/12/2026  
**Natureza:** preparação técnica e validação isolada; nenhuma migração foi aplicada.

## Declaração de alcance e evidência

- Nenhum SQL foi executado na base Live Teká e nenhum dado de produção/pré-visualização foi alterado.
- Nenhum código funcional da aplicação foi alterado. Foram preparados documentos SQL, contenção de reversão e testes locais.
- Consultas apenas de leitura confirmaram uma configuração ativa `AOA`: mínimo `10.000`, máximo diário `200.000`, fuso `Africa/Luanda`.
- A consulta de leitura confirmou que as estruturas M2 (`staff_members`, `staff_roles`, `staff_invitations`, `staff_change_requests` e `staff_can`) não estão instaladas na base real.
- A identidade fixada para Gestor 1 existe, tem email confirmado e papel admin: `ec01cf61-f7cb-438e-a864-2e7020198658` / `antoniogarciagarcia375@gmail.com`.
- Não houve criação de contas, convites, aprovadores, pedidos, pagamentos, levantamentos ou movimentos financeiros reais.

## 1. Aprovação independente — M1

| Requisito | Estado | Evidência/preparação |
|---|---|---|
| Gestor Geral propõe alterações | **CORRIGIDO E PREPARADO** | `admin_save_withdrawal_limit` exige `limits.manage`, que o M2 concede apenas à identidade protegida de Gestor 1. Apesar do nome histórico, cria uma proposta pendente e não grava limites. |
| Autor não aprova a própria proposta | **VALIDADO TECNICAMENTE** | RPC e trigger recusam autoaprovação; o teste direto pelo Gestor 1 foi recusado. |
| Outro indivíduo previamente autorizado decide | **CONFIGURAÇÃO MANUAL POSTERIOR** | Decisão de 04/12: nenhum aprovador será criado ou atribuído automaticamente; o utilizador adicionará essa pessoa manualmente. Até lá, as alterações de limites permanecem bloqueadas. António Garcia continua apenas como Gestor Geral proponente e nunca pode aprovar as próprias propostas. |
| Aprovador limitado a aprovar/rejeitar limites | **CORRIGIDO E PREPARADO / VALIDADO TECNICAMENTE** | Categoria `aprovador_limites`, apenas `limits.review`, conta verificada, membro ativo e não admin. Sem `finance.view`, `team.manage`, leitura direta da configuração, auditoria financeira geral ou RPCs gerais de mínimo/máximo. Lê propostas `limits.change`. |
| Nada entra em vigor antes da aprovação | **VALIDADO TECNICAMENTE** | O teste confirmou valores inalterados enquanto a proposta estava pendente e também após rejeição. |
| Antes/depois, autor, aprovador, data, motivo e estado | **CORRIGIDO E PREPARADO** | A fila existente do M2 guarda payload anterior/solicitado, `requested_by`, `requested_at`, `reviewed_by`, `reviewed_at`, `reason`, `review_reason` e `status`. A auditoria regista a transição. |
| Propostas aprovadas/rejeitadas imutáveis | **VALIDADO TECNICAMENTE** | Uma nova revisão de proposta terminal foi recusada; escritas diretas não são concedidas às roles da aplicação. |
| Histórico imutável | **CORRIGIDO E PREPARADO** | Reutiliza `financial_audit_log`; mantém bloqueios de escrita e acrescenta contenção contra truncamento. Não cria um segundo Ledger nem um histórico financeiro paralelo. |

## 2. Estado final do M1 — limites financeiros

**Estado global: CORRIGIDO E PREPARADO + VALIDADO TECNICAMENTE em fixture local; PENDENTE DE APROVAÇÃO DO SQL E CONFIGURAÇÃO MANUAL DO APROVADOR para ativação real.**

O SQL final:

- acrescenta apenas contexto `country_code`, `market_code` e `revision` à tabela existente `withdrawal_limits`;
- faz backfill exclusivamente de `AO` / `AO-main` / versão na linha AOA, sem mudar valores ou fuso;
- aceita apenas `AO` / `AO-main` / `AOA` nesta versão, impedindo operação acidental de moedas não suportadas;
- torna `withdrawal_limits.min_amount` a autoridade do mínimo, sem fallback para `financial_settings`;
- mantém `withdrawal_day_start` com `now()` e `Africa/Luanda`, preservando a fronteira diária estável dentro da transação;
- usa revisão otimista e lock de configuração; uma proposta desatualizada não pode substituir uma revisão mais recente;
- aplica novos valores somente na aprovação independente;
- não substitui `request_store_withdrawal`, `request_payout`, `store_withdrawn_today`, `payout_withdrawn_today`, `user_withdrawn_today`, liquidações, comissões, saldos ou Ledger;
- não combina lojista, afiliado e entregador numa quota diária conjunta; a contabilização atual por categoria fica fora do SQL;
- mantém o painel existente em modo **Só consulta**. A ligação dos controlos de proposta/revisão à interface é trabalho posterior à aprovação, não uma funcionalidade já ativa.

### Revisão independente do SQL

A primeira revisão identificou duas falhas na preparação: leitura das RPCs gerais pelo aprovador e uso de `clock_timestamp()` na fronteira diária. A revisão complementar verificou ainda que a suspensão não podia reabrir essas RPCs. A versão final bloqueia o aprovador exclusivo, inclusive suspenso/revogado, nas RPCs gerais de mínimo/máximo e restaura `now()`.

## 3. Estado final do M2 — equipa e convites

**Estado global: CORRIGIDO E PREPARADO + VALIDADO TECNICAMENTE em fixture local; NÃO IMPLEMENTADO na base e interfaces reais.**

Preparado no SQL:

- somente a identidade protegida de Gestor 1 pode criar/reemitir convites, obter o destinatário para envio, marcar entrega e revogar convites;
- a verificação usa UUID + email confirmado + admin na conta protegida, não email do browser nem `team.manage`;
- tokens aleatórios de 32 bytes, representados por 64 caracteres hexadecimais, com apenas SHA-256 persistido;
- validade de sete dias, expiração verificada no servidor, consumo único e hash removido após aceitação/revogação;
- convite ligado ao email; aceitação exige sessão do destinatário com email confirmado e coincide com o convite;
- pessoas sem conta podem ser convidadas sem criar UUID fictício ou acesso antecipado; a aceitação ocorre após registo/autenticação verificada;
- suspensão/revogação prevalece em `staff_can` e em todas as autorizações que o utilizam;
- `team.approve` está incluído na lista reconhecida por `staff_can` e restrito à categoria `gestor`;
- alterações de funções/permissões exigem proposta e revisão por outro indivíduo;
- contabilista não pode executar/processar pagamentos;
- permissões são limitadas por lista fechada, categoria e teto da função; a criação do aprovador de limites exige Gestor 1;
- convites, aceitações, alterações, aprovações, rejeições e estados usam a auditoria existente.

Pendente e não apresentado como concluído:

- a rota `/convite` não existe atualmente no código;
- o botão de convite continua desativado e a área de equipa permanece em consulta;
- o envio real de email e o wrapper autenticado ainda não foram ligados;
- a RPC `admin_invite_staff` devolve o token ao chamador autorizado e pode ser chamada diretamente por Gestor 1. O futuro wrapper servidor não deve devolver esse token ao browser nem registá-lo; não se afirma que já existe entrega exclusivamente no servidor;
- o bootstrap de funções/equipa exige indivíduos autorizados distintos; nenhuma função ou membro foi semeado automaticamente;
- a infraestrutura de email pode enfileirar, mas enfileiramento não prova entrega na caixa do destinatário.

## 4. Checkout e planos de serviços

### Checkout de produtos

**Estado: VALIDADO TECNICAMENTE no código atual; PENDENTE DE INTEGRAÇÃO EXTERNA para cobranças reais.**

- O código atual exige um dos seis métodos digitais e falha antes de criar pedido, intenção, reserva de stock ou notificação quando não existe fornecedor oficial.
- Os 15 testes existentes do Checkout passaram em 03/12/2026.
- Nenhum pagamento foi ativado ou testado com fornecedor externo.
- `checkout-digital-only-review.sql` continua uma proposta separada, não aplicada, para reforçar a restrição de métodos diretamente na base.

### Subscrições de serviços

**Estado da vulnerabilidade atual: CONFIRMADO, ainda presente na base real.**  
**Estado da contenção: CORRIGIDO E PREPARADO + VALIDADO TECNICAMENTE; PENDENTE DE IDENTIDADE/AUTORIZAÇÃO para aplicação.**  
**Estado da cobrança oficial: PENDENTE DE INTEGRAÇÃO EXTERNA.**

Foi confirmado que `create_subscription_intent` ainda gera uma referência local e insere uma subscrição pendente antes da verificação/comunicação com o fornecedor. O código servidor também envia o email de upgrade antes de concluir a iniciação externa.

O SQL preparado substitui essa RPC por uma contenção *fail closed* que lança `official_provider_initiation_required` antes de gerar referência, inserir pedido ou notificar. O teste local confirmou zero subscrições e zero notificações após a chamada.

Enquanto este SQL não for expressamente aprovado e aplicado, a base real mantém o comportamento antigo. A contenção não ativa pagamentos nem inventa endpoint, credencial, formato EMIS/Banco Atlântico ou confirmação. Registos históricos existentes não são apagados nem reclassificados; referências antigas eventualmente apresentadas pelo histórico precisam de tratamento separado, sem reescrever evidência histórica.

Quando existirem contratos oficiais, será necessária uma nova proposta: validar loja/plano/preço, comunicar com o fornecedor antes de anunciar pagamento, persistir a operação real devolvida e confirmar pagamento apenas por evidência autenticada. A simples remoção do bloqueio não é uma ativação válida.

## 5. SQL completo e atualizado

Todos estes ficheiros estão fora das migrations executáveis e **não foram aplicados**:

1. **M2 final:** `docs/finance/m2-seguranca-final-2026-12-01.sql`  
   Revisão de 02/12; sem `BEGIN`/`COMMIT`, deixando a transação para a ferramenta de migração.
2. **M1 final:** `docs/finance/m1-seguranca-final-2026-12-02.sql`  
   Exige M2 revisto; sem `BEGIN`/`COMMIT`.
3. **Contenção de planos:** `docs/finance/planos-servico-bloqueio-final-2026-12-02.sql`  
   Aprovação separada; sem `BEGIN`/`COMMIT`.
4. **Reversão/contenção M1/M2:** `docs/finance/reversao-limites-equipa.sql`  
   Atualizada para revogar também a revisão independente e escritas em convites. Não apaga dados nem restaura validadores inseguros.
5. **Reversão/contenção de planos:** `docs/finance/reversao-planos-servico-2026-12-02.sql`  
   Revoga chamadas sem restaurar o gerador antigo de referências locais.
6. **Checkout digital separado:** `docs/finance/checkout-digital-only-review.sql`  
   Mantém estado anterior de revisão; não foi aplicado neste trabalho.

## 6. Validação executada e limitações

### Resultados reais em 03/12/2026

- **19/19 testes M1/M2/planos aprovados** na versão final:
  - 3 verificações estáticas de alcance/semântica;
  - 16 testes de execução em PostgreSQL local descartável.
- **15/15 testes existentes do Checkout digital aprovados.**
- **Total nesta validação final: 34 testes aprovados**, sem contabilizar novamente a execução anterior de 17 testes substituída pela revisão final.

Cobertura local: limites Angola preservados; proposta sem efeito antes da revisão; autoaprovação recusada; aprovação e rejeição independentes; proposta terminal; proposta desatualizada; duas revisões realmente simultâneas em duas sessões; privilégios mínimos do aprovador; bloqueio das RPCs gerais pelo aprovador ativo e suspenso; suspensão; convite exclusivo de Gestor 1; autoaprovação de função recusada; permissões proibidas a contabilista; token ligado ao destinatário; utilização única; expiração; e ausência de referência/pedido/notificação de subscrição após a contenção.

### Limitações da evidência

- A fixture é mínima e isolada; não reproduz todo o esquema, todas as ACLs, o motor financeiro completo ou as integrações da base Live Teká.
- Não foi executado ensaio de migração na base real nem numa réplica integral.
- O teste de fronteira diária confirma estaticamente o uso de `now()`; não foi simulada uma transação atravessando a meia-noite.
- Não foram executados pagamentos, transferências, webhooks oficiais, emails reais ou fluxos de navegador com M1/M2 ativos.
- Não houve validação bancária/EMIS e nenhum teste externo é declarado como aprovado.
- A compilação existente permaneceu sem erros; isso não valida as propostas SQL na base real.

## Comparação com propostas antigas

| Proposta | Decisão | Motivo |
|---|---|---|
| `proposta-m1-integracao-revisada.sql` | **SUBSTITUÍDA, não aplicada** | Gravava limites numa única autorização, recriava validadores/liquidações e introduzia `user_withdrawn_today` combinando categorias. Também continha definições incompatíveis com o Conjunto 2. |
| `proposta-m2-integracao-revisada.sql` | **SUBSTITUÍDA, não aplicada** | A versão final acrescenta convites para pessoas sem conta, estados de entrega, proteção de propostas e identidade de convite reforçada. |
| `proposta-m1-limites-v2-retirada.sql` / `proposta-m2-equipa-v2-retirada.sql` | **PERMANECEM RETIRADAS** | Introduziam mecanismos paralelos fora da arquitetura autorizada. |
| `proposta-m1-limites.sql` / `proposta-m2-equipa.sql` | **NÃO USAR PARA APLICAÇÃO** | Versões históricas anteriores às correções finais de dupla autorização, tokens e compatibilidade. |
| `checkout-digital-only-review.sql` | **MANTIDA SEPARADA E NÃO APLICADA** | Reforça métodos digitais, mas não constitui integração ou confirmação de pagamento. |
| Código atual de subscrições | **NÃO ALTERADO NESTA ETAPA** | A contenção foi preparada em SQL; a integração oficial depende de documentação/credenciais e nova aprovação. |

## Dependências, riscos e sequência recomendada

1. **Identidade:** manter apenas `antoniogarciagarcia375@gmail.com` como Gestor Geral. O aprovador exclusivo de limites será adicionado manualmente pelo utilizador; nenhuma conta ou função de aprovador será semeada. António não pode aprovar as próprias propostas.
2. **M2:** obter aprovação expressa apenas do SQL M2 final; ensaiar numa réplica integral antes de aplicar.
3. **Integração M2:** ligar `/convite`, wrapper de email/token, membros, funções e controlos existentes; não anunciar entrega por simples enfileiramento.
4. **M1:** obter aprovação expressa separada; aplicar somente depois do M2 e ligar propostas/revisões ao painel existente.
5. **Planos:** obter aprovação expressa separada da contenção; até lá, a referência local continua possível na RPC real.
6. **Fornecedores:** aguardar documentação, credenciais e homologação oficiais antes de qualquer checkout/cobrança/confirmação real.
7. **Reversão:** qualquer contenção exige autorização própria; nunca restaurar geradores locais de referência ou validadores financeiros antigos.

Nenhuma autorização automática para aplicar todos os conjuntos é presumida por este relatório.
