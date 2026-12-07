import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, History, Loader2, LockKeyhole, Send, X } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { PanelErrorBoundary } from "@/components/PanelErrorBoundary";
import { ManagementHeader } from "@/components/ManagementHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { brandMeta } from "@/lib/brand-meta";
import { managementOverviewOptions } from "@/lib/admin-management.queries";
import { proposeWithdrawalLimit, reviewWithdrawalLimit, type WithdrawalLimit } from "@/lib/admin-management.functions";
import { STATUS_LABELS } from "@/lib/staff-permissions";
import type { Json } from "@/integrations/supabase/types";

export const Route = createFileRoute("/_authenticated/admin/limites")({
  head: () => ({ meta: brandMeta([{ title: "Gestão de Limites Financeiros — Live Teká" }, { name: "description", content: "Propostas, revisão independente, versões e histórico dos limites de levantamento da Live Teká." }]) }),
  loader: ({ context }) => context.queryClient.ensureQueryData(managementOverviewOptions()),
  component: LimitsManagement,
  errorComponent: PanelErrorBoundary,
});

const money = (value: number | null, currency: string) => value === null ? "Não configurado" : new Intl.NumberFormat("pt-AO", { style: "currency", currency }).format(value);
const date = (value: string | null) => value ? new Date(value).toLocaleString("pt-AO", { timeZone: "Africa/Luanda" }) : "—";

function requestedValues(payload: Json) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  const requested = payload["requested"];
  if (!requested || typeof requested !== "object" || Array.isArray(requested)) return null;
  const min = Number(requested["min_amount"]);
  const max = Number(requested["max_daily_amount"]);
  return Number.isFinite(min) && Number.isFinite(max) ? { min, max } : null;
}

function LimitsManagement() {
  const { data, refetch, isFetching } = useSuspenseQuery(managementOverviewOptions());
  const review = useServerFn(reviewWithdrawalLimit);
  const [busy, setBusy] = useState<string | null>(null);
  const current = data.limits.find((limit) => limit.currency === "AOA") ?? null;
  const changes = data.changes.filter((change) => change.operation === "limits.change");
  const history = data.history.filter((entry) => entry.resource === "withdrawal_limits");

  if (!data.canLimitsRead && !data.canLimitsReview) return <AppShell><main className="mx-auto flex min-h-[60vh] w-full max-w-md flex-col items-center justify-center px-5 text-center"><LockKeyhole className="mb-4 text-primary" size={36} /><h1 className="text-xl font-semibold">Acesso reservado</h1><p className="mt-2 text-sm text-muted-foreground">A sua conta não tem permissão para consultar ou rever limites.</p><Button asChild className="mt-5"><Link to="/perfil">Voltar ao perfil</Link></Button></main></AppShell>;

  const decide = async (id: string, approve: boolean) => {
    const reason = window.prompt(approve ? "Motivo da aprovação:" : "Motivo da rejeição:", "");
    if (!reason || reason.trim().length < 3) return;
    setBusy(id);
    try {
      const result = await review({ data: { id, approve, reason } });
      if (result["ok"] !== true) throw new Error("A revisão não foi confirmada.");
      toast.success(approve ? "Proposta aprovada e novos limites aplicados." : "Proposta rejeitada; os limites não mudaram.");
      await refetch();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Não foi possível rever a proposta."); } finally { setBusy(null); }
  };

  return <AppShell>
    <ManagementHeader title="Gestão de Limites Financeiros" backTo={data.isAdmin ? "/admin-dashboard" : "/perfil"} refresh={() => { void refetch(); }} refreshing={isFetching} />
    <div className="mx-auto w-full max-w-6xl space-y-8 px-5 py-5 lg:px-8">
      <p className="flex items-start gap-2 rounded-lg bg-accent p-3 text-sm text-accent-foreground"><LockKeyhole size={17} className="mt-0.5 shrink-0" /> O Gestor Geral propõe; apenas um aprovador independente com a permissão exclusiva de limites decide. Uma proposta não altera os valores antes dessa decisão.</p>

      {data.canLimitsRead && <section className="space-y-4">
        <div><h2 className="text-lg font-semibold">Configuração atual</h2><p className="text-sm text-muted-foreground">Os validadores de levantamento continuam a usar estes valores na base de dados.</p></div>
        {data.limits.length === 0 && <p className="text-sm text-destructive">Não há limites configurados.</p>}
        <div className="grid gap-4 md:grid-cols-2">{data.limits.map((limit) => <article key={limit.currency} className="space-y-4 rounded-xl border border-border bg-card p-5">
          <div className="flex items-center justify-between gap-3"><h3 className="font-semibold">{limit.currency === "AOA" ? "Angola" : limit.country_code} · {limit.currency}</h3><Badge variant="outline">Versão {limit.revision}</Badge></div>
          <dl className="grid gap-4 text-sm sm:grid-cols-2"><div><dt className="text-muted-foreground">Mínimo por levantamento</dt><dd className="text-xl font-semibold">{money(limit.min_amount, limit.currency)}</dd></div><div><dt className="text-muted-foreground">Máximo diário</dt><dd className="text-xl font-semibold">{money(limit.max_daily_amount, limit.currency)}</dd></div><div><dt className="text-muted-foreground">Fuso horário</dt><dd>{limit.timezone}</dd></div><div><dt className="text-muted-foreground">Mercado</dt><dd>{limit.market_code ?? "—"}</dd></div></dl>
        </article>)}</div>
      </section>}

      {data.canLimitsManage && current && <section className="rounded-xl border border-border bg-card p-5"><LimitProposalForm key={current.revision} limit={current} onSaved={async () => { await refetch(); }} /></section>}
      {data.canLimitsManage && !data.canLimitsReview && <p className="text-sm text-muted-foreground">Não pode aprovar as próprias propostas. O aprovador independente será indicado pelo Gestor Geral através de um convite real.</p>}

      <section>
        <h2 className="text-lg font-semibold">Propostas de alteração</h2>
        <p className="mb-4 text-sm text-muted-foreground">Aprovação e rejeição exigem motivo, são auditadas e não podem ser alteradas depois.</p>
        {changes.length === 0 ? <p className="rounded-lg border border-dashed border-border p-5 text-sm text-muted-foreground">Nenhuma proposta registada.</p> : <div className="space-y-3">{changes.map((change) => {
          const requested = requestedValues(change.payload);
          return <article key={change.id} className="rounded-xl border border-border bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><strong>Alteração dos limites AOA</strong><Badge variant={change.status === "approved" ? "secondary" : change.status === "rejected" ? "destructive" : "outline"}>{STATUS_LABELS[change.status] ?? change.status}</Badge></div>
            {requested && <p className="mt-3 text-sm">Proposta: mínimo <strong>{money(requested.min, "AOA")}</strong> · máximo diário <strong>{money(requested.max, "AOA")}</strong></p>}
            <p className="mt-2 text-sm">Motivo: {change.reason}</p><p className="mt-1 text-xs text-muted-foreground">Autor: {change.requested_by} · {date(change.requested_at)}</p>
            {change.review_reason && <p className="mt-2 text-sm">Decisão: {change.review_reason} · Revisor: {change.reviewed_by} · {date(change.reviewed_at)}</p>}
            {data.canLimitsReview && change.status === "pending" && change.requested_by !== data.currentUserId && <div className="mt-3 flex gap-2"><Button size="sm" disabled={busy === change.id} onClick={() => decide(change.id, true)}><Check size={14} /> Aprovar</Button><Button size="sm" variant="outline" disabled={busy === change.id} onClick={() => decide(change.id, false)}><X size={14} /> Rejeitar</Button></div>}
          </article>;
        })}</div>}
      </section>

      {data.canLimitsRead && <section>
        <h2 className="flex items-center gap-2 text-lg font-semibold"><History size={20} /> Histórico de limites</h2><p className="mb-4 text-sm text-muted-foreground">Últimos 100 registos, com estado anterior e posterior.</p>
        {history.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma alteração de limites registada.</p> : <div className="divide-y divide-border border-y border-border">{history.map((entry) => <article key={entry.id} className="py-4 text-sm"><div className="flex flex-wrap items-center justify-between gap-2"><strong>{entry.action}</strong><Badge variant="outline">{entry.result}</Badge></div><p className="mt-1 text-xs text-muted-foreground">{date(entry.created_at)} · Responsável: {entry.actor_id ?? "Sistema"}</p><details className="mt-2"><summary className="cursor-pointer font-medium">Antes e depois</summary><pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-md bg-muted p-3 text-xs">{entry.previous_state ?? "—"}{"\n→\n"}{entry.new_state ?? "—"}</pre></details></article>)}</div>}
      </section>}
    </div>
  </AppShell>;
}

function LimitProposalForm({ limit, onSaved }: { limit: WithdrawalLimit; onSaved: () => Promise<void> }) {
  const propose = useServerFn(proposeWithdrawalLimit);
  const [min, setMin] = useState(String(limit.min_amount));
  const [max, setMax] = useState(String(limit.max_daily_amount));
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const minValue = Number(min.replace(",", "."));
    const maxValue = Number(max.replace(",", "."));
    if (!Number.isFinite(minValue) || !Number.isFinite(maxValue)) { toast.error("Indique valores numéricos válidos."); return; }
    setBusy(true);
    try {
      const result = await propose({ data: { country: "AO", market: "AO-main", currency: "AOA", min: minValue, max: maxValue, revision: limit.revision, reason } });
      if (result["unchanged"] === true) { toast.info("Os valores são iguais aos atuais; nenhuma proposta foi criada."); return; }
      if (result["ok"] !== true || result["status"] !== "pending") throw new Error("A proposta não foi confirmada.");
      toast.success("Proposta pendente. Os limites atuais continuam inalterados até revisão independente.");
      setReason(""); await onSaved();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Não foi possível criar a proposta."); } finally { setBusy(false); }
  };

  return <form onSubmit={submit} className="space-y-4"><div><h2 className="text-lg font-semibold">Propor alteração</h2><p className="text-sm text-muted-foreground">Versão atual {limit.revision}. Se outra proposta for aplicada primeiro, esta terá de ser atualizada.</p></div>
    <div className="grid gap-4 md:grid-cols-2"><div className="space-y-2"><Label htmlFor="limit-min">Novo mínimo por levantamento (AOA)</Label><Input id="limit-min" type="number" min="0.01" step="0.01" value={min} onChange={(event) => setMin(event.target.value)} required /></div><div className="space-y-2"><Label htmlFor="limit-max">Novo máximo diário (AOA)</Label><Input id="limit-max" type="number" min="0.01" step="0.01" value={max} onChange={(event) => setMax(event.target.value)} required /></div></div>
    <div className="space-y-2"><Label htmlFor="limit-reason">Motivo da alteração</Label><Textarea id="limit-reason" value={reason} onChange={(event) => setReason(event.target.value)} minLength={3} maxLength={2000} required /></div>
    <Button type="submit" disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Send />} Submeter para aprovação independente</Button>
  </form>;
}
