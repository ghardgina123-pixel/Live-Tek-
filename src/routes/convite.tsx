import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, Loader2, MailCheck, ShieldCheck, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { acceptStaffInvitation } from "@/lib/admin-management.functions";
import { brandMeta } from "@/lib/brand-meta";

const INVITE_STORAGE_KEY = "liveteka.staff-invitation";

export const Route = createFileRoute("/convite")({
  head: () => ({
    meta: brandMeta([
      { title: "Aceitar convite — Live Teká" },
      { name: "description", content: "Confirme a sua identidade e aceite voluntariamente um convite para a equipa Live Teká." },
      { name: "robots", content: "noindex,nofollow" },
    ]),
  }),
  component: AcceptInvitationPage,
});

function AcceptInvitationPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const acceptInvitation = useServerFn(acceptStaffInvitation);
  const [token, setToken] = useState("");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const fragment = new URLSearchParams(window.location.hash.replace(/^#/, "")).get("token") ?? "";
    const stored = window.sessionStorage.getItem(INVITE_STORAGE_KEY) ?? "";
    const candidate = fragment || stored;
    if (fragment) window.sessionStorage.setItem(INVITE_STORAGE_KEY, fragment);
    setToken(/^[a-f0-9]{64}$/.test(candidate) ? candidate : "");
    setReady(true);
  }, []);

  const goToAuth = (to: "/login" | "/cadastro") => {
    if (token) window.sessionStorage.setItem(INVITE_STORAGE_KEY, token);
    void navigate({ to, search: { next: "/convite" } });
  };

  const accept = async () => {
    if (!token || busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await acceptInvitation({ data: { token } });
      if (result["ok"] !== true) throw new Error("O convite não foi aceite.");
      window.sessionStorage.removeItem(INVITE_STORAGE_KEY);
      window.history.replaceState({}, document.title, "/convite");
      setToken("");
      setAccepted(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível aceitar o convite.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/30 px-5 py-10">
      <section className="w-full max-w-md rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-sm sm:p-8">
        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <MailCheck size={25} />
        </div>
        <h1 className="text-2xl font-bold">Convite para a equipa</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          A aceitação é voluntária e exige uma conta Live Teká com o mesmo email convidado e email confirmado.
        </p>

        {!ready || loading ? (
          <div className="flex justify-center py-10" aria-label="A validar convite"><Loader2 className="animate-spin text-primary" /></div>
        ) : accepted ? (
          <div className="mt-6 space-y-5" role="status">
            <CheckCircle2 className="text-primary" size={36} />
            <h2 className="text-lg font-semibold">Convite aceite</h2>
            <p className="text-sm text-muted-foreground">A sua conta já tem as permissões autorizadas. O token foi invalidado.</p>
            <Button asChild className="w-full"><Link to="/admin/equipa">Abrir gestão de equipa</Link></Button>
          </div>
        ) : !token ? (
          <div className="mt-6 space-y-3" role="alert">
            <XCircle className="text-destructive" size={32} />
            <h2 className="font-semibold">Ligação de convite inválida</h2>
            <p className="text-sm text-muted-foreground">Abra a ligação completa recebida no email ou peça um novo convite ao Gestor Geral.</p>
            <Button asChild variant="outline" className="w-full"><Link to="/home">Voltar ao início</Link></Button>
          </div>
        ) : !user ? (
          <div className="mt-6 space-y-3">
            <p className="rounded-lg bg-accent p-3 text-sm text-accent-foreground">Entre com o email convidado. Se ainda não tem conta, crie-a e confirme o email antes de aceitar.</p>
            <Button className="w-full" onClick={() => goToAuth("/login")}>Entrar para aceitar</Button>
            <Button variant="outline" className="w-full" onClick={() => goToAuth("/cadastro")}>Criar conta com este email</Button>
          </div>
        ) : (
          <div className="mt-6 space-y-5">
            <div className="rounded-lg border border-border p-4 text-sm">
              <p className="text-muted-foreground">Conta autenticada</p>
              <p className="mt-1 break-all font-medium">{user.email}</p>
              <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground"><ShieldCheck size={15} /> O servidor confirmará o email, a identidade, a validade e a função autorizada.</p>
            </div>
            {error && <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
            <Button className="w-full" onClick={accept} disabled={busy || !user.email_confirmed_at}>
              {busy ? <Loader2 className="animate-spin" /> : <CheckCircle2 />}
              {busy ? "A aceitar…" : "Aceitar convite voluntariamente"}
            </Button>
            {!user.email_confirmed_at && <p className="text-sm text-destructive">Confirme primeiro o email desta conta.</p>}
            <p className="text-xs text-muted-foreground">Ao aceitar, concorda em tornar-se membro operacional com as permissões definidas no convite.</p>
          </div>
        )}
      </section>
    </main>
  );
}
