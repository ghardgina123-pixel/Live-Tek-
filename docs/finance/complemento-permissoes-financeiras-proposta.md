# LIVE TEKÁ — complemento à separação das permissões financeiras

## Estado e âmbito

**Proposta completa, não aplicada.** Os Blocos A e B continuam inalterados. Esta preparação fez apenas consultas ao catálogo da base e leu o código existente. Não foi chamada a ferramenta de migração, não houve escrita de dados, não foram alterados ecrãs e não houve publicação.

O SQL integral está em `docs/finance/complemento-permissoes-financeiras-proposta.sql`, fora dos diretórios executáveis de migrações. Deve ser aplicado numa única transação apenas depois de autorização expressa e de ensaio isolado. Não usa substituição textual de funções em tempo de aplicação: contém as definições completas das funções que propõe substituir.

Esta proposta distingue:

1. Consulta financeira administrativa: `finance.view`.
2. Preparação, aprovação, execução, rejeição e registo fiscal: permissões individuais já existentes.
3. Dados pessoais, bancários completos, configuração de preços e gestão operacional: não são concedidos por uma permissão de consulta financeira.
4. Consulta pessoal do titular: mantém os filtros de propriedade existentes. Uma pessoa pode ler preços públicos sem adquirir qualquer acesso administrativo.

## 1. Regras antigas comprovadas

### 1.1 Bloqueios de subscrições e taxas de live

| Objeto | Regra atual comprovada | Correção proposta |
|---|---|---|
| `guard_status_admin_only()` | Anexada a `store_subscriptions` e `agency_live_fees`; qualquer mudança de estado exige `has_role(admin)` | Decisão por estado e permissão explícita; via autenticada do gateway preservada |
| `enforce_subscription_integrity()` | Usa `is_admin`; em autores sem esse papel repõe estado, datas e campos anteriores | Permitir a decisão autorizada sem papel admin, proteger identidade, valor e evidência; recusar alterações proibidas em vez de aparentar sucesso |
| `cancel_store_subscription()` | Titular ou qualquer admin; a guarda anterior impede a conclusão do cancelamento do titular | Titular ou `finance.reject`, com a mesma seleção de subscrição e notificações |
| `create_subscription_intent()` | Titular ou qualquer admin | Titular ou `finance.prepare`; mantém cálculos e criação como pendente |

### 1.2 Outros caminhos financeiros adjacentes

| Objeto | Regra atual | Proposta |
|---|---|---|
| `store_balance()` | Saldo de uma loja consultável pelo titular ou qualquer admin | Titular ou `finance.view`; cálculo inalterado |
| `store_register_sale_document()` | Registo fiscal da loja pelo titular ou qualquer admin | Titular ou `finance.invoice.register`; documento/cálculos inalterados |
| `enforce_signup_fee_amount()` | Na inserção, admin não recebe a normalização de estado de um utilizador comum | Exceção limitada ao Gestor Geral; montante continua determinado pela loja |
| `guard_payment_intent_update()` | Exceção de imutabilidade a qualquer admin; hoje `authenticated` não tem UPDATE nas intenções | Limitar essa exceção ao Gestor Geral, sem conceder UPDATE a ninguém |
| `enforce_payment_intent_integrity()` | Na inserção, admin dispensa a titularidade do cliente | Limitar a exceção ao Gestor Geral; cálculos e estado pendente preservados |
| `guard_order_status_transition()` | Qualquer admin dispensa as restrições de estado do vendedor/entregador | Só o Gestor Geral mantém essa exceção; colaboradores financeiros continuam a usar os RPCs financeiros já validados |
| `can_access_realtime_topic()` | `admin-*` e `store-subs-*` aceitam qualquer admin | `admin-subscriptions` e `store-subs-*` exigem `finance.view` ou a titularidade aplicável; ramos não financeiros preservados |

Os helpers `activate_subscription_by_reference`, `reject_subscription_by_reference` e `confirm_payment_intent_by_reference` **não são executáveis por authenticated nem anon**, conforme consulta de privilégios. Não será concedida essa execução. O reprocessamento administrativo continua no RPC existente e com a validação de gateway que já tem.

### 1.3 Concessões que podem contornar a separação entre aprovar e rejeitar

As três tabelas `store_subscriptions`, `agency_live_fees` e `store_signup_fees` têm UPDATE concedido a authenticated e políticas que aceitam **aprovar OU rejeitar**. Trocar apenas o antigo `admin` no gatilho por esse mesmo OR permitiria a uma permissão executar a decisão da outra ou editar campos não relacionados com a decisão.

A proposta retira o UPDATE de estado/valor/evidência ao cliente. Reatribui apenas `payment_method` e `proof_url` nas subscrições e taxas de live, sujeitos às políticas de titularidade/estado existentes. As decisões continuam pelos RPCs SECURITY DEFINER existentes. Não concede operações financeiras a `finance.view`.

**Consequência de interface prevista:** a aprovação/rejeição do CRM ainda escreve diretamente `store_subscriptions`. Depois da aprovação, será ligada a `admin_reprocess_subscription`, já existente. Não continuará a escrever um estado “active” nem uma duração arbitrária pelo navegador. A reabertura de uma subscrição rejeitada como pendente já é incompatível com a política de atualização “owner_pending”; não será ampliada silenciosamente por este complemento.

## 2. Leituras administrativas que ficaram fora dos Blocos A e B

### 2.1 Consulta financeira: trocar admin por finance.view, mantendo titulares

| Tabela/armazenamento | Política atual |
|---|---|
| `store_signup_fees` | `ssf_owner_select` |
| `store_subscriptions` | `store_subs_select_owner_or_admin` |
| `agency_live_fees` | `agency_live_fees_select` |
| `subscription_history` | `history_owner_read` |
| `subscription_logs` | `sub_logs_admin_read` |
| `subscription_notifications` | `sub_notif_owner_read` |
| `orders` | `orders_select_customer_or_seller` |
| `order_items` | `order_items_select` |
| `affiliate_accounts` | `affiliate_accounts_select_own` |
| `affiliate_referrals` | `affiliate_referrals_select_own` |
| `store_private` | `store_private_owner_or_admin_select` |
| comprovativos em `storage.objects` | `subscription_proofs_owner_select` |

`store_private` já tem outra política `finance_store_private_read_scope`. A política antiga é permissiva e soma-se à nova: portanto a nova não elimina o acesso do admin genérico. Corrigir a antiga não cria uma autoridade paralela. Não será adicionado SELECT de campos bancários: `bank_account` e `bank_holder` não têm SELECT concedido a authenticated. A revelação de dados bancários completos continua no mecanismo existente, exclusivo do Gestor Geral, com justificação e auditoria.

### 2.2 Leituras sensíveis/configuração: não entregar a todo colaborador financeiro

| Objeto | Regra dependente de admin | Proposta |
|---|---|---|
| `customer_fiscal_profiles` | `cfp_admin_select` | Só Gestor Geral no acesso administrativo direto; titular preservado |
| `real_estate_agency_private` | `agency_private_select_owner_admin` | Só Gestor Geral ou titular; `finance.view` não ganha dados pessoais completos |
| `subscription_plans` | `plans_admin_manage` (ALL também dá SELECT de planos inativos) | Exceção administrativa só Gestor Geral; leitura pública de planos ativos preservada |
| `payment_methods` | `payment_methods_admin_write` (ALL também dá SELECT de métodos inativos) | Exceção administrativa só Gestor Geral; métodos ativos continuam públicos |
| `exchange_rates` | `exchange_rates_admin_write` (ALL) | Exceção administrativa só Gestor Geral; leitura pública existente preservada |
| `admin_notifications` | `admin_notif_admin_only` (ALL) | Gestor Geral supervisiona tudo; finance.view lê apenas tipos financeiros comprovados |

Tipos de avisos financeiros identificados nos escritores existentes e incluídos: `subscription.requested`, `payment.completed`, `payout.requested`. Outros tipos, como `store.created`, `order.cancelled` e `delivery_no_eligible_courier`, não são entregues a um gestor financeiro só por esse cargo. A marcação de leitura administrativa continua restrita ao Gestor Geral; `finance.view` não concede escrita sobre avisos globais.

As leituras de `subscription_payments`, `subscription_invoices`, Ledger, payouts, levantamentos e faturas já abrangidas por A/B não são reescritas. `payment_intents` tem leitura apenas para cliente/vendedor, sem a exceção admin nessa política; não se acrescenta consulta direta à equipa financeira.

### 2.3 Outras leituras/autoridades fora do SQL aprovado — não confundir com finanças

O catálogo completo de regras que ainda mencionam `has_role` encontra-se nos apêndices. Inclui aprovação de lojas, imóveis e agências; logística/tarifários; conteúdos; configurações geográficas; perfis; segurança; utilizadores/cargos; e publicação de lives. São autorizações operacionais, comerciais ou de identidade, não novas competências de `finance.view`.

Algumas contêm dados com valor monetário, como preços públicos de produtos/imóveis e tarifas de entrega. Este complemento não substitui a Etapa B de permissões operacionais/comerciais, ainda não autorizada, nem cria permissões novas para ela. Não é possível afirmar isolamento de todas as áreas administrativas enquanto essa etapa estiver pendente.

Casos adjacentes a manter explicitamente pendentes: `admin_correct_identity` ainda usa admin para corrigir a identidade fiscal; `set_store_partner_type` usa titular/admin e muda a categoria comercial; RPCs e políticas de tarifários ainda usam admin. Não são renomeados para uma permissão financeira arbitrária. `staff_can` e `staff_inviter_valid` também contêm `has_role` como parte da verificação protegida do Gestor Geral/revisor de limites; essas dependências são deliberadas e não concedem acesso geral a um admin qualquer.

## 3. Matriz de permissões depois da proposta

| Operação | Exigência administrativa | Titular |
|---|---|---|
| Consultar valores/saldos administrativos, subscrições, taxas, pedidos e comprovativos | `finance.view` | Mantém consulta dos próprios registos |
| Preparar intenção de subscrição para outra loja | `finance.prepare` | Mantém a criação da sua subscrição |
| Aprovar subscrição | `finance.approve` **e evidência de gateway já existente** | Não pode aprovar o próprio pagamento |
| Aprovar taxa de live | `finance.approve` | Não pode aprovar a própria taxa |
| Rejeitar subscrição/taxa | `finance.reject` | Sem decisão administrativa |
| Cancelar subscrição | `finance.reject` para loja alheia | Cancelamento da sua loja pelo RPC existente |
| Processar pagamentos/levantamentos | `finance.process` nos RPCs A/B, com proteções já existentes | Sem competência administrativa |
| Registar documento fiscal da loja | `finance.invoice.register` | Preserva o direito do vendedor ao seu documento |
| Alterar estado/valor/evidência diretamente nas três tabelas | Não permitido a authenticated; decisões por RPC | Só método/comprovativo nas condições atuais |
| Ler dados bancários completos | Gestor Geral pelo mecanismo existente auditado | Acesso próprio pelos mecanismos existentes |
| Configurar preços, métodos, câmbio | Não delegado à equipa financeira por este complemento | Sem competência administrativa |

Um Gestor Financeiro **sem papel admin** continua dependente de email confirmado, membro ativo, papel válido e permissões contidas nas do cargo. A validação atual exige finance.view quando há permissões financeiras de decisão; isso não faz a consulta conceder automaticamente aprovar/processar/rejeitar.

O Gestor Geral mantém a via existente da identidade protegida. Não serão alterados `staff_can`, `staff_inviter_valid`, a exigência de segundo revisor, as permissões de contabilista nem os papéis já atribuídos. Suspensão/revogação continua a ser respeitada pelos verificadores atuais. Hoje a base tem um admin e zero membros de equipa; a proposta não cria pessoas ou cargos.

## 4. Por que não se propõe uma ampliação indevida

- A fórmula administrativa deixa de ser “titular OU qualquer admin” e passa a “mesmo titular OU permissão específica”. Adicionar a equipa expressamente autorizada é a finalidade aprovada; os outros gestores deixam de receber acesso pelo título.
- Não se altera RLS para true, não se cria acesso anónimo e não se acrescentam grants gerais de SELECT/UPDATE.
- Os campos/condições dos titulares são preservados, sem alargar o acesso a outros utilizadores.
- Aprovar não dá rejeitar; consultar não dá editar; processar não dá configurar preços.
- A via do gateway continua privada. Comprovativo anexado, referência gerada ou permissão administrativa não passam a prova de pagamento.
- Para ativação por colaborador, o gatilho exige verificação já guardada em OLD; não aceita “verificado” fornecido no mesmo pedido.
- As concessões de atualização de estado ao navegador são retiradas, não ampliadas.
- Nenhum saldo, limite ou movimento é recalculado pela proposta.

**Isto é uma demonstração das regras propostas, não um resultado de teste.** A ausência de ampliação indevida só poderá ser confirmada operacionalmente depois do ensaio isolado e da verificação pós-aplicação. Em especial, ativar uma subscrição pode gerar os movimentos/documentos normais pelos gatilhos existentes; esses efeitos só serão exercitados com dados fictícios no ambiente isolado, nunca na base partilhada.

## 5. Interface a alinhar depois da autorização

1. `/admin-crm`: abrir com finance.view, mostrar aprovar/rejeitar apenas com a respetiva permissão e chamar o RPC existente. Não aceitar períodos inventados como confirmação de pagamento.
2. `/admin/imobiliarias`: não abrir todas as ferramentas imobiliárias à equipa financeira. Reutilizar a apresentação de taxas no ecrã financeiro autorizado; manter as aprovações de agências/imóveis separadas.
3. `/admin/lojas`: separar a consulta operacional da taxa de adesão/dados privados; não apresentar esses dados a admin sem autorização financeira.
4. `/admin/subscricoes`: manter consulta por finance.view e decisões individuais; a configuração de planos não acompanha essa permissão. Hoje a tabela de planos não concede UPDATE/INSERT a authenticated, nem ao Gestor Geral através desse papel; o complemento não concede escrita nem muda preços.
5. Sininho: carregar os avisos administrativos autorizados pela base, sem usar o título admin como autorização de finanças; não inventar direito de editar avisos globais para quem só consulta.
6. Métricas: manter exclusividade existente do Gestor Geral e ajustar só a apresentação da entrada. Não abrir métricas globais a finance.view sem autorização específica.

Nenhuma destas alterações de interface foi feita nesta preparação. Não será criado um painel financeiro paralelo.

## 6. Testes a executar apenas depois da aprovação

| Cenário | Verificação requerida | Estado nesta preparação |
|---|---|---|
| Gestor Geral | Consulta/decisões existentes; supervisão; evidência obrigatória; sem regressão dos guardas | PENDENTE |
| Gestor Financeiro sem admin | finance.view + cada permissão individual; decisão real em dados isolados, não apenas ultrapassar o primeiro IF | PENDENTE |
| Gestor Operacional sem finanças | Recusa de RPC, SELECT, comprovativo e atualização de estado | PENDENTE |
| Gestor Comercial sem finanças | Mesmas recusas, incluindo ter papel admin | PENDENTE |
| Utilizador comum | Apenas próprios pedidos/subscrições/taxas; cancelamento próprio e comprovativos legítimos; nada de terceiros | PENDENTE |
| Consultar ≠ decidir | Consulta sem aprovar/rejeitar/processar | PENDENTE |
| Aprovar ≠ rejeitar | Chamada contrária e UPDATE direto recusados | PENDENTE |
| Suspender/revogar | Revogação efetiva em RPC/SELECT e aplicação, incluindo cache/nova consulta | PENDENTE |
| Evidência de pagamento | Falsa verificação enviada pelo cliente não ativa; callback oficial preservado | PENDENTE |
| Integridade | Identidade/valor/referência/evidência protegidos; Ledger/histórico e gatilhos existentes preservados | PENDENTE |
| Navegador | Menus e operações com sessões do Gestor Geral e financeiro autorizado, além da conta comum | PENDENTE — sessões e atribuição real por segundo revisor |

Usar o cluster PostgreSQL descartável por socket Unix/TCP desativado e ambiente limpo já adotado no projeto. Os ensaios devem carregar as políticas, grants, gatilhos de integridade e efeitos relevantes reais; stubs de auditoria não provarão auditoria. Não gerar dados fictícios na produção. Não testar decisões de pagamento na base partilhada. Contagens e resumos/hash não sensíveis de linhas financeiras devem ser comparados antes/depois da aplicação autorizada; no SQL não há INSERT/UPDATE/DELETE de dados de negócio fora dos corpos de funções.

Nesta preparação foram analisadas **44 instruções SQL e 11 definições PL/pgSQL** pelo parser, sem executar SQL. Isso confirma sintaxe, não relações, privilégios, segurança, compatibilidade de runtime ou sucesso das operações. Nenhum dos testes comportamentais desta tabela foi executado. Os 53 testes anteriores de A/B não são resultados do complemento.

## 7. Condições e pendências

- Aprovação expressa deste SQL e dos ajustes de interface descritos antes de qualquer aplicação.
- A preparação não garante que um pagamento real esteja integrado. O fluxo de início de subscrição ainda pode gerar referência local sem URL de checkout; este problema conhecido de integração não é corrigido por mudar permissões.
- Não se declara concluída a Etapa B operacional/comercial; a lista completa abaixo documenta as dependências remanescentes.
- Se o ensaio isolado exigir mudar este SQL, apresentar a versão revista antes de aplicar, não ampliar a autorização automaticamente.
- Sem publicação e sem alterações em limites, saldos ou movimentos existentes.

## Apêndice A — inventário completo de funções que ainda mencionam has_role

A pesquisa no catálogo público encontrou **45 funções**. “Proposta” não significa executado. As restantes são listadas para não ocultar autorizações fora do complemento; a presença de has_role por si só não prova um defeito (ex.: identidade do Gestor Geral).

| Função/assinatura | Tipo | Tratamento |
|---|---|---|
| `accept_staff_invite(_token text)` | Função | Preservar verificador existente (não é acesso geral por cargo) |
| `admin_approve_agency(_agency_id uuid)` | Função | Fora do complemento; depende da revisão de identidade/área operacional-comercial |
| `admin_approve_property(_property_id uuid)` | Função | Fora do complemento; depende da revisão de identidade/área operacional-comercial |
| `admin_approve_store(_store_id uuid)` | Função | Fora do complemento; depende da revisão de identidade/área operacional-comercial |
| `admin_correct_identity(_user_id uuid, _nif text, _bi text, _reason text)` | Função | Fora do complemento; depende da revisão de identidade/área operacional-comercial |
| `admin_create_store_for_email(_email text, _name text, _category text, _phone text, _activate boolean)` | Função | Fora do complemento; depende da revisão de identidade/área operacional-comercial |
| `admin_delivery_tariffs()` | Função | Fora do complemento; depende da revisão de identidade/área operacional-comercial |
| `admin_invite_staff(_email text, _role_id uuid, _reason text)` | Função | Preservar verificador existente (não é acesso geral por cargo) |
| `admin_reject_agency(_agency_id uuid, _reason text)` | Função | Fora do complemento; depende da revisão de identidade/área operacional-comercial |
| `admin_reject_property(_property_id uuid, _reason text)` | Função | Fora do complemento; depende da revisão de identidade/área operacional-comercial |
| `admin_reject_store(_store_id uuid, _reason text)` | Função | Fora do complemento; depende da revisão de identidade/área operacional-comercial |
| `admin_review_staff_change(_id uuid, _approve boolean, _reason text)` | Função | Preservar verificador existente (não é acesso geral por cargo) |
| `admin_save_delivery_tariff(_id uuid, _payload jsonb, _rules jsonb)` | Função | Fora do complemento; depende da revisão de identidade/área operacional-comercial |
| `admin_set_delivery_tariff_active(_id uuid, _active boolean)` | Função | Fora do complemento; depende da revisão de identidade/área operacional-comercial |
| `admin_set_staff_status(_user uuid, _status text, _version bigint, _reason text)` | Função | Preservar verificador existente (não é acesso geral por cargo) |
| `admin_set_store_review_state(_store_id uuid, _state text, _reason text)` | Função | Fora do complemento; depende da revisão de identidade/área operacional-comercial |
| `admin_user_phone(_user_id uuid)` | Função | Fora do complemento; depende da revisão de identidade/área operacional-comercial |
| `assign_delivery_courier(_delivery_id uuid, _courier_id uuid)` | Função | Fora do complemento; depende da revisão de identidade/área operacional-comercial |
| `assign_store_registration()` | Gatilho | Fora do complemento; depende da revisão de identidade/área operacional-comercial |
| `can_access_realtime_topic(_topic text)` | Função | Incluída no complemento |
| `cancel_store_subscription(_store_id uuid, _reason text)` | Função | Incluída no complemento |
| `courier_delivery_detail(_delivery_id uuid)` | Função | Fora do complemento; depende da revisão de identidade/área operacional-comercial |
| `courier_update_delivery_status(_delivery_id uuid, _status text)` | Função | Fora do complemento; depende da revisão de identidade/área operacional-comercial |
| `create_subscription_intent(_store_id uuid, _plan_code text, _payment_method text)` | Função | Incluída no complemento |
| `delivery_eligible_couriers(_delivery_id uuid)` | Função | Fora do complemento; depende da revisão de identidade/área operacional-comercial |
| `delivery_fee_quote(_store_id uuid, _address_id uuid, _items jsonb, _route_distance_m numeric)` | Função | Fora do complemento; depende da revisão de identidade/área operacional-comercial |
| `enforce_payment_intent_integrity()` | Gatilho | Incluída no complemento |
| `enforce_signup_fee_amount()` | Gatilho | Incluída no complemento |
| `enforce_subscription_integrity()` | Gatilho | Incluída no complemento |
| `guard_delivery_geo_immutable()` | Gatilho | Fora do complemento; depende da revisão de identidade/área operacional-comercial |
| `guard_delivery_tariff_immutable()` | Gatilho | Fora do complemento; depende da revisão de identidade/área operacional-comercial |
| `guard_order_items_insert()` | Gatilho | Fora do complemento; depende da revisão de identidade/área operacional-comercial |
| `guard_order_logistics_immutable()` | Gatilho | Fora do complemento; depende da revisão de identidade/área operacional-comercial |
| `guard_order_status_transition()` | Gatilho | Incluída no complemento |
| `guard_order_tariff_immutable()` | Gatilho | Fora do complemento; depende da revisão de identidade/área operacional-comercial |
| `guard_payment_intent_update()` | Gatilho | Incluída no complemento |
| `guard_status_admin_only()` | Gatilho | Incluída no complemento |
| `guard_store_campaign_fields()` | Gatilho | Fora do complemento; depende da revisão de identidade/área operacional-comercial |
| `protect_visit_request_fields()` | Gatilho | Fora do complemento; depende da revisão de identidade/área operacional-comercial |
| `seller_create_delivery(_order_id uuid)` | Função | Fora do complemento; depende da revisão de identidade/área operacional-comercial |
| `set_store_partner_type(_store_id uuid, _type partner_type)` | Função | Fora do complemento; depende da revisão de identidade/área operacional-comercial |
| `staff_can(_permission text)` | Função | Preservar verificador existente (não é acesso geral por cargo) |
| `staff_inviter_valid(_user uuid)` | Função | Preservar verificador existente (não é acesso geral por cargo) |
| `store_balance(_store_id uuid)` | Função | Incluída no complemento |
| `store_register_sale_document(_order_id uuid, _number text, _issued_at timestamp with time zone, _url text)` | Função | Incluída no complemento |

## Apêndice B — inventário completo de políticas que ainda mencionam has_role

A pesquisa em public/storage encontrou **72 políticas**. O comando ALL também pode dar SELECT. São listadas todas, mesmo as não financeiras, para delimitar a alegação de “separação total”. Políticas públicas que permitem preços/produtos ativos não são consulta financeira administrativa.

| Tabela | Política | Comando | Tratamento |
|---|---|---|---|
| `public.admin_notifications` | `admin_notif_admin_only` | ALL | Incluída no complemento |
| `public.affiliate_accounts` | `affiliate_accounts_select_own` | SELECT | Incluída no complemento |
| `public.affiliate_referrals` | `affiliate_referrals_select_own` | SELECT | Incluída no complemento |
| `public.agency_live_fees` | `agency_live_fees_select` | SELECT | Incluída no complemento |
| `public.countries` | `countries_admin_write` | ALL | Fora do complemento: área não delegada a finance.view |
| `public.couriers` | `couriers_delete_admin` | DELETE | Fora do complemento: área não delegada a finance.view |
| `public.couriers` | `couriers_select_own_or_admin` | SELECT | Fora do complemento: área não delegada a finance.view |
| `public.couriers` | `couriers_update_own_or_admin` | UPDATE | Fora do complemento: área não delegada a finance.view |
| `public.customer_fiscal_profiles` | `cfp_admin_select` | SELECT | Incluída no complemento |
| `public.deliveries` | `deliveries_admin_write` | ALL | Fora do complemento: área não delegada a finance.view |
| `public.deliveries` | `deliveries_select_participant` | SELECT | Fora do complemento: área não delegada a finance.view |
| `public.delivery_tariff_events` | `Admins read delivery tariff events` | SELECT | Fora do complemento: área não delegada a finance.view |
| `public.delivery_tariff_rules` | `Admins manage delivery tariff rules` | ALL | Fora do complemento: área não delegada a finance.view |
| `public.delivery_tariffs` | `Admins manage delivery tariffs` | ALL | Fora do complemento: área não delegada a finance.view |
| `public.delivery_tracking` | `tracking_select_participant` | SELECT | Fora do complemento: área não delegada a finance.view |
| `public.districts` | `districts_admin_write` | ALL | Fora do complemento: área não delegada a finance.view |
| `public.exchange_rates` | `exchange_rates_admin_write` | ALL | Incluída no complemento |
| `public.global_notifications` | `globals_admin_write` | ALL | Fora do complemento: área não delegada a finance.view |
| `public.learning_videos` | `learning_videos_admin_delete` | DELETE | Fora do complemento: área não delegada a finance.view |
| `public.learning_videos` | `learning_videos_admin_insert` | INSERT | Fora do complemento: área não delegada a finance.view |
| `public.learning_videos` | `learning_videos_admin_read` | SELECT | Fora do complemento: área não delegada a finance.view |
| `public.learning_videos` | `learning_videos_admin_update` | UPDATE | Fora do complemento: área não delegada a finance.view |
| `public.live_cameras` | `live_cameras_owner_delete` | DELETE | Fora do complemento: área não delegada a finance.view |
| `public.live_cameras` | `live_cameras_owner_insert` | INSERT | Fora do complemento: área não delegada a finance.view |
| `public.live_cameras` | `live_cameras_owner_select` | SELECT | Fora do complemento: área não delegada a finance.view |
| `public.live_cameras` | `live_cameras_owner_update` | UPDATE | Fora do complemento: área não delegada a finance.view |
| `public.live_events` | `Store owners read own live events` | SELECT | Fora do complemento: área não delegada a finance.view |
| `public.live_messages` | `live_messages_select_owner` | SELECT | Fora do complemento: área não delegada a finance.view |
| `public.live_viewers` | `live_viewers_select_scoped` | SELECT | Fora do complemento: área não delegada a finance.view |
| `public.municipalities` | `municipalities_admin_write` | ALL | Fora do complemento: área não delegada a finance.view |
| `storage.objects` | `learning_videos_obj_admin_delete` | DELETE | Fora do complemento: área não delegada a finance.view |
| `storage.objects` | `learning_videos_obj_admin_insert` | INSERT | Fora do complemento: área não delegada a finance.view |
| `storage.objects` | `learning_videos_obj_admin_read` | SELECT | Fora do complemento: área não delegada a finance.view |
| `storage.objects` | `property_images_delete_owner` | DELETE | Fora do complemento: área não delegada a finance.view |
| `storage.objects` | `property_images_update_owner` | UPDATE | Fora do complemento: área não delegada a finance.view |
| `storage.objects` | `subscription_proofs_delete_owner` | DELETE | Incluída no complemento |
| `storage.objects` | `subscription_proofs_owner_select` | SELECT | Incluída no complemento |
| `public.order_items` | `order_items_select` | SELECT | Incluída no complemento |
| `public.orders` | `orders_select_customer_or_seller` | SELECT | Incluída no complemento |
| `public.orders` | `orders_update_seller_or_admin` | UPDATE | Incluída no complemento |
| `public.payment_methods` | `payment_methods_admin_write` | ALL | Incluída no complemento |
| `public.product_videos` | `product_videos_select_public` | SELECT | Fora do complemento: área não delegada a finance.view |
| `public.products` | `products_select_public_or_owner` | SELECT | Fora do complemento: área não delegada a finance.view |
| `public.products` | `products_update_owner_or_admin` | UPDATE | Fora do complemento: área não delegada a finance.view |
| `public.profiles` | `profiles_select_own` | SELECT | Fora do complemento: área não delegada a finance.view |
| `public.properties` | `properties_select_public` | SELECT | Fora do complemento: área não delegada a finance.view |
| `public.properties` | `properties_update_owner_or_admin` | UPDATE | Fora do complemento: área não delegada a finance.view |
| `public.property_visit_requests` | `visits_select_participant` | SELECT | Fora do complemento: área não delegada a finance.view |
| `public.property_visit_requests` | `visits_update_agency_or_admin` | UPDATE | Fora do complemento: área não delegada a finance.view |
| `public.real_estate_agencies` | `agencies_select_public` | SELECT | Fora do complemento: área não delegada a finance.view |
| `public.real_estate_agencies` | `agencies_update_own_or_admin` | UPDATE | Fora do complemento: área não delegada a finance.view |
| `public.real_estate_agency_private` | `agency_private_select_owner_admin` | SELECT | Incluída no complemento |
| `public.real_estate_agency_private` | `agency_private_update_owner_admin` | UPDATE | Incluída no complemento |
| `public.security_audit_log` | `admins read security audit log` | SELECT | Fora do complemento: área não delegada a finance.view |
| `public.security_config_snapshots` | `scs_admin_read` | SELECT | Fora do complemento: área não delegada a finance.view |
| `public.service_requirements` | `sr_admin_all` | ALL | Fora do complemento: área não delegada a finance.view |
| `public.service_submissions` | `ss_owner_select` | SELECT | Fora do complemento: área não delegada a finance.view |
| `public.signup_campaign_config` | `scc_admin_write` | UPDATE | Fora do complemento: área não delegada a finance.view |
| `public.store_private` | `store_private_owner_or_admin_select` | SELECT | Incluída no complemento |
| `public.store_private` | `store_private_owner_update` | UPDATE | Incluída no complemento |
| `public.store_signup_fees` | `ssf_owner_select` | SELECT | Incluída no complemento |
| `public.store_subscriptions` | `store_subs_select_owner_or_admin` | SELECT | Incluída no complemento |
| `public.stores` | `stores_select_active_public` | SELECT | Fora do complemento: área não delegada a finance.view |
| `public.stores` | `stores_update_own_or_admin` | UPDATE | Fora do complemento: área não delegada a finance.view |
| `public.subscription_history` | `history_owner_read` | SELECT | Incluída no complemento |
| `public.subscription_logs` | `sub_logs_admin_read` | SELECT | Incluída no complemento |
| `public.subscription_notifications` | `sub_notif_owner_read` | SELECT | Incluída no complemento |
| `public.subscription_plans` | `plans_admin_manage` | ALL | Incluída no complemento |
| `public.user_roles` | `user_roles_admin_delete_non_admin` | DELETE | Fora do complemento: área não delegada a finance.view |
| `public.user_roles` | `user_roles_admin_insert_non_admin` | INSERT | Fora do complemento: área não delegada a finance.view |
| `public.user_roles` | `user_roles_admin_select` | SELECT | Fora do complemento: área não delegada a finance.view |
| `public.user_roles` | `user_roles_select_own` | SELECT | Fora do complemento: área não delegada a finance.view |

## Apêndice C — objetos propostos

- 11 funções existentes substituídas por definições completas (nenhuma nova função).
- 21 políticas alteradas; a política ALL de avisos é substituída por uma por comando, sem duplicação.
- UPDATE de estado/valor/evidência retirado das três tabelas; atualização de método/comprovativo preservada onde o titular já podia editar.
- EXECUTE de seis funções de gatilho retirado dos papéis públicos; gatilhos existentes mantidos.
- Nenhuma tabela, cargo, carteira, sistema de permissões ou gatilho paralelo criado.
