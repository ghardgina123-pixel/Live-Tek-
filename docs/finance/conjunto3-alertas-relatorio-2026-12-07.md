# Live Teká — Conjunto 3: implementação, correções e testes consolidados

**Data:** 07/12/2026. **Autorização:** documento «CONJUNTO 3: IMPLEMENTAÇÃO, CORREÇÃO E TESTES NUMA ÚNICA EXECUÇÃO», recebido às 13:08 UTC.

## Resultado efetivamente aplicado

A migração `0022_conjunto3_bank_access_alerts.sql` foi aplicada transacionalmente à base real através de Lovable Cloud. A existência dos dois helpers, dois triggers e índice foi confirmada depois da execução. Não foi apenas preparação de SQL.

A consulta mascarada de beneficiários e a consulta integral justificada do Gestor Geral já estavam instaladas. Foram reutilizadas, não duplicadas. A função `finance_reveal_bank` **não foi substituída**: o hash da sua definição permaneceu `12e92548293ee4ceff2c07eca2a792c9`, antes e depois. Os privilégios existentes de execução dessa função e da pesquisa de auditoria permaneceram intactos; os novos helpers não são executáveis por `authenticated` nem `anon`.

### Estruturas criadas ou corrigidas

| Elemento | Alteração aplicada |
|---|---|
| `finance_bank_access_prepare()` | Novo helper privado: valida identidade protegida e permissão financeira, bloqueia por responsável antes da inserção e usa o instante real depois da espera. Recusa isolamento diferente de READ COMMITTED. |
| `finance_bank_access_alert()` | Novo helper privado: deteta padrões, regista alerta e insere notificação exclusiva do Gestor Geral. Falha do INSERT da notificação é auditada sem copiar detalhes bancários. |
| `finance_bank_access_prepare` | Novo trigger BEFORE INSERT nos eventos de consulta, alerta e falha de notificação. Não altera registos antigos. |
| `finance_bank_access_alert` | Novo trigger AFTER INSERT apenas para `bank.details.viewed`; ações derivadas não voltam a executar o detector. |
| `idx_fin_bank_access_actor_time` | Novo índice parcial sobre responsável/data dos eventos relevantes. |
| `finance_audit_search(jsonb)` | Projeção ampliada com regras, contagens e SQLSTATE dos alertas. Preservados assinatura, autorização, filtros e grants. Não devolve payload bancário integral. |
| Tabelas e RLS | Nenhuma tabela nova; nenhuma política RLS criada, removida ou ampliada. |

Reutilizados `financial_audit_log`, `fin_audit`, `user_notifications`, os papéis/permissões existentes e a identidade protegida do Gestor Geral. Preservados os triggers de imutabilidade e o transporte de notificações existente.

### Critérios ativos

- Cinco ou mais consultas integrais em dez minutos: `high_frequency`.
- Três ou mais consultas ao mesmo beneficiário e tipo em dez minutos: `repeated_beneficiary`.
- Consulta antes das 06:00 ou a partir das 22:00 em Africa/Luanda: `outside_hours`.
- Supressão durante quinze minutos de alertas do mesmo responsável quando um alerta recente já contém todas as regras atuais. Um novo tipo de ocorrência ainda gera outro alerta.

São padrões de consultas administrativas autorizadas, não confirmação de fraude, deteção por IP ou dispositivo, nem prova de pagamento.

## Funcionalidades disponíveis no painel

- `/admin/beneficiarios`: pesquisa e filtros reais, dados mascarados, ficha, histórico de levantamentos e revelação justificada exclusivamente para o Gestor Geral.
- `/admin/auditoria`: pesquisa existente preservada, comando «Alertas bancários», identificação dos alertas, motivos e contagens de consultas.
- Sino de notificações nas duas páginas, com aviso específico e ligação à auditoria. Ao abrir, recarrega as notificações para não depender exclusivamente da chegada em tempo real.
- A notificação inclui apenas título/mensagem genéricos, ligação e referência de auditoria; não copia IBAN, conta completa, BI ou justificativa.
- Interface verificada em 1440×900 e 360×740. Nenhum excesso horizontal nos resultados. Corrigida a sobreposição entre «Marcar tudo» e fechar a lista de notificações no telemóvel; verificação posterior confirmou separação.

A interface atualizada funciona no preview ligado à base real. **A publicação foi solicitada para o domínio oficial e a ferramenta respondeu “agendada”; a conclusão dessa publicação ainda não foi confirmada nesta execução.** Não declarar que o novo pacote já está publicado até chegar a confirmação.

## Correções feitas durante a execução

1. Substituída a proposta antiga pela versão consolidada sem reescrever `finance_reveal_bank`.
2. A contagem concorrente passou a usar bloqueio BEFORE INSERT e `clock_timestamp()` depois da espera; evita subcontagem por `now()` representar o início da transação.
3. Falha de inserção da notificação mantém a consulta e o alerta se a auditoria de falha puder ser gravada. Falha de auditoria obrigatória impede a revelação.
4. Adicionada a projeção segura dos motivos e contagens ao histórico existente, para não deixar alertas apenas visuais sem dados reais.
5. Corrigido um teste de isolamento que tentava configurar REPEATABLE READ depois de já consultar a base; o teste passou a iniciar a transação com esse isolamento. A primeira execução teve 32 aprovações e uma falha do próprio ensaio; a repetição corrigida teve 33 aprovações.
6. Um ensaio de navegação esperava uma URL sem parâmetros, mas a navegação real incluía `?beneficiary=&kind=`. A navegação já tinha ocorrido; a repetição passou a confirmar o painel de auditoria visível. Não foram repetidas as cinco consultas integrais para corrigir este ensaio.

## Testes efetivamente executados

### PostgreSQL descartável — 24/24 aprovados

Ambiente exclusivo em `/tmp/liveteka-bank-alert-isolated/socket`, porta local 55446, **TCP desativado**, processo não privilegiado, execução do teste com ambiente limpo. Foram utilizadas fixtures locais, a proposta M2 já aplicada como dependência e o SQL consolidado efetivamente aplicado. Não foi usado o ambiente partilhado para saldos, contas bancárias fictícias ou alterações de falha.

Cobertura:
- Consulta autorizada mascarada; finance.view não dá revelação integral.
- Recusa da revelação por membro financeiro e por admin genérico.
- Revelação pelo Gestor Geral com justificação e auditoria sem conta integral.
- Recusa de justificação vazia, inferior a dez ou superior a quinhentos caracteres.
- Limiares cinco/três, exclusão de consultas anteriores à janela de dez minutos, cooldown e novo padrão.
- Notificação exclusiva do Gestor Geral, RLS de outro membro e ausência de conta/BI completos.
- Pesquisa por alerta, responsável e resultado.
- Proteção de leitura administrativa direta, helpers privados e acesso anónimo recusado.
- Falha de INSERT da notificação, auditada sem SQLERRM; consulta e alerta preservados.
- Falha da auditoria impede retorno integral; auditoria continua imutável.
- Limites 10.000/200.000 AOA, fuso e Ledger preservados.
- REPEATABLE READ recusado; reaplicação aborta antes de duplicar estruturas.
- Consulta às 22:00 de Luanda gera outside_hours; relógio controlado exclusivamente no ensaio local, sem configuração de teste no SQL real.
- Duas ligações concorrentes, incluindo transação iniciada antes da espera: cinco consultas confirmadas, contagem exata de cinco e dois alertas correspondentes aos padrões.

### Verificações adicionais — 9/9 aprovadas

- Seis verificações estáticas de SQL/privacidade, claramente distintas dos testes funcionais.
- Três regressões de validação da consulta financeira.

**Total: 33 verificações aprovadas, das quais 24 são testes funcionais PostgreSQL.** Os logs de compilação automática posteriores às alterações indicam `build OK`.

### Navegador e chamadas reais

| Verificação | Resultado observado |
|---|---|
| Sessão do Gestor Geral em beneficiários | Duas fichas reais carregadas; BI mascarado na listagem. |
| Justificação ausente | Botão de revelação desativado. |
| Cinco consultas justificadas ao mesmo beneficiário | As cinco concluíram pela interface real, sem operação financeira. Dados integrais não foram escritos em logs/capturas. |
| Registo automático | Cinco eventos reais `bank.details.viewed` acrescentados. |
| Deteção real | Dois alertas: terceiro acesso (repetição) e quinto acesso (frequência + repetição). |
| Notificações | Duas notificações gravadas; ambas vistas no sino, inclusive no telemóvel. Uma foi marcada como lida ao abrir, preservando o histórico. |
| Ligação à auditoria | Clique no alerta abriu `/admin/auditoria`; filtros e contagens três/cinco visíveis. |
| Pesquisa por responsável/resultado | Dois alertas reais encontrados no painel. |
| Conta real sem permissão financeira | Beneficiários e auditoria mostraram «Acesso reservado», sem botão de revelação. |
| Chamada direta de outra identidade à RPC real | Recusada com `not_authorized`. |
| SELECT direto de notificações bancárias por outra identidade | Zero notificações, com RLS aplicada. |
| Computador/telemóvel | Sem excesso horizontal; lista, resultados e separação dos controlos confirmados por capturas e medidas. |

**Limitação importante:** os beneficiários reais consultados ainda têm banco/conta em falta. Foi comprovado o funcionamento da autorização, justificação, retorno integral disponível, auditoria e alertas reais; não foi inventado IBAN para provar a exibição de uma conta bancária completa. O retorno integral de conta preenchida foi validado com dados exclusivos da base descartável.

## Preservação antes/depois na base real

| Indicador | Antes | Depois da validação |
|---|---:|---:|
| Ledger | 0 | 0 |
| Levantamentos de loja | 0 | 0 |
| Pedidos de payout | 0 | 0 |
| Contas de pagamento | 2 | 2 |
| Registos bancários privados de loja | 0 | 0 |
| Auditoria financeira | 24 | 31 |
| Notificações bancárias de acesso incomum | 0 | 2 |
| Mínimo AOA | 10.000 | 10.000 |
| Máximo diário AOA | 200.000 | 200.000 |
| Fuso/revisão dos limites | Africa/Luanda / 1 | Africa/Luanda / 1 |

O aumento de sete registos de auditoria corresponde a **cinco consultas reais justificadas e dois alertas**. Nenhum registo de auditoria histórico foi alterado ou apagado. Não houve transações financeiras, pedidos fictícios, movimentação de saldo ou alteração dos destinos bancários originais. Nenhuma rotina de Conjuntos 2/4, comissões, levantamentos ou M2 foi substituída; a consulta financeira e permissões existentes foram preservadas.

## Pendências e limites reais

1. Publicação solicitada, ainda sem confirmação de conclusão do pacote atualizado no domínio oficial. Os testes autenticados foram feitos em localhost com a base real; não equivalem a um teste autenticado no domínio publicado.
2. Dados bancários reais incompletos: a exibição de IBAN/conta integral preenchidos em produção depende do registo legítimo desses dados pelos seus titulares.
3. Foi comprovada a gravação e visualização no sino, **não a entrega push remota**. O transporte existente absorve falhas de push; não foi alterado.
4. Não há retentativa automática do INSERT de notificação falhado. A falha fica auditada; a supressão de quinze minutos pode adiar outro aviso do mesmo padrão.
5. Limiares temporais fora do horário e concorrência foram testados de forma controlada no ambiente descartável, não forçando alterações do relógio nem simultaneidade na base real.
6. A integração oficial do Banco Atlântico continua dependente das credenciais e evidência bancária autenticada; estes alertas não autorizam transferências ou estado «Pago».
