# Live Teká — Compras internacionais, Fase 1 — Revisão 3

Data da revisão: 9 de dezembro de 2026. Estado: **proposta não aplicada e não testada**.

## Âmbito desta etapa

Foram alterados apenas documentos de proposta. Não foi executado o SQL da proposta, não foi aplicada qualquer migração e não foram alterados código da aplicação, dados, tabelas, funções, triggers, políticas, configuração, pagamentos, Ledger, comissões, saldos ou levantamentos. As consultas à base real foram exclusivamente de leitura para verificar compatibilidade.

## Correções efetuadas

1. **Destinatário obrigatório e válido em ofertas**
   - A constraint `orders_recipient_valid` exige um objeto JSON com `name` e `phone` do tipo string quando `is_gift=true`.
   - Rejeita NULL, JSON nulo, strings vazias, nomes fora de 2–120 caracteres, nomes sem caracteres alfanuméricos, controlos, telefones fora dos limites e formatos que não resultam em 7–15 dígitos com `+` opcional no início.
   - Se existir snapshot numa compra que não seja oferta, também deve ser válido.
   - `admin_correct_order_recipient` repete a validação antes da escrita e devolve `recipient_invalid`; a constraint continua como segunda barreira.

2. **Câmbio completo sem contorno por NULL**
   - `orders_fx_complete` só aceita os três campos nulos ou taxa positiva/finita, origem preenchida de 2–100 caracteres e data preenchida.
   - O uso de `IS TRUE` elimina o resultado desconhecido que uma constraint CHECK poderia aceitar.

3. **Snapshot integralmente protegido**
   - `orders_guard_intl_snapshot` inclui explicitamente `fx_rate_source` e `fx_rate_at` na inserção e na atualização.
   - Países, moedas, taxa, origem/data do câmbio, modalidade e indicação de oferta tornam-se imutáveis após a inserção.

4. **Fim do bypass genérico de SECURITY DEFINER**
   - O papel `postgres` ou `service_role`, por si só, já não concede liberdade de escrita.
   - Inserções com snapshot não vazio exigem contexto transacional específico `liveteka.order_snapshot_insert='orders_v1'`, proprietário controlado e utilizador autenticado.
   - Correções de destinatário/instruções exigem contexto `liveteka.order_snapshot_correction='on'`, proprietário controlado e admin autenticado.
   - Nenhuma função existente recebe esses contextos nesta fase. `create_order_with_items` permanece inalterada e continua compatível porque insere apenas os valores DEFAULT/NULL das colunas novas.
   - A integração futura da criação internacional terá de validar os dados e abrir explicitamente o contexto de escrita; isso não foi implementado agora.

5. **Auditoria anterior/posterior com minimização de dados pessoais**
   - Reutiliza `fin_audit` e `financial_audit_log`, cujo histórico tem trigger append-only contra UPDATE/DELETE/TRUNCATE.
   - Regista máscaras e comprimentos do nome/telefone anterior e posterior, presença/comprimento das instruções, campos alterados, motivo, ator autenticado e identificador único da operação.
   - Não regista nome/telefone/instruções completos nem hashes enumeráveis desses dados.
   - Se a auditoria falhar, a correção deve falhar e ser revertida na mesma transação.

6. **Zonas por loja**
   - As políticas permitem leitura pública apenas de zonas ativas de lojas ativas e não suspensas.
   - O titular vê e gere apenas as suas zonas; admin tem acesso administrativo; terceiros não obtêm escrita.
   - A função de consulta exige país e loja ativos e respeita modalidade, província e município.

## Verificações reais de compatibilidade, apenas leitura

- **PostgreSQL:** 17.6. `UNIQUE NULLS NOT DISTINCT` é suportado desde PostgreSQL 15; `CREATE OR REPLACE TRIGGER` também é compatível com esta versão.
- **Dados atuais:** 0 encomendas, 1 loja, 242 países, 242 países ativos com código ISO de duas letras e moeda de três letras, 5 240 províncias e 152 665 municípios.
- **Tabelas e relações confirmadas:**
  - `countries`: `id` UUID PK, `code` único, `currency_code`, `active`.
  - `provinces`: `id` UUID PK e `country_id` UUID FK para `countries`.
  - `municipalities`: `id` UUID PK e `province_id` UUID FK para `provinces`.
  - `stores`: `id`, `owner_id`, `country_id`, `province_id`, `municipality_id`, `status`, `is_suspended` com tipos compatíveis.
  - `orders`: `id`, `customer_id`, `store_id`, `status` e restantes colunas atuais preservados; não existem ainda as colunas internacionais propostas.
- **Objetos novos ausentes:** `store_service_areas`, `fulfillment_mode`, `orders_guard_intl_snapshot`, `admin_correct_order_recipient`, `ssa_validate_geography` e `store_serves_area` não existiam na verificação.
- **Auditoria:** `financial_audit_log.previous_state` e `new_state` são texto; `operation_id` é texto e `metadata` é JSONB. A proposta converte a evidência JSONB para texto e usa UUID em texto para a operação, de forma compatível com `fin_audit`.
- **Triggers de encomendas:** os 12 triggers atuais foram identificados e não são substituídos. A proposta acrescenta um guarda BEFORE INSERT/UPDATE sem mudar estado, totais ou evidência de pagamento.
- **RLS existente:** as políticas de países, geografia, lojas, encomendas e auditoria não são alteradas.

## Repetição, atomicidade e reversão

- Tipo, colunas, constraints, índices e políticas têm guardas de existência; funções e triggers usam CREATE OR REPLACE; grants/revokes são idempotentes.
- Não há INSERT de dados, DROP de objetos antigos, remoção de colunas, renomeações, mudanças de tipos ou atualização de encomendas existentes.
- O ficheiro deve ser aplicado como uma única migração transacional; não contém comandos não transacionais. Uma falha deve reverter o conjunto, evitando instalação parcial.
- A repetição após sucesso não deve duplicar objetos. Não foi concebida para reparar uma tabela/função pré-existente com definição incompatível; a verificação confirmou que os objetos propostos estão ausentes.
- A reversão proposta é não destrutiva: revogar acessos novos, depreciar e preservar dados/evidências. Remoção física exigiria outra revisão e autorização.

## Limites desta validação

Não se declara PASS funcional ou de segurança: a migração não foi executada nem testada, por instrução expressa. A sintaxe e os comportamentos descritos resultam de revisão estática e compatibilidade com PostgreSQL 17.6; testes de execução, concorrência, RLS e repetição ficam para ambiente descartável depois de autorização específica. A proposta ainda não cria encomendas internacionais nem altera checkout, cálculo financeiro ou pagamentos.
