import { brandMeta } from "@/lib/brand-meta";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { PanelErrorBoundary } from "@/components/PanelErrorBoundary";
import { useState } from "react";
import { ArrowLeft, Store as StoreIcon, Home as HomeIcon, Building2, Loader2, UserPlus, Sparkles, Crown, Wallet, BarChart3, Inbox, ShieldCheck, Gauge, Video } from "lucide-react";
import { AppShell, useStaffCan, useSupportAgent } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { metricsFilters } from "@/lib/operational-metrics.schemas";

export const Route = createFileRoute("/_authenticated/admin-dashboard")({
  head: () => ({ meta: brandMeta([{ title: "Admin · Painel — Live Teká" }]) }),
  beforeLoad: async () => {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) throw redirect({ to: "/login" });
    const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", u.user.id);
    const isAdmin = (roles ?? []).some((r) => r.role === "admin");
    if (!isAdmin) throw redirect({ to: "/perfil" });
  },
  component: AdminHub,
  errorComponent: PanelErrorBoundary,
});

function AdminHub() {
  const canSupport = useSupportAgent();
  const canFinance = useStaffCan("finance.view");
  const canLimitsRead = useStaffCan("limits.read");
  const canLimitsReview = useStaffCan("limits.review");
  const canTeam = useStaffCan("team.read");
  return (
    <AppShell>
      <header className="flex items-center gap-3 px-5 pt-6 pb-4 text-white" style={{ background: "var(--gradient-brand)" }}>
        <Link to="/perfil" className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15"><ArrowLeft size={18} /></Link>
        <div className="flex-1">
          <h1 className="text-lg font-semibold">Painel do Administrador</h1>
          <p className="text-xs text-white/80">Aprovações e gestão de membros</p>
        </div>
        <HomeIcon size={20} />
      </header>

      <div className="cv-auto px-5 py-4 space-y-3">
        {canSupport && (<Button variant="outline" asChild className="h-auto w-full justify-start gap-3 whitespace-normal py-4"><Link to="/admin/comunicacao"><Inbox className="shrink-0 text-primary" /><span>Centro de Comunicação</span></Link></Button>)}
        {canFinance && (<Button variant="outline" asChild className="h-auto w-full justify-start gap-3 whitespace-normal py-4"><Link to="/admin/metricas" search={metricsFilters.parse({})}><BarChart3 className="shrink-0 text-primary" /><span>Métricas e indicadores</span></Link></Button>)}
        {canFinance && (<Button variant="outline" asChild className="h-auto w-full justify-start gap-3 whitespace-normal py-4"><Link to="/admin/beneficiarios"><Wallet className="shrink-0 text-primary" /><span>Beneficiários e dados bancários</span></Link></Button>)}
        {canFinance && (<Button variant="outline" asChild className="h-auto w-full justify-start gap-3 whitespace-normal py-4"><Link to="/admin/auditoria"><ShieldCheck className="shrink-0 text-primary" /><span>Auditoria financeira</span></Link></Button>)}
        {canTeam && (<Button variant="outline" asChild className="h-auto w-full justify-start gap-3 whitespace-normal py-4"><Link to="/admin/equipa"><UserPlus className="shrink-0 text-primary" /><span>Gestão de Equipa</span></Link></Button>)}
        {(canLimitsRead || canLimitsReview) && (<Button variant="outline" asChild className="h-auto w-full justify-start gap-3 whitespace-normal py-4"><Link to="/admin/limites"><Gauge className="shrink-0 text-primary" /><span>Gestão de Limites Financeiros</span></Link></Button>)}
        <Link to="/admin/lojas" className="flex items-center gap-3 rounded-2xl border bg-card p-4 shadow-sm">
          <StoreIcon className="text-primary" />
          <div className="flex-1">
            <p className="font-semibold">Aprovação de Lojas</p>
            <p className="text-xs text-muted-foreground">Revisar lojas pendentes</p>
          </div>
        </Link>
        <Link to="/admin/imobiliarias" className="flex items-center gap-3 rounded-2xl border bg-card p-4 shadow-sm">
          <Building2 className="text-primary" />
          <div className="flex-1">
            <p className="font-semibold">Imobiliárias</p>
            <p className="text-xs text-muted-foreground">Agências, imóveis e taxas de live</p>
          </div>
        </Link>
        <Link to="/admin-crm" className="flex items-center gap-3 rounded-2xl border bg-card p-4 shadow-sm">
          <Sparkles className="text-primary" />
          <div className="flex-1">
            <p className="font-semibold">CRM · Assinaturas</p>
            <p className="text-xs text-muted-foreground">Aprovar planos CRM e comprovativos</p>
          </div>
        </Link>
        <Link to="/admin/subscricoes" className="flex items-center gap-3 rounded-2xl border bg-card p-4 shadow-sm">
          <Crown className="text-primary" />
          <div className="flex-1">
            <p className="font-semibold">Subscrições de parceiros</p>
            <p className="text-xs text-muted-foreground">Estados, referências Multicaixa e reprocessamento</p>
          </div>
        </Link>
        {canFinance && (<Link to="/admin/financeiro" className="flex items-center gap-3 rounded-2xl border bg-card p-4 shadow-sm">
          <Wallet className="text-primary" />
          <div className="flex-1">
            <p className="font-semibold">Financeiro</p>
            <p className="text-xs text-muted-foreground">Vendas, comissões, taxas, subscrições e saques</p>
          </div>
        </Link>)}
        <Link to="/admin/tarifario" className="flex items-center gap-3 rounded-2xl border bg-card p-4 shadow-sm">
          <Wallet className="text-primary" />
          <div className="flex-1">
            <p className="font-semibold">Tarifário de entrega</p>
            <p className="text-xs text-muted-foreground">Tarifa base, preço por km, mínimos e regras por classe</p>
          </div>
        </Link>
        <Link to="/admin/aprendizagem" className="flex items-center gap-3 rounded-2xl border bg-card p-4 shadow-sm">
          <Video className="text-primary" />
          <div className="flex-1">
            <p className="font-semibold">Vídeos de ajuda</p>
            <p className="text-xs text-muted-foreground">Gerir o Centro de Aprendizagem</p>
          </div>
        </Link>
      </div>

      <MembersManagement />
    </AppShell>
  );
}

function MembersManagement() {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [phone, setPhone] = useState("");
  const [creating, setCreating] = useState(false);

  const invite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !name) return toast.error("E-mail e nome são obrigatórios.");
    setCreating(true);
    const { error } = await supabase.rpc("admin_create_store_for_email" as never, {
      _email: email, _name: name, _category: category || null, _phone: phone || null, _activate: true,
    } as never);
    setCreating(false);
    if (error) return toast.error(error.message);
    toast.success("Loja criada e ativada.");
    setEmail(""); setName(""); setCategory(""); setPhone("");
  };

  return (
    <section className="cv-auto px-5 py-4 space-y-4">
      <form onSubmit={invite} className="rounded-2xl border bg-card p-4 space-y-2">
        <div className="flex items-center gap-2">
          <UserPlus className="text-primary" size={18} />
          <h3 className="font-semibold">Adicionar loja manualmente</h3>
        </div>
        <p className="text-xs text-muted-foreground">O e-mail deve corresponder a um utilizador já registado.</p>
        <Input placeholder="E-mail do dono" value={email} onChange={(e) => setEmail(e.target.value)} type="email" required />
        <Input placeholder="Nome da loja" value={name} onChange={(e) => setName(e.target.value)} required />
        <Input placeholder="Categoria (opcional)" value={category} onChange={(e) => setCategory(e.target.value)} />
        <Input placeholder="Telefone (opcional)" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <Button type="submit" disabled={creating} className="w-full">
          {creating ? <Loader2 className="animate-spin" size={16} /> : <UserPlus size={16} />}
          <span className="ml-1">Criar e ativar loja</span>
        </Button>
      </form>
    </section>
  );
}