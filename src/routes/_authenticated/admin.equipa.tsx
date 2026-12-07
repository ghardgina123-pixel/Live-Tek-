import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, History, Loader2, Pencil, ShieldCheck, UserPlus, Users, X } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { PanelErrorBoundary } from "@/components/PanelErrorBoundary";
import { ManagementHeader } from "@/components/ManagementHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { brandMeta } from "@/lib/brand-meta";
import { managementOverviewOptions } from "@/lib/admin-management.queries";
import {
  inviteStaff,
  requestStaffChange,
  reviewStaffChange,
  revokeStaffInvitation,
  setStaffStatus,
  type StaffMember,
  type StaffRole,
} from "@/lib/admin-management.functions";
import { CATEGORY_LABELS, CATEGORY_PERMISSIONS, STATUS_LABELS, permissionLabel } from "@/lib/staff-permissions";

export const Route = createFileRoute("/_authenticated/admin/equipa")({
  head: () => ({ meta: brandMeta([{ title: "Gestão de Equipa — Live Teká" }, { name: "description", content: "Funções, convites, membros, permissões e revisões independentes da equipa Live Teká." }]) }),
  loader: ({ context }) => context.queryClient.ensureQueryData(managementOverviewOptions()),
  component: TeamManagement,
  errorComponent: PanelErrorBoundary,
});

const date = (value: string | null) => value ? new Date(value).toLocaleString("pt-AO", { timeZone: "Africa/Luanda" }) : "—";
const statusLabel = (status: string) => STATUS_LABELS[status] ?? status;

function TeamManagement() {
  const { data, refetch, isFetching } = useSuspenseQuery(managementOverviewOptions());
  const review = useServerFn(reviewStaffChange);
  const changeStatus = useServerFn(setStaffStatus);
  const revokeInvitation = useServerFn(revokeStaffInvitation);
  const [creatingRole, setCreatingRole] = useState(false);
  const [editingRole, setEditingRole] = useState<StaffRole | null>(null);
  const [editingMember, setEditingMember] = useState<StaffMember | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const refresh = async () => { await refetch(); };
  const roleName = (id: string) => data.roles.find((role) => role.id === id)?.name ?? "Função removida";
  const memberEmail = (userId: string) => data.invitations.find((invite) => invite.accepted_by === userId)?.email ?? null;
  const teamChanges = data.changes.filter((change) => change.operation !== "limits.change");
  const teamHistory = data.history.filter((entry) => entry.resource === "staff_members" || entry.resource === "staff_roles");

  if (!data.canTeamRead) return <AppShell><main className="mx-auto flex min-h-[60vh] w-full max-w-md flex-col items-center justify-center px-5 text-center"><ShieldCheck className="mb-4 text-primary" size={36} /><h1 className="text-xl font-semibold">Acesso reservado</h1><p className="mt-2 text-sm text-muted-foreground">A sua conta não tem a permissão de consulta da equipa.</p><Button asChild className="mt-5"><Link to="/perfil">Voltar ao perfil</Link></Button></main></AppShell>;

  const decide = async (id: string, approve: boolean) => {
    const reason = window.prompt(approve ? "Motivo da aprovação:" : "Motivo da rejeição:", "");
    if (!reason || reason.trim().length < 3) return;
    setBusy(id);
    try {
      const result = await review({ data: { id, approve, reason } });
      if (result["ok"] !== true) throw new Error("A revisão não foi confirmada.");
      toast.success(approve ? "Proposta aprovada e aplicada." : "Proposta rejeitada.");
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível rever a proposta.");
    } finally { setBusy(null); }
  };

  const updateStatus = async (member: StaffMember, status: "active" | "suspended" | "revoked") => {
    const reason = window.prompt(`Motivo para marcar como ${statusLabel(status).toLowerCase()}:`, "");
    if (!reason || reason.trim().length < 3) return;
    setBusy(member.user_id);
    try {
      const result = await changeStatus({ data: { userId: member.user_id, status, version: member.version, reason } });
      if (result["ok"] !== true) throw new Error("O estado não foi alterado.");
      toast.success("Estado do membro atualizado.");
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível alterar o membro.");
    } finally { setBusy(null); }
  };

  const revoke = async (id: string, version: number) => {
    const reason = window.prompt("Motivo da revogação do convite:", "");
    if (!reason || reason.trim().length < 3) return;
    setBusy(id);
    try {
      const result = await revokeInvitation({ data: { id, version, reason } });
      if (result["ok"] !== true) throw new Error("O convite não foi revogado.");
      toast.success("Convite revogado; o token deixou de ser válido.");
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível revogar o convite.");
    } finally { setBusy(null); }
  };

  return <AppShell>
    <ManagementHeader title="Gestão de Equipa" backTo={data.isAdmin ? "/admin-dashboard" : "/perfil"} refresh={() => { void refetch(); }} refreshing={isFetching} />
    <div className="mx-auto w-full max-w-7xl space-y-8 px-5 py-5 lg:px-8">
      <p className="rounded-lg bg-accent p-3 text-sm text-accent-foreground">
        Novas funções e alterações de permissões ficam pendentes até uma pessoa diferente do autor as rever. Suspender ou revogar um membro bloqueia imediatamente as suas permissões.
      </p>

      {creatingRole && <section className="rounded-xl border border-border bg-card p-5"><RoleEditor onClose={() => setCreatingRole(false)} onSaved={refresh} /></section>}
      {editingRole && <section className="rounded-xl border border-border bg-card p-5"><RoleEditor role={editingRole} onClose={() => setEditingRole(null)} onSaved={refresh} /></section>}
      {editingMember && <section className="rounded-xl border border-border bg-card p-5"><MemberEditor member={editingMember} roles={data.roles} onClose={() => setEditingMember(null)} onSaved={refresh} /></section>}

      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="flex items-center gap-2 text-lg font-semibold"><ShieldCheck size={20} /> Funções operacionais</h2><p className="text-sm text-muted-foreground">Modelos e respetivos limites de permissões.</p></div>
          {data.canTeamManage && <Button onClick={() => { setCreatingRole(true); setEditingRole(null); setEditingMember(null); }} disabled={creatingRole}><ShieldCheck size={16} /> Nova função</Button>}
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.roles.map((role) => <article key={role.id} className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-start justify-between gap-3"><div><h3 className="font-semibold">{role.name}</h3><p className="text-xs text-muted-foreground">{CATEGORY_LABELS[role.category] ?? role.category} · versão {role.version}</p></div><Badge variant="outline">{role.permissions.length} permissões</Badge></div>
            <ul className="mt-3 space-y-1 text-sm text-muted-foreground">{role.permissions.map((permission) => <li key={permission}>• {permissionLabel(permission)}</li>)}</ul>
            {data.canTeamManage && !["00000000-0000-4000-8000-000000000101", "00000000-0000-4000-8000-000000000102"].includes(role.id) && <Button variant="outline" size="sm" className="mt-4" onClick={() => { setEditingRole(role); setCreatingRole(false); setEditingMember(null); }}><Pencil size={14} /> Propor edição</Button>}
          </article>)}
        </div>
      </section>

      {data.canInvite && <section className="rounded-xl border border-border bg-card p-5"><InviteForm roles={data.roles} onSaved={refresh} /></section>}

      <section>
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Users size={20} /> Membros</h2>
        <p className="mb-4 text-sm text-muted-foreground">Consulta de membros ativos, suspensos e revogados.</p>
        {data.members.length === 0 ? <p className="rounded-lg border border-dashed border-border p-5 text-sm text-muted-foreground">Ainda não há membros. Os dois modelos iniciais não atribuem acesso a ninguém.</p> : <div className="grid gap-4 lg:grid-cols-2">
          {data.members.map((member) => <article key={member.user_id} className="rounded-xl border border-border bg-card p-4">
            <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><h3 className="break-all font-semibold">{memberEmail(member.user_id) ?? member.user_id}</h3><p className="text-sm text-muted-foreground">{roleName(member.role_id)} · versão {member.version}</p></div><Badge variant={member.status === "active" ? "secondary" : member.status === "revoked" ? "destructive" : "outline"}>{statusLabel(member.status)}</Badge></div>
            <p className="mt-2 text-xs text-muted-foreground">Aceite: {date(member.accepted_at)}</p>
            <ul className="mt-3 space-y-1 text-sm">{member.permissions.map((permission) => <li key={permission}>• {permissionLabel(permission)}</li>)}</ul>
            {data.canTeamManage && member.user_id !== data.currentUserId && member.status !== "revoked" && <div className="mt-4 flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => { setEditingMember(member); setCreatingRole(false); setEditingRole(null); }}><Pencil size={14} /> Permissões</Button>
              {member.status === "active" ? <Button size="sm" variant="outline" disabled={busy === member.user_id} onClick={() => updateStatus(member, "suspended")}>Suspender</Button> : <Button size="sm" variant="outline" disabled={busy === member.user_id} onClick={() => updateStatus(member, "active")}>Reativar</Button>}
              <Button size="sm" variant="destructive" disabled={busy === member.user_id} onClick={() => updateStatus(member, "revoked")}>Revogar</Button>
            </div>}
          </article>)}
        </div>}
      </section>

      <section>
        <h2 className="text-lg font-semibold">Convites</h2>
        <p className="mb-4 text-sm text-muted-foreground">“Na fila” confirma apenas o enfileiramento, não a entrega na caixa do destinatário.</p>
        {data.invitations.length === 0 ? <p className="rounded-lg border border-dashed border-border p-5 text-sm text-muted-foreground">Nenhum convite criado.</p> : <div className="space-y-3">
          {data.invitations.map((invitation) => <article key={invitation.id} className="rounded-xl border border-border bg-card p-4">
            <div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="break-all font-medium">{invitation.email}</h3><p className="text-sm text-muted-foreground">{roleName(invitation.role_id)} · validade {date(invitation.expires_at)}</p></div><div className="flex gap-2"><Badge variant="outline">{statusLabel(invitation.delivery)}</Badge><Badge variant={invitation.status === "accepted" ? "secondary" : invitation.status === "revoked" ? "destructive" : "outline"}>{statusLabel(invitation.status)}</Badge></div></div>
            <p className="mt-2 text-xs text-muted-foreground">Criado: {date(invitation.created_at)}{invitation.accepted_at ? ` · Aceite: ${date(invitation.accepted_at)}` : ""}</p>
            {data.canInvite && invitation.status === "pending" && <Button className="mt-3" size="sm" variant="outline" disabled={busy === invitation.id} onClick={() => revoke(invitation.id, invitation.version)}>Revogar convite</Button>}
          </article>)}
        </div>}
      </section>

      <section>
        <h2 className="text-lg font-semibold">Propostas de funções e permissões</h2>
        <p className="mb-4 text-sm text-muted-foreground">A decisão é terminal e o autor nunca pode rever a própria proposta.</p>
        {teamChanges.length === 0 ? <p className="rounded-lg border border-dashed border-border p-5 text-sm text-muted-foreground">Nenhuma proposta registada.</p> : <div className="space-y-3">{teamChanges.map((change) => <article key={change.id} className="rounded-xl border border-border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><strong>{change.operation === "role.save" ? "Criar ou editar função" : "Alterar membro e permissões"}</strong><Badge variant={change.status === "approved" ? "secondary" : change.status === "rejected" ? "destructive" : "outline"}>{statusLabel(change.status)}</Badge></div>
          <p className="mt-2 text-sm">Motivo: {change.reason}</p><p className="mt-1 text-xs text-muted-foreground">Autor: {change.requested_by} · {date(change.requested_at)}</p>
          <details className="mt-3 text-sm"><summary className="cursor-pointer font-medium">Dados propostos</summary><pre className="mt-2 overflow-auto whitespace-pre-wrap break-all rounded-md bg-muted p-3 text-xs">{JSON.stringify(change.payload, null, 2)}</pre></details>
          {change.review_reason && <p className="mt-2 text-sm">Decisão: {change.review_reason} · {date(change.reviewed_at)}</p>}
          {data.canTeamApprove && change.status === "pending" && change.requested_by !== data.currentUserId && <div className="mt-3 flex gap-2"><Button size="sm" disabled={busy === change.id} onClick={() => decide(change.id, true)}><Check size={14} /> Aprovar</Button><Button size="sm" variant="outline" disabled={busy === change.id} onClick={() => decide(change.id, false)}><X size={14} /> Rejeitar</Button></div>}
        </article>)}</div>}
      </section>

      <section>
        <h2 className="flex items-center gap-2 text-lg font-semibold"><History size={20} /> Histórico e auditoria</h2>
        <p className="mb-4 text-sm text-muted-foreground">Últimos 100 eventos da equipa, sem tokens de convite.</p>
        {teamHistory.length === 0 ? <p className="text-sm text-muted-foreground">Ainda não há eventos.</p> : <div className="divide-y divide-border border-y border-border">{teamHistory.map((entry) => <article key={entry.id} className="py-4 text-sm"><div className="flex flex-wrap justify-between gap-2"><strong>{entry.action}</strong><Badge variant="outline">{entry.result}</Badge></div><p className="mt-1 text-xs text-muted-foreground">{date(entry.created_at)} · Autor: {entry.actor_id ?? "Sistema"}</p><details className="mt-2"><summary className="cursor-pointer font-medium">Antes e depois</summary><pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-md bg-muted p-3 text-xs">{entry.previous_state ?? "—"}{"\n→\n"}{entry.new_state ?? "—"}</pre></details></article>)}</div>}
      </section>

      {data.administrators.length > 0 && <section><h2 className="mb-3 font-semibold">Administradores existentes</h2><div className="grid gap-3 md:grid-cols-2">{data.administrators.map((administrator) => <div key={administrator.user_id} className="rounded-lg border border-border p-3 text-sm"><p className="font-medium">{administrator.name ?? "Administrador sem nome"}</p><p className="break-all text-xs text-muted-foreground">{administrator.user_id}</p></div>)}</div></section>}
    </div>
  </AppShell>;
}

function RoleEditor({ role, onClose, onSaved }: { role?: StaffRole; onClose: () => void; onSaved: () => Promise<void> }) {
  const requestChange = useServerFn(requestStaffChange);
  const [name, setName] = useState(role?.name ?? "");
  const [category, setCategory] = useState(role?.category ?? "gestor");
  const [permissions, setPermissions] = useState<string[]>(role?.permissions ?? ["team.read"]);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const available = CATEGORY_PERMISSIONS[category] ?? [];

  const toggle = (permission: string, checked: boolean) => {
    setPermissions((current) => {
      const next = checked ? [...new Set([...current, permission])] : current.filter((item) => item !== permission);
      if (checked && permission.startsWith("finance.") && permission !== "finance.view" && !next.includes("finance.view")) next.push("finance.view");
      if (checked && ["team.manage", "team.approve"].includes(permission) && !next.includes("team.read")) next.push("team.read");
      if (!checked && permission === "team.read") return next.filter((item) => !["team.manage", "team.approve"].includes(item));
      return next;
    });
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true);
    try {
      const payload = { id: role?.id ?? null, version: role?.version ?? 1, name, category, permissions };
      const result = await requestChange({ data: { operation: "role.save", payload, reason } });
      if (result["ok"] !== true) throw new Error("A proposta não foi criada.");
      toast.success("Proposta criada. Aguarda revisão por outra pessoa.");
      await onSaved(); onClose();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Não foi possível propor a função."); } finally { setBusy(false); }
  };

  return <form onSubmit={submit} className="space-y-4">
    <div><h2 className="text-lg font-semibold">{role ? "Propor edição da função" : "Propor nova função"}</h2><p className="text-sm text-muted-foreground">Nada é aplicado antes da revisão independente.</p></div>
    <div className="grid gap-4 md:grid-cols-2"><div className="space-y-2"><Label htmlFor="role-name">Nome</Label><Input id="role-name" value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={80} required /></div><div className="space-y-2"><Label htmlFor="role-category">Categoria</Label><select id="role-category" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={category} disabled={role?.category === "aprovador_limites"} onChange={(event) => { const next = event.target.value; setCategory(next); setPermissions(next === "aprovador_limites" ? ["limits.review"] : next === "gestor" ? ["team.read"] : ["finance.view"]); }}>{Object.entries(CATEGORY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div></div>
    <fieldset><legend className="mb-3 text-sm font-medium">Permissões dentro da categoria</legend><div className="grid gap-3 md:grid-cols-2">{available.map((permission) => <label key={permission} className="flex items-center gap-3 rounded-lg border border-border p-3 text-sm"><Checkbox checked={permissions.includes(permission)} disabled={category === "aprovador_limites"} onCheckedChange={(checked) => toggle(permission, checked === true)} />{permissionLabel(permission)}</label>)}</div></fieldset>
    <div className="space-y-2"><Label htmlFor="role-reason">Motivo da proposta</Label><Textarea id="role-reason" value={reason} onChange={(event) => setReason(event.target.value)} minLength={3} maxLength={2000} required /></div>
    <div className="flex flex-wrap gap-2"><Button type="submit" disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <ShieldCheck />} Submeter para revisão</Button><Button type="button" variant="outline" onClick={onClose}>Cancelar</Button></div>
  </form>;
}

function InviteForm({ roles, onSaved }: { roles: StaffRole[]; onSaved: () => Promise<void> }) {
  const invite = useServerFn(inviteStaff);
  const [email, setEmail] = useState("");
  const [roleId, setRoleId] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const selected = roles.find((role) => role.id === roleId);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true);
    try {
      const result = await invite({ data: { email, roleId, reason } });
      if (result["ok"] === false && result["reason"] === "email_suppressed") { toast.error("Este email está suprimido ou cancelou os emails da aplicação."); return; }
      if (result["ok"] !== true || result["delivery"] !== "queued") throw new Error("O convite não foi enfileirado.");
      toast.success("Convite criado e colocado na fila de email. A entrega ainda não está confirmada.");
      setEmail(""); setRoleId(""); setReason(""); await onSaved();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Não foi possível criar o convite."); } finally { setBusy(false); }
  };

  return <form onSubmit={submit} className="space-y-4">
    <div><h2 className="flex items-center gap-2 text-lg font-semibold"><UserPlus size={20} /> Convidar membro por email</h2><p className="text-sm text-muted-foreground">Exclusivo do Gestor Geral. O destinatário deve autenticar-se com o mesmo email, confirmá-lo e aceitar voluntariamente.</p></div>
    <div className="grid gap-4 md:grid-cols-2"><div className="space-y-2"><Label htmlFor="invite-email">Email do destinatário</Label><Input id="invite-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={254} required /></div><div className="space-y-2"><Label htmlFor="invite-role">Função</Label><select id="invite-role" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={roleId} onChange={(event) => setRoleId(event.target.value)} required><option value="" disabled>Selecione uma função</option>{roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}</select></div></div>
    {selected?.id === "00000000-0000-4000-8000-000000000101" && <p className="rounded-lg bg-accent p-3 text-sm text-accent-foreground">A nomeação inicial exige uma pessoa independente com conta já existente e email confirmado. Não cria uma conta automaticamente.</p>}
    {selected?.id === "00000000-0000-4000-8000-000000000102" && <p className="rounded-lg bg-accent p-3 text-sm text-accent-foreground">Esta pessoa receberá apenas revisão de limites, sem gestão de equipa nem acesso financeiro geral.</p>}
    <div className="space-y-2"><Label htmlFor="invite-reason">Motivo do convite</Label><Textarea id="invite-reason" value={reason} onChange={(event) => setReason(event.target.value)} minLength={3} maxLength={2000} required /></div>
    <Button type="submit" disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <UserPlus />} Criar e enfileirar convite</Button>
  </form>;
}

function MemberEditor({ member, roles, onClose, onSaved }: { member: StaffMember; roles: StaffRole[]; onClose: () => void; onSaved: () => Promise<void> }) {
  const requestChange = useServerFn(requestStaffChange);
  const [roleId, setRoleId] = useState(member.role_id);
  const [permissions, setPermissions] = useState(member.permissions);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const role = roles.find((item) => item.id === roleId);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true);
    try {
      const result = await requestChange({ data: { operation: "member.permissions", payload: { user_id: member.user_id, role_id: roleId, version: member.version, permissions }, reason } });
      if (result["ok"] !== true) throw new Error("A proposta não foi criada.");
      toast.success("Alteração submetida para revisão independente."); await onSaved(); onClose();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Não foi possível propor a alteração."); } finally { setBusy(false); }
  };

  return <form onSubmit={submit} className="space-y-4"><div><h2 className="text-lg font-semibold">Propor alteração de membro</h2><p className="break-all text-sm text-muted-foreground">{member.user_id} · versão {member.version}</p></div>
    <div className="space-y-2"><Label htmlFor="member-role">Função</Label><select id="member-role" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={roleId} onChange={(event) => { const next = roles.find((item) => item.id === event.target.value); setRoleId(event.target.value); setPermissions(next?.permissions ?? []); }}>{roles.filter((item) => item.id !== "00000000-0000-4000-8000-000000000101").map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></div>
    <fieldset><legend className="mb-3 text-sm font-medium">Permissões individuais, limitadas pela função</legend><div className="grid gap-3 md:grid-cols-2">{role?.permissions.map((permission) => <label key={permission} className="flex items-center gap-3 rounded-lg border border-border p-3 text-sm"><Checkbox checked={permissions.includes(permission)} disabled={role.category === "aprovador_limites"} onCheckedChange={(checked) => setPermissions((current) => checked === true ? [...new Set([...current, permission])] : current.filter((item) => item !== permission))} />{permissionLabel(permission)}</label>)}</div></fieldset>
    <div className="space-y-2"><Label htmlFor="member-reason">Motivo</Label><Textarea id="member-reason" value={reason} onChange={(event) => setReason(event.target.value)} minLength={3} maxLength={2000} required /></div>
    <div className="flex gap-2"><Button type="submit" disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <ShieldCheck />} Submeter para revisão</Button><Button type="button" variant="outline" onClick={onClose}>Cancelar</Button></div>
  </form>;
}
