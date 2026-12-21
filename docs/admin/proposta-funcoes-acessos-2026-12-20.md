# Live Teká — Painéis, funções e controlo de acesso

Data da proposta: 20/12/2026. Atualização: 21/12/2026. **Etapa A autorizada e aplicada** (0031); Etapa B permanece proposta. "Ajuda e Suporte" retirado do Perfil; restantes menus aguardam os ajustes pedidos pelo utilizador.

## 1. Estrutura atual (lida no código e na base real)

- Equipa: `staff_roles`, `staff_members`, `staff_invitations`, `staff_change_requests`; decisão em `staff_can()`; histórico em `financial_audit_log`. Hoje: 0 membros, 0 convites, 2 funções-modelo, 1 conta com papel `admin` (Gestor Geral).
- Categorias aceites por `staff_permissions_valid`: `contabilista`, `financeiro`, `gestor`, `aprovador_limites`.
- Permissões existentes: `finance.*` (6), `limits.*` (3), `team.*` (3), `support.manage`.
- `staff_can()` não dá nada a um administrador genérico: fora da equipa, só o Gestor Geral (identidade protegida) recebe permissões, e `support.manage` não está nessa lista.

## 2. Problemas encontrados

| # | Problema | Evidência |
|---|---|---|
| P1 | Qualquer conta com papel `admin` entra no Centro de Comunicação | `support_is_agent()` = `has_role(admin) OR staff_can('support.manage')` |
| P2 | Avisos de novos pedidos de atendimento vão para todos os `admin` | `support_notify_agents()` seleciona `user_roles.role='admin'` |
| P3 | `support.manage` só é válido na categoria `gestor`, que também traz permissões de equipa; não existe categoria de atendimento | `staff_permissions_valid` |
| P4 | O painel de Equipa não oferece `support.manage` (nem rótulo nem caixa de seleção) | `src/lib/staff-permissions.ts` |
| P5 | Não existem permissões operacionais nem comerciais; essas áreas (lojas, imobiliárias, tarifário, subscrições, CRM, vídeos) dependem só do papel `admin` em cerca de 75 políticas | `pg_policies` |
| P6 | Painel de gestão, barra lateral e Configurações mostram todas as áreas a qualquer `admin`, sem olhar para as permissões | `admin-dashboard.tsx`, `AppShell.tsx`, `SettingsSheet.tsx` |
| P7 | O sininho mostra avisos administrativos (`admin_notifications`) a qualquer `admin` | `NotificationBell.tsx` |

Mensagens dos utilizadores: os pedidos de atendimento ficam em `support_tickets` com uma de seis categorias e só abrem no Centro de Comunicação. `admin_notifications` contém apenas `subscription.requested` e `store.created` — nenhuma mensagem de utilizador. O chat cliente/loja é privado e avisa apenas a outra parte.

Perfil, dados pessoais e senha: `/editar-perfil` e `/seguranca` estão disponíveis a qualquer conta autenticada. Não testado com uma conta de equipa (não existe nenhuma).

## 3. Duplicações de menus

| Funcionalidade | Onde aparece hoje | Localização principal proposta | Estado |
|---|---|---|---|
| Ajuda e Suporte | Perfil, Configurações | Configurações | **Feito** |
| Contactar o Live Teká | Perfil, Configurações, barra lateral | Configurações (+ barra lateral no computador) | Proposto: retirar do Perfil |
| Endereços | Perfil, Configurações | Configurações › Minha conta | Proposto: retirar do Perfil |
| Minhas compras / Favoritos | Perfil, Configurações | Perfil | Proposto: retirar de Configurações |
| Moeda | Perfil, Configurações (Idioma, região e moeda) | Configurações | Proposto: retirar do Perfil |
| Minha loja / Meus produtos / Pedidos recebidos / Financeiro e saques | 4 linhas em Configurações, todas para o mesmo ecrã; também no Perfil e na barra lateral | Perfil › Painel do lojista | Proposto: uma só linha |
| Painel da transportadora / Minhas entregas | Perfil (2 linhas), barra lateral | Manter as duas no Perfil (ecrãs diferentes) | Sem alteração |
| Afiliados | Configurações, barra lateral | Configurações | Sem alteração (barra lateral é a navegação do computador) |
| Mensagens | Configurações, barra lateral | Configurações | Sem alteração |
| Centro de Comunicação | Painel de gestão, barra lateral, Configurações | Painel de gestão (+ barra lateral) | Proposto: retirar de Configurações |
| Aprovar CRM Premium / Vídeos de ajuda | Painel de gestão ou barra lateral, Configurações | Painel de gestão | Proposto: retirar de Configurações |
| Consulta financeira e beneficiários | Perfil, Painel de gestão | Painel de gestão | Proposto: manter no Perfil só para quem não vê o Painel de gestão |
| Auditoria e Beneficiários | ícone repetido (carteira) no Painel de gestão | — | Só aparência |

## 4. Proposta — Etapa A (atendimento exclusivo; mínima)

Sem tabelas novas. Substitui duas funções existentes, mantendo assinatura e permissões de execução.

```sql
-- A1. Só o Gestor Geral (identidade protegida) ou quem tem support.manage ativo.
CREATE OR REPLACE FUNCTION public.support_is_agent()
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
 SELECT auth.uid() IS NOT NULL
  AND (public.staff_inviter_valid(auth.uid()) OR public.staff_can('support.manage'))
$$;

-- A2. Avisos de atendimento só para as mesmas pessoas.
CREATE OR REPLACE FUNCTION public.support_notify_agents(p_ticket uuid, p_kind text, p_title text, p_body text)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
 INSERT INTO public.user_notifications(user_id, kind, title, body, url, ref_id)
 SELECT recipients.user_id, p_kind, p_title, p_body, '/admin/comunicacao?t=' || p_ticket::text, p_ticket
 FROM (
  SELECT ur.user_id FROM public.user_roles ur
  WHERE ur.role='admin' AND public.staff_inviter_valid(ur.user_id)
  UNION
  SELECT m.user_id FROM public.staff_members m
  JOIN public.staff_roles r ON r.id=m.role_id
  JOIN auth.users u ON u.id=m.user_id AND u.email_confirmed_at IS NOT NULL
  WHERE m.status='active' AND r.category='gestor'
   AND m.permissions @> ARRAY['support.manage']::text[]
   AND m.permissions <@ r.permissions
   AND public.staff_permissions_valid(m.permissions,r.category)
 ) recipients
 WHERE recipients.user_id IS DISTINCT FROM auth.uid();
END $$;
```

Efeito: as três políticas de leitura e as RPCs `support_agent_reply`, `support_agent_update`, `support_agent_assignments` já chamam `support_is_agent()`, por isso passam a recusar administradores sem autorização. Titulares continuam a ler os próprios pedidos. Nenhum objeto financeiro é tocado. Reversão: repor as duas definições anteriores (guardadas nas migrations 0028–0030).

Interface na mesma etapa: acrescentar `support.manage` ao painel de Equipa (rótulo e seleção) e mostrar o Centro de Comunicação só a quem `support_is_agent()` aceita.

## 5. Proposta — Etapa B (funções por área; estrutural, requer decisões)

1. Novas categorias em `staff_permissions_valid`: `operacional`, `comercial`, `atendimento` (mantendo as quatro atuais).
2. Novas permissões explícitas, verificadas por `staff_can()`:
   - Atendimento: `support.read` (consultar), `support.reply` (responder e mudar estado), `support.manage` (atribuir responsáveis e gerir a equipa de atendimento).
   - Operacional: `operations.stores.review`, `operations.agencies.review`, `operations.delivery.manage`, `operations.orders.view`.
   - Comercial: `commercial.subscriptions.view`, `commercial.crm.review`, `commercial.learning.manage`, `commercial.metrics.view`.
3. Trocar, área a área, `has_role(admin)` por «Gestor Geral ou permissão da área» nas políticas e RPCs dessas áreas (lojas, imobiliárias, tarifário, subscrições, CRM, vídeos). As políticas financeiras ficam como estão.
4. Painel de gestão, barra lateral e sininho passam a mostrar apenas as áreas cujas permissões o servidor confirma.
5. Histórico: continua em `financial_audit_log` (recursos `staff_members`/`staff_roles`), como hoje.

Pontos que dependem de decisão:
- **Decisão do utilizador, 21/12: manter a segunda pessoa na revisão de funções e permissões.** Não foi alterada a regra existente; a atribuição de novas funções continua dependente de um revisor.
- Convites continuam exclusivos do Gestor Geral (regra existente).
- Um «administrador» que não seja o Gestor Geral deixa de ter acesso geral: implica rever as ~75 políticas baseadas no papel `admin`. Hoje só existe uma conta com esse papel.

## 6. Cenários de teste

| # | Cenário | Estado |
|---|---|---|
| 1–9, 11 | Acessos por função, revogação, administrador sem permissões | **Não executados** — dependem das Etapas A/B |
| 10 | Ajuda e Suporte só em Configurações | Ver resultado na resposta |


## 7. Resultado da Etapa A — 21/12/2026

- Aplicada `0031_exclusive_support_stage_a.sql` com exatamente as duas definições da Etapa A; definições e permissões de execução conferidas na base real. As políticas existentes e as operações de atendimento continuam a usar `support_is_agent()`.
- Centro de Comunicação escondido no painel, barra lateral e Configurações quando essa autorização é recusada. Permissão `support.manage` adicionada à seleção da categoria existente `gestor`; selecionar não concede acesso nem dispensa a revisão independente.
- PostgreSQL local descartável (socket Unix, ambiente limpo): **90/90** verificações, das quais **28** cobrem o estado com Etapa A. Incluem Gestor Geral sem support.manage, admin genérico recusado, agentes ativos, suspensão/revogação mesmo com papel admin, retirada de permissão, destinatários de avisos, exclusão do remetente e preservação dos fluxos do titular/chat.
- Validação das solicitações: **7/7** testes.
- Navegador, sessão real sem permissão: endereço direto mostra «Acesso reservado», sem entrada de atendimento na barra lateral ou Configurações; regresso ao próprio Perfil preservado. O primeiro ensaio usou um localizador incorreto (link em vez de botão) no Perfil; corrigido e ensaio completo aprovado.
- Gestor Geral e agente autorizado no navegador: **pendentes** de sessões adequadas; não substituídos por resultados fictícios. Nenhum utilizador, membro ou convite criado.
- Compilação: `build OK` após as alterações. Revisão independente: sem achados funcionais; lint existente não está limpo.
- Nenhum pacote atualizado nesta etapa. Nenhuma publicação. Nenhuma função financeira ou regra de revisão independente alterada.
- Restantes menus: utilizador pediu ajustes antes da remoção; nenhuma dessas entradas foi retirada.
