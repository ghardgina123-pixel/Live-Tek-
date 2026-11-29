import { useCallback, useEffect, useState } from "react";
import { Wallet, Loader2, Clock, Banknote } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Link } from "@tanstack/react-router";
import { useAuth } from "@/hooks/use-auth";
import { WithdrawalDestination } from "@/components/WithdrawalDestination";
import { canRequestWithdrawal, withdrawalFailure, withdrawalResult, withdrawalStatusLabel } from "@/lib/withdrawal-display";

export const PAYOUT_SLA_HOURS = 72;

type OpenRequest = {
  id: string;
  amount_aoa: number;
  status: string;
  due_at: string;
  created_at: string;
};
type State = {
  available_aoa: number;
  min_amount_aoa: number;
  max_daily_aoa: number;
  remaining_today_aoa: number;
  has_open_request: boolean;
  open_request: OpenRequest | null;
  earned_aoa?: number;
  withdrawn_aoa?: number;
  deliveries_done?: number;
};

const kz = (v: number) =>
  "Kz " +
  Number(v || 0).toLocaleString("pt-AO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

type HistoryRequest = OpenRequest & { destination: unknown; note: string | null };

export function PayoutWallet({
  kind,
  subtitle,
}: {
  kind: "affiliate" | "courier";
  subtitle?: string;
}) {
  const { user } = useAuth();
  const [history, setHistory] = useState<HistoryRequest[]>([]);
  const [historyFailed, setHistoryFailed] = useState(false);
  const [state, setState] = useState<State | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const rpcName = kind === "affiliate" ? "affiliate_withdrawable" : "courier_withdrawable";

  const load = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    const [{ data, error }, requests] = await Promise.all([
      supabase.rpc(rpcName),
      supabase.from("payout_requests").select("id,amount_aoa,status,due_at,created_at,destination,note")
        .eq("user_id", user.id).eq("kind", kind).order("created_at", { ascending: false }).limit(30),
    ]);
    setHistoryFailed(!!requests.error);
    setHistory((requests.data ?? []) as HistoryRequest[]);
    if (error) {
      toast.error("Não foi possível carregar a carteira.");
      setLoading(false);
      return;
    }
    setState(data as unknown as State);
    setLoading(false);
  }, [rpcName, user?.id, kind]);

  useEffect(() => {
    void load();
  }, [load]);

  const request = async () => {
    setBusy(true);
    const { data, error } = await supabase.rpc("request_payout", { _kind: kind });
    setBusy(false);
    if (error) {
      toast.error("Não foi possível registar o pedido.");
      return;
    }
    const res = withdrawalResult(data);
    if (!res.ok) {
      toast.error(withdrawalFailure(res.reason, res.minAmount ?? state?.min_amount_aoa));
      await load();
      return;
    }
    toast.success("Levantamento registado. Aguarda análise.");
    await load();
  };

  if (loading) {
    return (
      <section className="mt-4 flex items-center justify-center rounded-2xl border border-border p-6 text-muted-foreground">
        <Loader2 className="animate-spin" size={18} />
      </section>
    );
  }

  const available = state?.available_aoa ?? 0;
  const maxDaily = state?.max_daily_aoa ?? 0;
  const remainingToday = state?.remaining_today_aoa ?? 0;
  const amountNow = Math.min(available, remainingToday);
  const open = state?.open_request ?? null;
  const minimum = state?.min_amount_aoa ?? 0;
  const canRequest = canRequestWithdrawal(available, remainingToday, minimum, !!state?.has_open_request);
  const usedToday = Math.max(maxDaily - remainingToday, 0);
  const progress = maxDaily > 0 ? Math.min(100, Math.round((usedToday / maxDaily) * 100)) : 0;

  return (
    <section className="mt-4 rounded-2xl border border-border p-4">
      <div className="flex items-center gap-2 text-muted-foreground">
        <Wallet size={16} />
        <span className="text-[11px] uppercase tracking-wide">Carteira · saldo disponível</span>
      </div>
      <p className="mt-1 text-2xl font-bold">{kz(available)}</p>
      {subtitle && <p className="text-[11px] text-muted-foreground">{subtitle}</p>}

      {kind === "courier" && (
        <p className="mt-1 text-[11px] text-muted-foreground">
          {state?.deliveries_done ?? 0} entregas concluídas · {kz(state?.earned_aoa ?? 0)} ganhos
          totais · {kz(state?.withdrawn_aoa ?? 0)} levantados
        </p>
      )}

      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-accent">
        <div
          className="h-full rounded-full bg-primary transition-all"
          style={{ width: `${progress}%` }}
        />
      </div>
      <p className="mt-1 text-[11px] text-muted-foreground">
        Mínimo: {kz(minimum)} · Limite máximo diário: {kz(maxDaily)} · disponível hoje: {kz(remainingToday)}
      </p>

      {open ? (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-primary/30 bg-primary/5 p-3">
          <Clock size={16} className="mt-0.5 text-primary" />
          <div className="text-xs">
            <p className="font-semibold">
              {kz(open.amount_aoa)} · {withdrawalStatusLabel(open.status)}
            </p>
            <p className="text-muted-foreground">
              Prazo de análise: {new Date(open.due_at).toLocaleString("pt-AO")} ({PAYOUT_SLA_HOURS}
              h).
            </p>
          </div>
        </div>
      ) : (
        <Button onClick={request} disabled={!canRequest || busy} className="mt-3 w-full gap-2">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Banknote size={16} />}
          {canRequest ? `Sacar ${kz(amountNow)}` : "Sem valor para sacar hoje"}
        </Button>
      )}

      <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
        A aprovação não é um pagamento. A transferência depende de confirmação bancária autenticada.
      </p>
      <Button asChild variant="link" className="mt-1 h-auto p-0 text-xs"><Link to="/pagamentos">Gerir conta bancária</Link></Button>
      <div className="mt-4 space-y-2 border-t border-border pt-3">
        <h3 className="text-xs font-semibold">Histórico de levantamentos</h3>
        {historyFailed ? <p className="text-xs text-destructive">Não foi possível carregar o histórico.</p> : history.length === 0
          ? <p className="text-xs text-muted-foreground">Ainda sem pedidos de levantamento.</p>
          : <ul className="space-y-3">{history.map((item) => <li key={item.id} className="space-y-1 border-b border-border pb-3 last:border-0">
              <div className="flex flex-wrap justify-between gap-2 text-xs"><span>{withdrawalStatusLabel(item.status)} · {new Date(item.created_at).toLocaleDateString("pt-AO")}</span><strong>{kz(item.amount_aoa)}</strong></div>
              <WithdrawalDestination value={item.destination} />
              {item.note && <p className="break-words text-xs text-muted-foreground">Motivo: {item.note}</p>}
            </li>)}</ul>}
      </div>
    </section>
  );
}
