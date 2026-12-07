import { brandMeta } from "@/lib/brand-meta";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Mail, Lock, Radio, Loader2, Chrome, Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { useAuth } from "@/hooks/use-auth";
import { useT } from "@/lib/i18n";
import { toast } from "sonner";
import {
  checkLoginThrottle,
  registerLoginFailure,
  clearLoginThrottle,
} from "@/lib/auth-throttle.functions";

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>): { next?: "/convite" | "/home" } => ({
    next: search.next === "/convite" ? "/convite" : "/home",
  }),
  head: () => ({
    meta: brandMeta([
      { title: "Entrar — Live Teká" },
      { name: "description", content: "Entre na sua conta Live Teká para acompanhar lives, falar com as lojas, seguir pedidos e gerir a sua loja em Angola." },
      { property: "og:title", content: "Entrar — Live Teká" },
      { property: "og:description", content: "Aceda à sua conta Live Teká para comprar em lives, seguir pedidos e gerir a sua loja." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { property: "og:url", content: "https://www.livemarketplece.live/login" },
    ]),
    links: [{ rel: "canonical", href: "https://www.livemarketplece.live/login" }],
  }),

  component: Login,
});

function Login() {
  const nav = useNavigate();
  const { next = "/home" } = Route.useSearch();
  const { user } = useAuth();
  const [email, setEmail] = useState("");
  const [pwd, setPwd] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPwd, setShowPwd] = useState(false);
  const { t } = useT();

  useEffect(() => {
    if (user) nav({ to: next, replace: true });
  }, [user, nav]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const cleanEmail = email.trim().toLowerCase();
    // Anti-força-bruta: bloqueio temporário após tentativas falhadas.
    try {
      const gate = await checkLoginThrottle({ data: { email: cleanEmail } });
      if (gate.blocked) {
        setBusy(false);
        toast.error(
          `Demasiadas tentativas. Tente novamente em ${Math.ceil(gate.retryAfterSeconds / 60)} min.`,
        );
        return;
      }
    } catch {
      // Falha do serviço de throttle não deve impedir o login legítimo.
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password: pwd,
    });
    setBusy(false);
    if (error) {
      let blockedMsg: string | null = null;
      try {
        const res = await registerLoginFailure({ data: { email: cleanEmail } });
        if (res.blocked) {
          blockedMsg = `Demasiadas tentativas. Conta bloqueada durante ${Math.ceil(res.retryAfterSeconds / 60)} min.`;
        }
      } catch {
        // ignorado — auditoria/throttle nunca bloqueia o fluxo de UI
      }
      // Mensagem genérica: não revela se o e-mail existe.
      toast.error(blockedMsg ?? "E-mail ou senha incorretos");
      return;
    }
    void data;
    void clearLoginThrottle({ data: { email: cleanEmail } }).catch(() => {});
    nav({ to: next, replace: true });
  };

  const onGoogle = async () => {
    setBusy(true);
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: `${window.location.origin}${next === "/convite" ? "/convite" : ""}`,
      extraParams: { prompt: "select_account" },
    });
    setBusy(false);
    if (result.error) {
      toast.error(result.error.message || "Falha ao entrar com Google");
      return;
    }
    if (result.redirected) {
      // Browser will redirect to Google.
      return;
    }
    // Tokens received and session set — navigate home.
    nav({ to: next, replace: true });
  };


  return (
    <div className="mx-auto flex min-h-screen w-full max-w-[480px] flex-col bg-background">
      <div
        className="flex h-56 flex-col items-center justify-center text-white"
        style={{ background: "var(--gradient-brand)" }}
      >
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-md ring-1 ring-white/30">
          <Radio size={28} />
        </div>
        <h1 className="mt-3 text-2xl font-bold">Entrar na Live Teká</h1>
        <p className="text-xs text-white/80">Compre, Converse e Receba.</p>
      </div>
      <form onSubmit={onSubmit} className="-mt-6 flex-1 rounded-t-3xl bg-background px-6 pt-8">
        <h2 className="text-2xl font-bold text-foreground">{t("login")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("login_to_continue")}</p>

        <div className="mt-6 space-y-4">
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
            <Input
              type="email"
              name="email"
              id="email"
              autoComplete="username"
              inputMode="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              className="h-12 pl-10"
              placeholder="seu@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
            <Input
              type={showPwd ? "text" : "password"}
              name="password"
              id="current-password"
              autoComplete="current-password"
              required
              minLength={6}
              className="h-12 pl-10 pr-10"
              placeholder={t("password")}
              value={pwd}
              onChange={(e) => setPwd(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowPwd((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              aria-label={showPwd ? t("hide_password") : t("show_password")}
            >
              {showPwd ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          <div className="flex justify-end">
            <Link to="/recuperar-password" className="text-xs font-medium text-primary">
              {t("forgot_password")}
            </Link>
          </div>
        </div>

        <Button type="submit" disabled={busy} className="mt-6 h-12 w-full rounded-xl text-base font-semibold shadow-[var(--shadow-glow)]">
          {busy ? <Loader2 className="animate-spin" size={18} /> : t("login")}
        </Button>

        <div className="mt-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-border" />
          <span className="text-xs text-muted-foreground">{t("continue")}</span>
          <div className="h-px flex-1 bg-border" />
        </div>

        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={onGoogle}
          className="mt-4 h-12 w-full rounded-xl text-base font-semibold"
        >
          <Chrome size={18} className="mr-2" />
          {t("continue_google")}
        </Button>

        <p className="mt-8 text-center text-sm text-muted-foreground">
          {t("no_account")}{" "}
          <Link to="/cadastro" search={{ next }} className="font-semibold text-primary">{t("create_account")}</Link>
        </p>
      </form>
    </div>
  );
}