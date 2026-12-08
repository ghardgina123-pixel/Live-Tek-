# Live Teká — Proposta: Compras Internacionais (não aplicada)

## Estrutura existente reutilizável (verificada 08/12/2026)
- `countries`: código, prefixo telefónico, moeda, locale — base para mercados.
- `addresses`: já tem `recipient_name`, `phone`, `country_id`, província/município/distrito, referência.
- `exchange_rates`: taxas por par de moedas com origem.
- `payment_methods`: por `country_code`/`currency_code`, com `gateway_configured`.
- `orders`/`deliveries`: valores em AOA, tarifa de entrega, estados; Ledger, payouts e comissões existentes.

## Lacunas
1. Encomenda não guarda snapshot: país da loja/comprador/destinatário, moeda da loja, moeda apresentada, moeda recebida, taxa usada.
2. Sem "comprar para outra pessoa" (destinatário ≠ comprador, sem conta) nem notificação ao destinatário.
3. Sem modalidade de entrega (domicílio / levantamento na loja) nem zonas atendidas por loja.
4. Estados: falta "aceite pela loja", "aguardando recolha", "em trânsito", recusa, devolução, reembolso.
5. `total_brl` e conversões no carrinho inconsistentes (ver nota técnica conhecida).

## Proposta (adições, sem tabelas financeiras paralelas)
- `orders`: colunas nullable `fulfillment_mode`, `buyer_country`, `store_country`, `recipient_country`, `store_currency`, `display_currency`, `settlement_currency`, `fx_rate`, `fx_rate_id`, `is_gift`, `recipient_snapshot jsonb` (nome, telefone E.164, morada, instruções).
- Novo enum de estados estendidos via valores adicionais ao `order_status` + `order_status_history` (auditoria append-only).
- `store_service_areas` (loja × país/província/município) validado em `create_order_with_items`.
- Notificação ao destinatário por SMS/email via fila existente, com token de acompanhamento sem conta.
- Pagamento continua bloqueado até provedor oficial confirmar; Ledger/idempotência inalterados.

## Depende de fora
- Gateways por país (Banco Atlântico e outros) — sem credenciais, nenhum pagamento real.
- Fornecedor de SMS para destinatários sem email.
- Fonte oficial de câmbio atualizado.
