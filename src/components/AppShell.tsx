import { Link, useLocation } from "@tanstack/react-router";
import { Home, Store, Play, ShoppingCart, User, Sparkles, GraduationCap, LayoutDashboard, BarChart3, Users, Wallet, ShieldCheck, Gauge, Building2, Truck, Video, MessageCircle, Headphones, Inbox } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { ThemeToggle } from "@/components/ThemeToggle";
import { metricsFilters } from "@/lib/operational-metrics.schemas";
import { useCartCount } from "@/lib/cart-store";
import { useT } from "@/lib/i18n";
import { useEffect, useState, type ReactNode } from "react";

const tabs = [
  { to: "/home", icon: Home, key: "nav_home" },
  { to: "/lojas", icon: Store, key: "nav_stores" },
  { to: "/servicos", icon: Sparkles, key: "nav_stores", label: "Serviços" },
  { to: "/shorts", icon: Play, key: "nav_shorts" },
  { to: "/carrinho", icon: ShoppingCart, key: "nav_cart" },
  { to: "/perfil", icon: User, key: "nav_profile" },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const count = useCartCount();
  const { t } = useT();
  const [lojistaLiveOpen, setLojistaLiveOpen] = useState(false);

  useEffect(() => {
    const handleLivePanelChange = (event: Event) => {
      const detail = (event as CustomEvent<{ open?: boolean }>).detail;
      setLojistaLiveOpen(Boolean(detail?.open));
    };
    window.addEventListener("lojista-live-panel-change", handleLivePanelChange);
    return () => window.removeEventListener("lojista-live-panel-change", handleLivePanelChange);
  }, []);

  // A experiência de transmissão ocupa todo o viewport e fornece os seus
  // próprios controlos. A navegação global não deve competir com o vídeo.
  if (/^\/live\/[^/]+\/?$/.test(pathname)) {
    return <>{children}</>;
  }

  const hasFullscreenLojistaLive = pathname === "/lojista/lives" && lojistaLiveOpen;

  return (
    <div className={hasFullscreenLojistaLive ? "" : "lg:pl-64"}>
    {!hasFullscreenLojistaLive && <DesktopSidebar pathname={pathname} cartCount={count} labelFor={(key) => t(key)} />}
    <div
      className={
        hasFullscreenLojistaLive
          ? "flex min-h-dvh w-full flex-col overflow-hidden bg-background"
          : "mx-auto flex min-h-dvh w-full max-w-[480px] flex-col bg-background pb-20 md:max-w-3xl lg:max-w-7xl lg:pb-8"
      }
    >
      <main>{children}</main>
      {!hasFullscreenLojistaLive && (
        <nav
          aria-label="Live Teká"
          className="fixed bottom-0 left-1/2 z-40 w-full max-w-[480px] -translate-x-1/2 border-t border-border bg-card/95 md:max-w-3xl lg:hidden"
        >
          <ul className="grid grid-cols-6">
            {tabs.map((tab) => {
              const { to, icon: Icon, key } = tab;
              const label = "label" in tab ? tab.label : t(key);
              const active = pathname === to || (to !== "/home" && pathname.startsWith(to));
              return (
                <li key={to}>
                  <Link
                    to={to}
                    className="relative flex flex-col items-center gap-1 py-3 text-[10px]"
                  >
                    <div className={active ? "text-brand" : "text-muted-foreground"}>
                      <Icon size={20} strokeWidth={active ? 2.4 : 1.8} />
                      {to === "/carrinho" && count > 0 && (
                        <span className="absolute right-[calc(50%-18px)] top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--live)] px-1 text-[9px] font-bold text-white">
                          {count}
                        </span>
                      )}
                    </div>
                    <span
                      className={`truncate ${active ? "font-semibold text-brand" : "text-muted-foreground"}`}
                    >
                      {label}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </div>
    </div>
  );
}

function useIsAdmin() {
  const { user } = useAuth();
  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => {
    if (!user) { setIsAdmin(false); return; }
    supabase.from("user_roles").select("role").eq("user_id", user.id)
      .then(({ data }) => setIsAdmin((data ?? []).some((r) => r.role === "admin")));
  }, [user?.id]);
  return isAdmin;
}

const linkCls = (active: boolean) =>
  `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
    active ? "bg-sidebar-primary text-sidebar-primary-foreground font-semibold" : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
  }`;

/** Navegação lateral para computador; no telemóvel mantém-se a barra inferior. */
export function useSupportAgent() {
  const { user } = useAuth();
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    if (!user) { setAllowed(false); return; }
    let active = true;
    supabase.rpc("support_is_agent").then(({ data }) => { if (active) setAllowed(data === true); });
    return () => { active = false; };
  }, [user?.id]);
  return allowed;
}

/** Permissão de equipa confirmada pela base de dados; serve só para decidir o que a navegação mostra. */
export function useStaffCan(permission: string) {
  const { user } = useAuth();
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    if (!user) { setAllowed(false); return; }
    let active = true;
    supabase.rpc("staff_can", { _permission: permission }).then(({ data }) => { if (active) setAllowed(data === true); });
    return () => { active = false; };
  }, [user?.id, permission]);
  return allowed;
}

function DesktopSidebar({ pathname, cartCount, labelFor }: { pathname: string; cartCount: number; labelFor: (k: (typeof tabs)[number]["key"]) => string }) {
  const isAdmin = useIsAdmin();
  const canSupport = useSupportAgent();
  const canFinance = useStaffCan("finance.view");
  const canLimitsRead = useStaffCan("limits.read");
  const canLimitsReview = useStaffCan("limits.review");
  const canTeam = useStaffCan("team.read");
  const { user } = useAuth();
  const is = (to: string) => pathname === to || (to !== "/home" && pathname.startsWith(to));
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground lg:flex">
      <Link to="/home" className="flex items-center gap-2 px-5 py-5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[image:var(--gradient-brand)] text-sm font-extrabold text-white ring-1 ring-white/15">LT</span>
        <span className="leading-tight"><span className="block text-base font-bold text-sidebar-accent-foreground">Live Teká</span><span className="text-[11px] text-sidebar-foreground/60">Venda em tempo real</span></span>
      </Link>
      <nav aria-label="Navegação principal" className="flex-1 space-y-6 overflow-y-auto px-3 pb-4">
        <div className="space-y-1">
          <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-sidebar-foreground/50">Explorar</p>
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <Link key={tab.to} to={tab.to} className={linkCls(is(tab.to))}>
                <Icon size={17} /> <span className="flex-1">{"label" in tab ? tab.label : labelFor(tab.key)}</span>
                {tab.to === "/carrinho" && cartCount > 0 && <span className="rounded-full bg-[var(--live)] px-1.5 text-[10px] font-bold text-white">{cartCount}</span>}
              </Link>
            );
          })}
          <Link to="/aprender" className={linkCls(is("/aprender"))}><GraduationCap size={17} /> Centro de Aprendizagem</Link>
          {user && <Link to="/chat" className={linkCls(is("/chat"))}><MessageCircle size={17} /> Mensagens</Link>}
          <Link to="/contactar" className={linkCls(is("/contactar"))}><Headphones size={17} /> Contactar o Live Teká</Link>
        </div>
        {canSupport && !isAdmin && (
          <div className="space-y-1">
            <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-sidebar-foreground/50">Gestão</p>
            <Link to="/admin/comunicacao" className={linkCls(is("/admin/comunicacao"))}><Inbox size={17} /> Centro de Comunicação</Link>
          </div>
        )}
        {user && (
          <div className="space-y-1">
            <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-sidebar-foreground/50">Trabalho</p>
            <Link to="/lojista" className={linkCls(is("/lojista"))}><LayoutDashboard size={17} /> Painel do lojista</Link>
            <Link to="/entregador" className={linkCls(is("/entregador"))}><Truck size={17} /> Entregas</Link>
            <Link to="/afiliados" className={linkCls(is("/afiliados"))}><Users size={17} /> Afiliados</Link>
          </div>
        )}
        {isAdmin && (
          <div className="space-y-1">
            <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-sidebar-foreground/50">Gestão</p>
            <Link to="/admin-dashboard" className={linkCls(pathname === "/admin-dashboard")}><Gauge size={17} /> Painel de gestão</Link>
            {canSupport && (<Link to="/admin/comunicacao" className={linkCls(is("/admin/comunicacao"))}><Inbox size={17} /> Centro de Comunicação</Link>)}
            {canFinance && (<Link to="/admin/metricas" search={metricsFilters.parse({})} className={linkCls(is("/admin/metricas"))}><BarChart3 size={17} /> Métricas</Link>)}
            <Link to="/admin/lojas" className={linkCls(is("/admin/lojas"))}><Store size={17} /> Aprovação de lojas</Link>
            <Link to="/admin/imobiliarias" className={linkCls(is("/admin/imobiliarias"))}><Building2 size={17} /> Imobiliárias</Link>
            {canFinance && (<Link to="/admin/financeiro" className={linkCls(is("/admin/financeiro"))}><Wallet size={17} /> Financeiro</Link>)}
            {canFinance && (<Link to="/admin/beneficiarios" className={linkCls(is("/admin/beneficiarios"))}><Wallet size={17} /> Beneficiários</Link>)}
            {canFinance && (<Link to="/admin/auditoria" className={linkCls(is("/admin/auditoria"))}><ShieldCheck size={17} /> Auditoria</Link>)}
            {(canLimitsRead || canLimitsReview) && (<Link to="/admin/limites" className={linkCls(is("/admin/limites"))}><Gauge size={17} /> Limites</Link>)}
            {canTeam && (<Link to="/admin/equipa" className={linkCls(is("/admin/equipa"))}><Users size={17} /> Equipa</Link>)}
            <Link to="/admin/aprendizagem" className={linkCls(is("/admin/aprendizagem"))}><Video size={17} /> Vídeos de ajuda</Link>
          </div>
        )}
      </nav>
      <div className="border-t border-sidebar-border p-3">
        <p className="px-1 pb-2 text-[10px] font-bold uppercase tracking-wider text-sidebar-foreground/50">Aparência</p>
        <ThemeToggle compact />
      </div>
    </aside>
  );
}

export function StoreCover({
  gradient,
  emoji,
  className = "",
}: {
  gradient: string;
  emoji: string;
  className?: string;
}) {
  return (
    <div className={`flex items-center justify-center bg-gradient-to-br ${gradient} ${className}`}>
      <span className="text-5xl drop-shadow-lg">{emoji}</span>
    </div>
  );
}
