# Roadmap

- [x] Complemento financeiro: levantamento das regras restantes e das leituras excluídas; SQL completo e relatório preparados em docs/finance/complemento-permissoes-financeiras-proposta.{sql,md}, sem aplicar; análise de sintaxe apenas.
- [ ] Complemento financeiro: aprovação expressa do SQL/ajustes de interface; ensaios isolados, aplicação e validação só depois da aprovação. Não publicar nem alterar dados financeiros reais.

- [x] 24/12: Painel de gestão e barra lateral mostram Financeiro/Beneficiários/Auditoria/Métricas só com finance.view, Limites com limits.read|review, Equipa com team.read; entrada do Perfil renomeada «Consulta de beneficiários». Compila; não verificado no navegador com sessão de gestor.
- [x] Blocos A e B: autorização expressa recebida; 0032 aplicada em Lovable Cloud; 16 RPCs e políticas previstas confirmadas; contagens financeiras preservadas (auditoria 33, subscrições 3, limites 10.000/200.000 AOA). 53/53 testes isolados e navegador com conta comum recusada; Financeiro/Subscrições abrem pela permissão finance.view; build OK. Não publicado.
- [ ] Bloco B: guardas antigas em subscrições/taxas de live ainda exigem admin; leituras diretas dessas tabelas, pedidos e dados privados de lojas ficaram fora do SQL aprovado. Correções adicionais esperam proposta SQL completa e nova autorização. Relatório: docs/finance/resultado-separacao-financeira.md.
- [ ] Validar no navegador Gestor Geral e colaborador financeiro real; sessões apropriadas e atribuição revista por segunda pessoa não disponíveis. Métricas: alinhamento da entrada com exclusividade do Gestor Geral permanece pendente.

- [x] Etapa A: 0031 aplicada (apenas support_is_agent/support_notify_agents); navegação e seleção support.manage ajustadas; 90/90 testes isolados + 7/7 de validação; navegador confirma recusa de conta sem autorização e perfil preservado. Nenhum módulo financeiro alterado; não publicado.
- [ ] Etapa A: confirmar no navegador o Gestor Geral e um agente real autorizado; sessão disponível pertence a uma conta sem permissão e não existem membros atribuídos. Aprovação de novas funções continua dependente do segundo revisor.
- [x] Menus repetidos (22/12): Perfil sem Endereços/Contactar/Moeda; Configurações sem Compras/Favoritos/atalhos de lojista/atalhos de gestão; Painel de gestão ganhou Vídeos de ajuda e deixou de repetir a lista de lojas pendentes/ativas. Verificado no navegador sem sessão; falta ver com sessão de gestor.
- [x] Decisão 21/12: manter a segunda pessoa na revisão de funções/permissões; não alterar o mecanismo existente.

- [x] Fase 1 (18/12): testes isolados do atendimento e do chat executados, 57/57; seis defeitos reproduzidos e corrigidos só no ensaio; relatório final entregue.
- [x] Fase 1 (18–19/12): correções aplicadas na base real (0029) e corrigidas (0030: sem permissão de alterar participantes da conversa, sem aviso duplicado com loja offline); painel de atendimento e campanhas do CRM ajustados; 62/62 testes isolados.
- [ ] Fase 1: confirmar no navegador com contas reais (tema sem 403, chat entre duas contas, painel de atendimento); tipo de letra bloqueado pela CSP; lint. Não publicado.

- [x] Pedido 07/12 16:16: restaurar verde/branco nos fundos de marca, destaques e navegação ativa; preservar botões, textos e funcionalidades; verificar computador e telemóvel em ambos os temas.

- [x] Pedido 07/12 visual: nova paleta azul-marinho/violeta, navegação lateral no computador, tema claro/escuro/automático guardado por conta, Centro de Aprendizagem (/aprender) e gestão de vídeos (/admin/aprendizagem), fotografia do produto com pré-visualização/validação/remoção. Estilo das referências aplicado a todos os ecrãs.
- [ ] Visual: reformulação página a página dos painéis (lojista, gestão, finanças) com banner de boas-vindas, atividade recente e ações rápidas; testar gestão de vídeos e envio de fotografia com sessão de admin/lojista real.

- [x] Pedido 07/12 métricas reais: painel /admin/metricas ligado à base (0023/0024), só leitura e só Gestor Geral; totais conferidos com a origem; 20 testes isolados + 5 de regras aprovados; computador/telemóvel verificados.
- [ ] Métricas: indicadores comerciais, logística, afiliados e levantamentos estão a zero porque ainda não existem operações reais; valores pagos aguardam confirmação bancária oficial. Publicação solicitada às 14:3x UTC; aguarda confirmação.

- [x] Pedido 07/12 Conjunto 3: migrações 0020/0021 aplicadas, consulta e auditoria reais no painel; 29 testes SQL isolados e 15 validações/regressões aprovados; Gestor Geral e recusa sem permissão verificados, computador/telemóvel sem overflow; publicação solicitada e relatório consolidado entregue.

- [x] Pedido 07/12: M2, M1 e separação de leitura aplicados (0017–0019); painel funcional e /convite ligados; 74 testes M2 e 20 testes conjuntos aprovados em bases descartáveis; Gestor Geral e recusa sem permissão verificados no navegador; 10.000/200.000 AOA inalterados, sem membros, convites ou propostas fictícias.
- [ ] Convites reais: aguardam indicação das pessoas para revisor inicial de equipa e aprovador exclusivo de limites; nenhum email real foi enviado nem aceite nesta validação.
- [x] Pedido 06/12: M2 consolidado ensaiado exclusivamente em PostgreSQL local descartável; 47 testes PostgreSQL e 26 verificações estáticas aprovados após correção; sem M1, produção ou email real.

- [x] Pedido 04/12 retomado: M2 completo corrigido e relatório entregue para revisão; bootstrap de equipa sem aprovador prévio, identidade vinculada, tokens internos, supressão de emails e auditoria preservada. 29 verificações de conteúdo aprovadas; sintaxe de 68 instruções e 15 definições analisada sem executar SQL. 16 testes de integração NÃO executados. Nenhum SQL/dado real alterado.
- [x] M2 corrigido: revisão/autorização expressa e ensaio descartável concluídos; página /convite e painel integrados; primeiro revisor e aprovador de limites continuam por indicar.
- [x] Compatibilidade M1: INSERT de service_role na auditoria preservado, escritores existentes não substituídos; M1 aplicado depois do M2 e ensaiado em conjunto.
- [x] Pedido 01/12: SQL final M1/M2 e contenção de planos preparados sem aplicar; dupla autorização restrita, convites exclusivos, propostas imutáveis e cálculos por categoria preservados; 19 testes M1/M2/planos e 15 de Checkout aprovados; relatório em docs/finance/relatorio-final-m1-m2-checkout-2026-12-03.md. Nenhum dado real ou pagamento alterado.
- [ ] Aprovador independente: fica sem atribuição automática e será adicionado manualmente pelo utilizador. Manter apenas o email do Gestor Geral `antoniogarciagarcia375@gmail.com`; alterações de limites continuam bloqueadas até existir outra pessoa verificada, e o Gestor Geral nunca aprova as próprias propostas.

- [x] Conjunto 2: migrações 0015/0016 aplicadas sobre pedidos existentes; destinos imutáveis, estados e respostas reais ligados às carteiras/histórico/gestor; 26 testes PostgreSQL com o SQL aplicado, 3 testes de apresentação e 9 testes internos bancários aprovados; carteira autenticada e recusa por saldo zero verificadas em desktop/mobile, sem pedidos fictícios na base partilhada.
- [ ] Conjunto 2: validar operações visíveis no painel com sessão de gestor e pedido real financiado; a sessão disponibilizada não tem admin e os pedidos existentes são zero. Transferência/estado Pago aguardam confirmação autenticada e integração oficial do banco; nenhum teste bancário oficial declarado aprovado.

- [ ] Pedido 23/11: limitar larguras de formulários/perfil/carrinho/painel, organizar Live horizontal no desktop e verificar Painel autenticado/recomendados vazios em desktop e mobile, sem alterar operações.

- [ ] Pedido 21/11: corrigir identidade para BI obrigatório e único e NIF empresarial opcional/partilhável; preservar NIF antigos, lojas e permissões; aplicar e validar os três cenários sem alterar finanças.

- [x] Pedido 16/11: instrumentar criação, início confirmado, falhas e encerramento de Lives nos fluxos existentes; mostrar conexão/reconexão e vídeo instável a lojistas e espectadores; catálogo de quatro eventos válido, 34 testes e interface autenticada verificados; evidências em docs/live-validation-17-11-2026.md.
- [ ] Pedido 16/11: validar vídeo recebido/reconexão real e receção dos eventos no coletor; ligação real terminou em timeout neste ensaio, nenhum início simulado. Coletor exige utilização da versão atual fora de localhost.
- [x] Pedido 15/11 prioritário: libertar Lives gratuitas e ilimitadas para lojas retail, mantendo subscrições exclusivamente para serviços; validações implementadas e criação autenticada retail confirmada; testes de categoria aprovados e relatório entregue.
- [ ] Pedido 15/11: restantes sessões reais de serviços e vídeo recebido aguardam contas adequadas e ligação funcional ao serviço; testes de lógica não equivalem a estas sessões.
- [x] Pedido 14/11 Fase 1: relatório e SQL em docs/finance/fase1-*; nada aplicado.
- [ ] Fase 1: aplicar conjuntos 1–4 após autorização expressa de cada um.

- [x] Pedido 11/11: corrigir proposta M2/team.approve, convites sem conta e identidade exclusiva de Gestor 1 nos RPCs; rever envio/tokens e preparar SQL integral/diff para nova revisão; nenhuma migração executada.
- [ ] Pedido 11/11: executar apenas após nova aprovação do SQL atualizado e autorização de retoma; adaptar envio existente para destinatário validado por Gestor 1, sem usar helper genérico nem anunciar entrega com base em fila.
- [x] Pedido 10/11: concluir reversão de contenção preservando dados/histórico e preparar apresentação integral de M2 e M1 para aprovação expressa, sem executar SQL; inventário anterior recuperado por leitura porque o ficheiro não persistiu.
- [ ] Pedido 10/11: após aprovação expressa, aplicar M2 → M1 e ligar convites/email, /convite, membros/permissões, edição de limites e histórico às áreas existentes; validar sem criar outra área de testes.

- [x] Pedido 08/11: identificar causa dos bloqueios de equipa/limites; controlos desativados no código, SQL de ativação não aplicado, não há aprovação Lovable nem dependência bancária para estes módulos.
- [ ] Pedido 08/11: preparar SQL completo revisto para equipa, funções configuráveis, permissões granulares e limites sobre estruturas existentes; apresentar e obter aprovação expressa antes de aplicar.
- [ ] Pedido 08/11: após autorização, ensaiar isoladamente e integrar convites enviados por email, aceitação, edição/suspensão/revogação, limites e auditoria nas operações reais; validar os fluxos autenticados sem dados financeiros fictícios na base partilhada.

- [x] Pedido 07/11 22:32: eliminar pagamento na entrega do checkout e exigir seleção explícita entre seis métodos digitais, com validação autenticada e sem referências fictícias.
- [ ] Pedido 07/11 22:32: bloquear também chamadas diretas à base: SQL completo em docs/finance/checkout-digital-only-review.sql aguarda aprovação expressa e ensaio isolado.
- [ ] Pedido 07/11 22:32: iniciar os seis fluxos nativos reais e notificações: nenhum adaptador de checkout ativo ou credencial existente; aguarda contratos oficiais, credenciais e homologação dos fornecedores.

- [x] Pedido 07/11 14:39: proposta completa de vínculo entregador/empresa e titularidade de ganhos/saques em docs/finance/proposta-entregadores-empresa.md; não aplicada, SQL de implementação e aprovação ainda necessários.
- [x] Pedido 07/11 14:39: método de pagamento removido do retorno courier na base principal pela migration 0008; caminhos alternativos inspecionados, testes PostgreSQL locais antes/depois. Sem mudanças financeiras.

- [x] Pedido 07/11: acrescentar áreas de consulta administrativa de equipa e limites/histórico; recusa verificada na conta customer. Leitura numa conta admin ainda requer sessão dessa conta; escrita desativada.
- [x] Rever convite por token vinculado à identidade no SQL M2 v4, incluindo cancelamento e hash fora da auditoria; sem aplicar na base partilhada, aguarda aprovação e ensaio.
- [ ] Ativar equipa/edição de limites: bloqueado por aprovação do SQL completo revisto e integração indivisível de permissões/RPCs/RLS.
- [x] Preparar contrato interno de identidade bancária e checklist oficial sem inventar protocolo; 9 testes unitários internos OK, nenhum teste bancário PASS.
- [ ] Implementar assinatura/confirmação Banco Atlântico: aguarda documentação e credenciais oficiais.
- [ ] Ensaio de levantamento fictício: base própria confirmada no rascunho; execução deve ocorrer no chat isolado após instalação aprovada, ferramentas atuais apontam para base principal.
- [ ] Publicar metadados Live Teká: suspenso pelo utilizador para revisão dos acessos; diagnóstico em docs/finance/entrega-07-11-2026.md. Google depende de nova indexação.

- [x] Atualizar metadados de todas as páginas para a marca oficial e imagem de partilha verde com logótipo existente; preservar domínio e funcionalidades. Verificado SSR/navegador; publicação não solicitada.

- [x] Inventariar equivalentes e apresentar plano/SQL v3 limitado sobre withdrawal_limits, autenticação/papéis e histórico existentes; não aplicar.
- [x] Retirar da proposta ativa os mecanismos financeiros v2 paralelos e arquivar referência/matriz; preservar dados e Angola 10.000/200.000 AOA.
- [ ] Integrar UI, permissões granulares, soma diária conjunta e corrigir incompatibilidades de liquidação existentes; bloqueado por revisão/autorização do SQL e ensaio isolado ainda não autorizado.
- [ ] Implementar adaptador interno Banco Atlântico sobre os fluxos existentes; bloqueado por protocolo/documentação/credenciais oficiais. Nenhum pagamento ativado, 55 testes PENDENTES.

- [x] Corrigir os três documentos de proposta M1/M2: fundação dormente, dependências/owner, RBAC, quota conjunta privada, mercados, histórico e contrato de cutover/repli; sem executar SQL ou alterar funcionalidades. Integração financeira completa não incluída nem autorizada.
- [x] Consolidar matriz dos 12 testes financeiros/bancários e 43 cenários adicionais; todos os 55 testes e reversão permanecem PENDENTES, exigem ambiente isolado e integração oficial quando aplicável.

- [x] Concluir proposta completa e aditiva da Migration B, com estados terminais, identidade bancária conjunta, idempotência, auditoria de saldos e permissões; somente revisão, sem aplicar nem modificar dados.
- [x] Preparar riscos, evidências de inspeção e matriz dos 12 testes obrigatórios; todos PENDENTES, sem execução financeira.
- [ ] Aplicar Migration B somente após nova autorização expressa; proposta não pronta para produção, concorrência e integração oficial por validar.
- [x] Concluir scan aprofundado iniciado em 07/11/2026: 1 aviso sobre token de cancelamento de emails nos logs; documentado sem alterar código.

- [x] Rever migrations 0005/0006 e funções financeiras ativas sem criar saldos ou pagamentos.
- [x] Preparar SQL completo das quatro correções e revisão independente sem aplicar; aguardar autorização.
- [ ] Aplicar conjuntamente as quatro correções e o mínimo, verificar permissões/RLS/painel; SQL autorizado, mas tentativa integralmente revertida: o executor não pode revogar a pertença concedida por supabase_admin. Requer executor privilegiado da plataforma; não baixar isolamento nem aplicar correções parciais.
- [x] Preparar SQL revisto com mínimo de 10.000 Kz para lojistas/afiliados/entregadores e limpeza explícita de pertenças da role; apresentar para autorização antes de aplicar.
- [ ] Após aplicação bem-sucedida, refletir o mínimo nos botões e testar recusas sem criar dinheiro no ambiente partilhado; bloqueado pela permissão da migration.
- [ ] Validar saques com saldo fictício de 50.000 Kz exclusivamente num ambiente de teste isolado; nunca na base partilhada de produção/pré-visualização.
- [ ] Validar concorrência, total diário e duplicação com saldo/transações reais ou ambiente oficial; bloqueado por ausência desses dados.
- [x] Proposta de schema `test_env`/painel financeiro paralelo retirada do âmbito; reutilizar apenas ambiente isolado independente, sem aceitar alterações automaticamente no projeto real.
- [ ] Após o sandbox validado, aplicar as correções equivalentes ao sistema real (funções public.*) — aguarda autorização explícita do utilizador.

- [x] Transformar o ecrã público da LIVE numa experiência vertical em ecrã completo.
- [x] Sobrepor dados reais da loja, estado, audiência e ações sociais.
- [x] Manter comentários Realtime e campo de mensagem sobre o vídeo.
- [x] Apresentar produtos reais e ligar compra ao carrinho/checkout existente.
- [x] Ligar o botão Acompanhar à relação persistente do utilizador com a loja.
- [x] Validar ações e apresentação em dois tamanhos Android.
- [x] Restaurar no menu lateral todos os comandos de transmissão, câmara, microfone, câmaras externas/CCTV e estado.
- [x] Remover textos/botões grandes no centro do vídeo do estúdio.
- [x] Corrigir o erro de RLS ao enviar mensagens em `live_messages` (lojista dono da live).
- [x] Corrigir o chat do estúdio: sem texto vazio sobre o vídeo, caixa fixa em baixo, texto digitado branco.

- [x] Pedido 07/12 alertas bancários: migração 0022 aplicada; 24 testes PostgreSQL descartáveis + 9 verificações/regressões aprovados; cinco consultas reais justificadas geraram dois alertas/notificações; Gestor Geral, recusa de outra identidade e telemóvel verificados, sem movimentos financeiros. Relatório consolidado entregue.
- [x] Publicação dos alertas: conclusão confirmada pela plataforma às 13:21 UTC de 07/12; pacote atualizado publicado no domínio oficial.

- [x] Pedido 12/12 retomado em 13/12: Centro de Comunicação administrativo concluído sobre support_tickets/RPCs existentes; navegação, notificações e identificação/leitura do chat ligados; 7 testes unitários e fluxo real com conta descartável aprovados (criação, resposta Live Teká, não lida, leitura, estado, histórico e revogação), computador/telemóvel sem overflow. Solicitação LT-A55DDCDF encerrada; nenhum dado financeiro alterado.
- [ ] Pedido 12/12: serviços existentes por tipo de utilizador mantidos; em 13/12 o utilizador escolheu um ambiente independente completo e foi criado o rascunho `drft_01m9pyxbtwexnbpgv9bca8a5qv`, com base de teste separada em preparação. A demonstração e os seus testes continuam no chat desse rascunho, sem dados da produção nem pagamentos simulados apresentados como reais.
