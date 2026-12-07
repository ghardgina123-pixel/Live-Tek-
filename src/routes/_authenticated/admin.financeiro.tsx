import { brandMeta } from "@/lib/brand-meta";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { AdminWithdrawals } from "@/components/AdminWithdrawals";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, Loader2, RefreshCw, Wallet, TrendingUp, Receipt, Banknote, CheckCircle2, XCircle } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { PanelErrorBoundary } from "@/components/PanelErrorBoundary";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import { registerExternalInvoice, getExternalInvoicePdfUrl } from "@/lib/invoices.functions";
import { toast } from "sonner";
import { WithdrawalDestination } from "@/components/WithdrawalDestination";
import { withdrawalFailure, withdrawalResult, withdrawalStatusLabel } from "@/lib/withdrawal-display";

export const Route = createFileRoute("/_authenticated/admin/financeiro")({
  head: () => ({
    meta: brandMeta([
      { title: "Admin · Financeiro — Live Teká" },
      { name: "description", content: "Painel financeiro do gestor: vendas, comissões, taxas de adesão, subscrições e pedidos de saque." },
      { property: "og:title", content: "Admin · Financeiro — Live Teká" },
      { property: "og:description", content: "Receita real, comissões da plataforma, transações e liquidação de saques." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ]),
  }),
  beforeLoad: async () => {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) throw redirect({ to: "/login" });
    const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", u.user.id);
    if (!(roles ?? []).some((r) => r.role === "admin")) throw redirect({ to: "/perfil" });
  },
  component: AdminFinance,
  errorComponent: PanelErrorBoundary,
});

type Summary = {
  orders_total: number;
  orders_paid: number;
  orders_pending: number;
  orders_cancelled: number;
  gross_aoa: number;
  commission_aoa: number;
  net_sellers_aoa: number;
  gross_unverified_aoa: number;
  orders_unverified: number;
  subscriptions_unverified_aoa: number;
  signup_fees_paid_aoa: number;
  signup_fees_pending_aoa: number;
  subscriptions_active: number;
  subscriptions_paid_aoa: number;
  payouts_pending_aoa: number;
  payouts_paid_aoa: number;
  stores_total: number;
  stores_active: number;
};

type Tx = {
  id: string;
  created_at: string;
  paid_at: string | null;
  status: string;
  customer_name: string | null;
  store_name: string | null;
  store_id: string;
  gross_aoa: number;
  commission_aoa: number;
  net_aoa: number;
  payment_method: string | null;
  reference: string | null;
  items: number;
  verified: boolean;
  verified_source: string | null;
};

type PayoutReq = {
  destination?: unknown;
  note?: string | null;
  id: string;
  user_id: string;
  user_name: string | null;
  kind: string;
  amount_aoa: number;
  method: string | null;
  status: string;
  created_at: string;
  due_at: string | null;
  processed_at: string | null;
};

const kz = (n: number) => `Kz ${Number(n || 0).toLocaleString("pt-AO", { maximumFractionDigits: 0 })}`;
const dt = (v?: string | null) => (v ? new Date(v).toLocaleDateString("pt-AO") : "—");

const STATUSES = ["all", "pending", "paid", "preparing", "shipped", "delivered", "cancelled"] as const;
const PERIODS = [
  { key: "7", label: "7 dias" },
  { key: "30", label: "30 dias" },
  { key: "90", label: "90 dias" },
  { key: "all", label: "Tudo" },
] as const;

function Stat({ icon, label, value, hint }: { icon: React.ReactNode; label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
      <div className="flex items-center gap-2 text-muted-foreground">
        {icon}
        <p className="text-[11px] font-medium">{label}</p>
      </div>
      <p className="mt-1 text-lg font-semibold text-foreground">{value}</p>
      {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

function AdminFinance() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [rows, setRows] = useState<Tx[] | null>(null);
  const [payouts, setPayouts] = useState<PayoutReq[] | null>(null);
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("all");
  const [period, setPeriod] = useState<(typeof PERIODS)[number]["key"]>("30");
  const [method, setMethod] = useState("");
  const [storeQ, setStoreQ] = useState("");
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [payoutError, setPayoutError] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const fromISO = useMemo(() => {
    if (period === "all") return undefined;
    const d = new Date();
    d.setDate(d.getDate() - Number(period));
    return d.toISOString();
  }, [period]);

  const load = useCallback(async () => {
    setLoading(true);
    const [s, t, p, destinations] = await Promise.all([
      supabase.rpc("admin_financial_summary"),
      supabase.rpc("admin_financial_transactions", {
        _status: status === "all" ? undefined : status,
        _method: method.trim() || undefined,
        _from: fromISO,
        _limit: 200,
      }),
      supabase.rpc("admin_payout_requests"),
      supabase.rpc("finance_withdrawal_consultation", { _kind: "payout" }),
    ]);
    setLoading(false);
    if (s.error) toast.error(s.error.message);
    else setSummary(s.data as unknown as Summary);
    if (t.error) { toast.error(t.error.message); setRows([]); }
    else setRows((t.data as unknown as Tx[]) ?? []);
    setPayoutError(!!p.error || !!destinations.error);
    if (!p.error && !destinations.error) {
      const destinationRows = Array.isArray(destinations.data) ? destinations.data as unknown as { id: string; destination: unknown; note: string | null }[] : [];
      const byId = new Map(destinationRows.map((item) => [item.id, item]));
      setPayouts(((p.data as unknown as PayoutReq[]) ?? []).map((item) => ({ ...item, ...byId.get(item.id) })));
    }
  }, [status, method, fromISO]);

  useEffect(() => { load(); }, [load]);

  const settle = async (id: string, nextStatus: "approved" | "processing" | "rejected") => {
    const reason = (rejectReasons[id] ?? "").trim();
    if (nextStatus === "rejected" && !reason) return toast.error("Indique o motivo da rejeição.");
    setBusy(id);
    const { data, error } = await supabase.rpc("admin_settle_payout", {
      _payout_id: id,
      _status: nextStatus,
      ...(nextStatus === "rejected" ? { _note: reason } : {}),
    });
    setBusy(null);
    if (error) return toast.error("Operação recusada. Não foi possível atualizar o pedido.");
    const result = withdrawalResult(data);
    if (!result.ok) toast.error(withdrawalFailure(result.reason));
    else toast.success(`Pedido ${withdrawalStatusLabel(result.status ?? nextStatus).toLowerCase()}.`);
    void load();
  };

  const visible = (rows ?? []).filter((r) =>
    !storeQ.trim() ? true : (r.store_name ?? "").toLowerCase().includes(storeQ.trim().toLowerCase()),
  );

  const totals = visible.reduce(
    (a, r) => ({
      gross: a.gross + Number(r.gross_aoa || 0),
      commission: a.commission + Number(r.commission_aoa || 0),
      net: a.net + Number(r.net_aoa || 0),
    }),
    { gross: 0, commission: 0, net: 0 },
  );

  return (
    <AppShell>
      <header className="flex items-center gap-3 px-5 pt-6 pb-4 text-white" style={{ background: "var(--gradient-brand)" }}>
        <Link to="/admin-dashboard" className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15">
          <ArrowLeft size={18} />
        </Link>
        <div className="flex-1">
          <h1 className="text-lg font-semibold">Financeiro</h1>
          <p className="text-xs text-white/80">Vendas, comissões, subscrições e saques</p>
        </div>
        <button onClick={() => load()} aria-label="Atualizar" className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15">
          <RefreshCw size={16} />
        </button>
      </header>

      <div className="cv-auto space-y-5 px-5 py-4">
        <Button variant="outline" asChild className="h-auto w-full whitespace-normal py-3"><Link to="/admin/limites"><Wallet size={16} /> Gestão de Limites Financeiros</Link></Button>
        {summary === null ? (
          <div className="flex justify-center py-8"><Loader2 className="animate-spin text-primary" /></div>
        ) : (
          <section className="grid grid-cols-2 gap-3">
            <Stat icon={<TrendingUp size={14} />} label="Receita bruta verificada" value={kz(summary.gross_aoa)} hint={`${summary.orders_paid} pedidos confirmados pelo gateway`} />
            <Stat icon={<Receipt size={14} />} label="Não verificado" value={kz(summary.gross_unverified_aoa)} hint={`${summary.orders_unverified} pedidos · subscrições ${kz(summary.subscriptions_unverified_aoa)}`} />
            <Stat icon={<Receipt size={14} />} label="Comissões plataforma" value={kz(summary.commission_aoa)} hint="10% retalho · 0% serviços" />
            <Stat icon={<Banknote size={14} />} label="Líquido lojistas" value={kz(summary.net_sellers_aoa)} />
            <Stat icon={<Wallet size={14} />} label="Saques pendentes" value={kz(summary.payouts_pending_aoa)} hint={`Pagos: ${kz(summary.payouts_paid_aoa)}`} />
            <Stat icon={<Receipt size={14} />} label="Taxas de adesão" value={kz(summary.signup_fees_paid_aoa)} hint={`Por liquidar: ${kz(summary.signup_fees_pending_aoa)}`} />
            <Stat icon={<TrendingUp size={14} />} label="Subscrições ativas" value={String(summary.subscriptions_active)} hint={kz(summary.subscriptions_paid_aoa)} />
            <Stat icon={<Receipt size={14} />} label="Pedidos" value={String(summary.orders_total)} hint={`${summary.orders_pending} pendentes · ${summary.orders_cancelled} cancelados`} />
            <Stat icon={<TrendingUp size={14} />} label="Lojas" value={`${summary.stores_active}/${summary.stores_total}`} hint="ativas / total" />
          </section>
        )}

        <section className="space-y-3">
          <h2 className="text-sm font-semibold">Transações</h2>

          <div className="flex gap-2 overflow-x-auto pb-1">
            {PERIODS.map((p) => (
              <button
                key={p.key}
                onClick={() => setPeriod(p.key)}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium ${
                  period === p.key ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1">
            {STATUSES.map((s) => (
              <button
                key={s}
                onClick={() => setStatus(s)}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium ${
                  status === s ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground"
                }`}
              >
                {s === "all" ? "Todos" : s}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Input value={storeQ} onChange={(e) => setStoreQ(e.target.value)} placeholder="Filtrar por loja" />
            <Input value={method} onChange={(e) => setMethod(e.target.value)} placeholder="Método (ex.: cod)" />
          </div>

          <div className="rounded-2xl border border-border bg-muted/40 p-3 text-[11px] text-muted-foreground">
            <p>Bruto: <span className="font-semibold text-foreground">{kz(totals.gross)}</span></p>
            <p>Comissão: <span className="font-semibold text-foreground">{kz(totals.commission)}</span></p>
            <p>Líquido lojistas: <span className="font-semibold text-foreground">{kz(totals.net)}</span></p>
          </div>

          {loading && rows === null ? (
            <div className="flex justify-center py-8"><Loader2 className="animate-spin text-primary" /></div>
          ) : visible.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              Nenhuma transação no período selecionado.
            </div>
          ) : (
            <ul className="space-y-3">
              {visible.map((r) => (
                <li key={r.id} className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{r.store_name ?? "—"}</p>
                      <p className="truncate text-[11px] text-muted-foreground">{r.customer_name ?? "Cliente"} · {r.items} item(s)</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <Badge className="border-0 bg-muted text-muted-foreground">{r.status}</Badge>
                      <Badge className={`border-0 ${r.verified ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>
                        {r.verified ? "verificado" : "não verificado"}
                      </Badge>
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] text-muted-foreground">
                    <p>Bruto: <span className="font-medium text-foreground">{kz(r.gross_aoa)}</span></p>
                    <p>Comissão: <span className="font-medium text-foreground">{kz(r.commission_aoa)}</span></p>
                    <p>Líquido: <span className="font-medium text-foreground">{kz(r.net_aoa)}</span></p>
                    <p>Método: {r.payment_method ?? "—"}</p>
                    <p>Criado: {dt(r.created_at)}</p>
                    <p>Pago: {dt(r.paid_at)}</p>
                  </div>
                  {r.reference && (
                    <code className="mt-2 inline-block truncate rounded bg-muted px-2 py-1 text-[11px] font-semibold">{r.reference}</code>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="space-y-3">
          <h2 className="text-sm font-semibold">Pedidos de saque</h2>
          {payoutError ? <p className="text-sm text-destructive">Não foi possível carregar os pedidos de saque.</p> : payouts === null ? (
            <div className="flex justify-center py-6"><Loader2 className="animate-spin text-primary" /></div>
          ) : payouts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              Sem pedidos de saque.
            </div>
          ) : (
            <ul className="space-y-3">
              {payouts.map((p) => (
                <li key={p.id} className="rounded-2xl border border-border bg-card p-4 shadow-sm">
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{p.user_name ?? "Utilizador"}</p>
                      <p className="text-[11px] text-muted-foreground">{p.kind} · {p.method ?? "—"}</p>
                    </div>
                    <Badge className="shrink-0 border-0 bg-muted text-muted-foreground">{withdrawalStatusLabel(p.status)}</Badge>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] text-muted-foreground">
                    <p>Valor: <span className="font-medium text-foreground">{kz(p.amount_aoa)}</span></p>
                    <p>Pedido: {dt(p.created_at)}</p>
                    <p>Prazo: {dt(p.due_at)}</p>
                    <p>Processado: {dt(p.processed_at)}</p>
                  </div>
                  <div className="mt-3"><WithdrawalDestination value={p.destination} /></div>
                  {p.note && <p className="mt-1 break-words text-xs text-muted-foreground">Motivo: {p.note}</p>}
                  {p.status === "processing" && <p className="mt-2 text-xs text-muted-foreground">Aguarda confirmação bancária autenticada.</p>}
                  {["pending", "approved"].includes(p.status) && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Input aria-label="Motivo da rejeição" placeholder="Motivo da rejeição" className="min-w-40 flex-1" value={rejectReasons[p.id] ?? ""} onChange={(event) => setRejectReasons((current) => ({ ...current, [p.id]: event.target.value }))} />
                      <Button size="sm" disabled={busy === p.id} onClick={() => void settle(p.id, p.status === "pending" ? "approved" : "processing")}>
                        {busy === p.id ? <Loader2 size={14} className="animate-spin" /> : <><CheckCircle2 size={14} className="mr-1" />{p.status === "pending" ? "Aprovar" : "Processar"}</>}
                      </Button>
                      <Button size="sm" variant="outline" disabled={busy === p.id} onClick={() => void settle(p.id, "rejected")}><XCircle size={14} className="mr-1" /> Rejeitar</Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <AdminWithdrawals />
        <FiscalDocuments />
      </div>
    </AppShell>
  );
}

type FiscalDoc = {
  id: string;
  doc_kind: string;
  full_number: string;
  store_name: string | null;
  order_id: string | null;
  subscription_id: string | null;
  total_aoa: number;
  currency_code: string;
  issued_at: string;
  fiscal_state: string;
  agt_number: string | null;
  agt_series: string | null;
  agt_issued_at: string | null;
  agt_total_aoa: number | null;
  agt_pdf_path: string | null;
};

const DOC_LABEL: Record<string, string> = {
  commission: "Comissão → lojista",
  subscription: "Plano mensal → prestador",
};

/**
 * Documentos emitidos pela TUSSALA KAKA. A emissão fiscal é feita manualmente
 * no Portal da AGT; aqui o gestor apenas regista a factura real.
 */
function FiscalDocuments() {
  const [docs, setDocs] = useState<FiscalDoc[] | null>(null);
  const [filter, setFilter] = useState<"pending_issue" | "externally_issued">("pending_issue");
  const [openId, setOpenId] = useState<string | null>(null);
  const [form, setForm] = useState({ number: "", series: "", issuedAt: "", total: "" });
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const register = useServerFn(registerExternalInvoice);
  const signExternal = useServerFn(getExternalInvoicePdfUrl);

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc("admin_platform_fiscal_documents", {
      _state: filter,
      _limit: 100,
    });
    if (error) { toast.error(error.message); setDocs([]); return; }
    setDocs((data as unknown as FiscalDoc[]) ?? []);
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  const start = (d: FiscalDoc) => {
    setOpenId(d.id);
    setForm({ number: "", series: "", issuedAt: new Date().toISOString().slice(0, 10), total: String(d.total_aoa ?? "") });
    setFile(null);
  };

  const submit = async (id: string) => {
    if (!form.number.trim() || !form.series.trim() || !form.issuedAt) {
      return toast.error("Preencha número, série e data da factura emitida na AGT.");
    }
    setSaving(true);
    try {
      let pdfBase64: string | undefined;
      if (file) {
        const buf = new Uint8Array(await file.arrayBuffer());
        let bin = "";
        buf.forEach((b) => { bin += String.fromCharCode(b); });
        pdfBase64 = btoa(bin);
      }
      await register({
        data: {
          invoiceId: id,
          number: form.number.trim(),
          series: form.series.trim(),
          issuedAt: form.issuedAt,
          totalAoa: Number(form.total || 0),
          ...(pdfBase64 ? { pdfBase64, pdfFileName: file?.name } : {}),
        },
      });
      toast.success("Factura registada como emitida externamente.");
      setOpenId(null);
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível registar a factura.");
    } finally {
      setSaving(false);
    }
  };

  const openPdf = async (id: string) => {
    try {
      const r = await signExternal({ data: { invoiceId: id } });
      window.open(r.url, "_blank", "noopener");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Sem PDF disponível.");
    }
  };

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold">Documentos fiscais da TUSSALA KAKA</h2>
      <p className="text-[11px] text-muted-foreground">
        A emissão é feita manualmente no Portal da AGT. Aqui regista-se a factura real; nada é marcado
        como emitido automaticamente. As facturas de venda ao cliente são da responsabilidade do lojista.
      </p>

      <div className="flex gap-2">
        {([
          ["pending_issue", "Pendentes de emissão"],
          ["externally_issued", "Emitidas externamente"],
        ] as const).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setFilter(k)}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium ${
              filter === k ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {docs === null ? (
        <div className="flex justify-center py-6"><Loader2 className="animate-spin text-primary" /></div>
      ) : docs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          Sem documentos nesta lista.
        </div>
      ) : (
        <ul className="space-y-3">
          {docs.map((d) => (
            <li key={d.id} className="rounded-2xl border border-border bg-card p-4 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{DOC_LABEL[d.doc_kind] ?? d.doc_kind}</p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {d.store_name ?? "—"} · interno {d.full_number}
                  </p>
                </div>
                <Badge className={`shrink-0 border-0 ${d.fiscal_state === "externally_issued" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>
                  {d.fiscal_state === "externally_issued" ? "Emitida externamente" : "Pendente de emissão"}
                </Badge>
              </div>

              <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] text-muted-foreground">
                <p>Valor: <span className="font-medium text-foreground">{kz(d.total_aoa)}</span></p>
                <p>Data interna: {dt(d.issued_at)}</p>
                {d.fiscal_state === "externally_issued" && (
                  <>
                    <p>Factura AGT: <span className="font-medium text-foreground">{d.agt_series}/{d.agt_number}</span></p>
                    <p>Emitida em: {dt(d.agt_issued_at)}</p>
                    <p>Valor AGT: <span className="font-medium text-foreground">{kz(Number(d.agt_total_aoa ?? 0))}</span></p>
                  </>
                )}
              </div>

              {d.fiscal_state === "externally_issued" ? (
                d.agt_pdf_path && (
                  <Button size="sm" variant="outline" className="mt-3" onClick={() => openPdf(d.id)}>
                    Ver PDF da factura
                  </Button>
                )
              ) : openId === d.id ? (
                <div className="mt-3 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <Input value={form.series} onChange={(e) => setForm((f) => ({ ...f, series: e.target.value }))} placeholder="Série (AGT)" />
                    <Input value={form.number} onChange={(e) => setForm((f) => ({ ...f, number: e.target.value }))} placeholder="Número (AGT)" />
                    <Input type="date" value={form.issuedAt} onChange={(e) => setForm((f) => ({ ...f, issuedAt: e.target.value }))} />
                    <Input type="number" inputMode="decimal" value={form.total} onChange={(e) => setForm((f) => ({ ...f, total: e.target.value }))} placeholder="Valor (Kz)" />
                  </div>
                  <input
                    type="file"
                    accept="application/pdf"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    className="block w-full text-[11px] text-muted-foreground"
                  />
                  <div className="flex gap-2">
                    <Button size="sm" className="flex-1" disabled={saving} onClick={() => submit(d.id)}>
                      {saving ? <Loader2 size={14} className="animate-spin" /> : "Registar factura emitida"}
                    </Button>
                    <Button size="sm" variant="outline" disabled={saving} onClick={() => setOpenId(null)}>Cancelar</Button>
                  </div>
                </div>
              ) : (
                <Button size="sm" variant="outline" className="mt-3" onClick={() => start(d)}>
                  Registar factura da AGT
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
