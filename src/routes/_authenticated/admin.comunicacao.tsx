import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { z } from "zod";
import { Inbox, Search, Send, ShieldCheck, ArrowLeft, Loader2, History } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { ManagementHeader } from "@/components/ManagementHeader";
import { LiveTekaAvatar } from "@/components/LiveTekaBadge";
import { PanelErrorBoundary } from "@/components/PanelErrorBoundary";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { brandMeta } from "@/lib/brand-meta";
import { supportInboxOptions } from "@/lib/support.queries";
import { getSupportAdminThread } from "@/lib/support.functions";
import { SUPPORT_CATEGORIES, SUPPORT_STATUSES, categoryLabel, statusLabel, supportReplySchema } from "@/lib/support";
import { supabase } from "@/integrations/supabase/client";

const searchSchema = z.object({ q: z.string().default("").catch(""), category: z.string().default("").catch(""), status: z.string().default("abertas").catch("abertas"), page: z.number().int().default(1).catch(1), t: z.string().uuid().optional() });
export const Route = createFileRoute("/_authenticated/admin/comunicacao")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => ({ q: search.q.slice(0,160), category: search.category, status: search.status, page: Math.max(1, Math.min(10000, search.page)) }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(supportInboxOptions(deps)),
  head: () => ({ meta: brandMeta([{ title: "Centro de Comunicação — Live Teká" }, { name: "description", content: "Atendimento institucional, solicitações e recomendações por categoria." }, { property: "og:title", content: "Centro de Comunicação — Live Teká" }, { property: "og:description", content: "Gestão protegida do atendimento Live Teká." }, { name: "robots", content: "noindex" }]) }),
  component: Page,
  errorComponent: PanelErrorBoundary,
  notFoundComponent: () => <p className="p-6">Solicitação não encontrada.</p>,
});
const date = (value: string) => new Date(value).toLocaleString("pt-PT", { timeZone: "Africa/Luanda" });
const selectClass = "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm";
function Page() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const query = useSuspenseQuery(supportInboxOptions({ q: search.q.slice(0,160), category: search.category, status: search.status, page: Math.max(1,Math.min(10000,search.page)) }));
  const data = query.data;
  const [draft, setDraft] = useState(search.q);
  if (!data.allowed) return <AppShell><section className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-3 px-5 text-center"><ShieldCheck size={36} /><h1 className="text-xl font-semibold">Acesso reservado</h1><p className="text-sm text-muted-foreground">Só o Gestor Geral e os agentes expressamente autorizados podem tratar solicitações.</p><Button asChild><Link to="/perfil">Voltar ao perfil</Link></Button></section></AppShell>;
  const totalPending = data.counts.reduce((sum,c) => sum+c.count,0);
  const filter = (values: { category?: string; status?: string; page?: number; q?: string }) => navigate({ search: { ...search, ...values, page: values.page ?? 1, t: undefined } });
  return <AppShell>
    <ManagementHeader title="Centro de Comunicação — Live Teká" refresh={() => { void query.refetch(); }} refreshing={query.isFetching} notifications />
    <div className="space-y-5 px-4 py-5 lg:px-8">
      <div className="flex items-center gap-3"><LiveTekaAvatar size={48} /><div><h2 className="font-semibold">Atendimento institucional</h2><p className="text-xs text-muted-foreground">As respostas públicas são enviadas em nome do Live Teká. Responsáveis ficam apenas no histórico interno.</p></div></div>
      {search.t ? <AdminThread key={search.t} id={search.t} /> : <>
        <section aria-label="Caixas de entrada" className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          <button onClick={() => filter({ category: "" })} aria-pressed={!search.category} className={`rounded-xl border p-4 text-left sm:col-span-2 xl:col-span-3 ${!search.category ? "border-primary bg-accent" : "border-border bg-card"}`}><span className="flex items-center gap-2 font-semibold"><Inbox size={18} /> Todas as caixas <span className="ml-auto rounded-full bg-muted px-2 text-sm">{totalPending} pendentes</span></span></button>
          {SUPPORT_CATEGORIES.map((c) => <button key={c.id} aria-pressed={search.category===c.id} onClick={() => filter({ category: c.id })} className={`rounded-xl border p-4 text-left ${search.category===c.id ? "border-primary bg-accent" : "border-border bg-card"}`}><span className="flex items-start justify-between gap-2 text-sm font-semibold">{c.label}<span className="shrink-0 rounded-full bg-muted px-2 text-xs">{data.counts.find((x) => x.category===c.id)?.count ?? 0}</span></span><span className="mt-1 block text-xs text-muted-foreground">{c.hint}</span></button>)}
        </section>
        <form className="grid gap-3 md:grid-cols-[minmax(0,1fr)_240px_auto]" onSubmit={(e) => { e.preventDefault(); void filter({ q: draft }); }}>
          <div><Label htmlFor="support-search">Pesquisar assunto, remetente ou referência</Label><Input id="support-search" value={draft} maxLength={160} onChange={(e) => setDraft(e.target.value)} placeholder="Pesquisar solicitações…" /></div>
          <div><Label htmlFor="support-status">Estado</Label><select id="support-status" className={selectClass} value={search.status} onChange={(e) => filter({ status: e.target.value })}><option value="">Todos os estados</option><option value="abertas">Pendentes de atendimento</option>{SUPPORT_STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></div>
          <Button type="submit" className="self-end"><Search size={16} /> Pesquisar</Button>
        </form>
        <section aria-label="Solicitações" className="space-y-2">
          <p className="text-xs text-muted-foreground">{data.total} solicitações encontradas · página {search.page}</p>
          {!data.rows.length ? <p className="rounded-xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">Nenhuma solicitação encontrada nesta caixa.</p> : data.rows.map((tk) => <Link key={tk.id} to="/admin/comunicacao" search={{ ...search, t: tk.id }} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 rounded-xl border border-border bg-card p-4"><div className="min-w-0"><p className="truncate font-semibold">{tk.subject}</p><p className="break-words text-xs text-muted-foreground">{tk.reference} · {tk.sender} · {categoryLabel(tk.category)}</p><p className="mt-1 text-xs text-muted-foreground">{date(tk.updated_at)} · {tk.responsible ?? "Sem responsável"}</p></div><span className="max-w-32 self-start rounded-full bg-muted px-2 py-1 text-center text-[11px]">{statusLabel(tk.status)}</span></Link>)}
          <div className="flex items-center justify-between gap-2"><Button variant="outline" disabled={search.page<=1} onClick={() => filter({ page: search.page-1 })}>Anterior</Button><Button variant="outline" disabled={search.page*25>=data.total} onClick={() => filter({ page: search.page+1 })}>Seguinte</Button></div>
        </section>
      </>}
    </div>
  </AppShell>;
}
function AdminThread({ id }: { id: string }) {
  const fetchThread = useServerFn(getSupportAdminThread);
  const qc = useQueryClient();
  const navigate = Route.useNavigate();
  const search = Route.useSearch();
  const [body,setBody] = useState("");
  const [replyStatus,setReplyStatus] = useState("respondida");
  const query = useQuery({ queryKey:["support-admin","thread",id], queryFn:() => fetchThread({ data:{ id } }), gcTime:0 });
  const refresh = () => { void qc.invalidateQueries({ queryKey:["support-admin"] }); void qc.invalidateQueries({ queryKey:["support"] }); };
  const update = useMutation({ mutationFn:async (values:{ status?:string; category?:string; assign?:boolean }) => { const r=await supabase.rpc("support_agent_update", { p_ticket:id, ...(values.status ? {p_status:values.status} : {}), ...(values.category ? {p_category:values.category} : {}), p_assign_me:values.assign ?? false }); if(r.error) throw r.error; }, onSuccess:() => { toast.success("Solicitação atualizada."); refresh(); }, onError:() => toast.error("Não foi possível atualizar a solicitação.") });
  const reply = useMutation({ mutationFn:async () => { const valid=supportReplySchema.parse({ body,status:replyStatus }); const r=await supabase.rpc("support_agent_reply", {p_ticket:id,p_body:valid.body,p_status:valid.status}); if(r.error) throw r.error; }, onSuccess:() => { setBody(""); toast.success("Resposta guardada em nome do Live Teká."); refresh(); }, onError:() => toast.error("A resposta não foi guardada. Tente novamente.") });
  if(query.isPending) return <Loader2 className="animate-spin" aria-label="A carregar solicitação" />;
  if(query.isError || !query.data) return <div role="alert" className="rounded-xl border p-5"><p>Não foi possível consultar a solicitação.</p><Button variant="outline" onClick={() => query.refetch()}>Tentar novamente</Button></div>;
  const { ticket:tk,messages,events }=query.data;
  return <section className="space-y-4">
    <Button variant="ghost" onClick={() => navigate({search:{...search,t:undefined}})}><ArrowLeft size={16} /> Voltar às caixas</Button>
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 space-y-4">
        <div className="rounded-xl border border-border bg-card p-4"><h2 className="break-words text-lg font-semibold">{tk.subject}</h2><p className="text-xs text-muted-foreground">{tk.reference} · {tk.sender} · {date(tk.created_at)}</p></div>
        <div aria-label="Conversa da solicitação" className="space-y-3">{messages.map((m) => <div key={m.id} className={`flex ${m.from_staff ? "justify-end" : "justify-start"}`}><article className={`max-w-[90%] rounded-xl border border-border p-3 text-sm ${m.from_staff ? "bg-accent" : "bg-card"}`}><p className="mb-1 font-semibold">{m.from_staff ? "Live Teká" : tk.sender}</p><p className="whitespace-pre-wrap break-words">{m.body}</p><p className="mt-2 text-[10px] text-muted-foreground">{date(m.created_at)}{m.from_staff ? ` · Responsável interno: ${m.author}` : ""}</p></article></div>)}</div>
        <form className="space-y-3 rounded-xl border border-border bg-card p-4" onSubmit={(e) => {e.preventDefault();reply.mutate();}}><h3 className="font-semibold">Responder como Live Teká</h3><Label htmlFor="staff-reply">Resposta institucional</Label><Textarea id="staff-reply" rows={5} value={body} maxLength={5000} onChange={(e) => setBody(e.target.value)} /><Label htmlFor="reply-status">Estado após resposta</Label><select id="reply-status" className={selectClass} value={replyStatus} onChange={(e) => setReplyStatus(e.target.value)}>{SUPPORT_STATUSES.filter((s) => ["respondida","aguardando_utilizador","em_analise"].includes(s.id)).map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select><Button disabled={!body.trim() || reply.isPending || update.isPending}><Send size={16} /> Enviar resposta</Button><p className="text-xs text-muted-foreground">O utilizador não vê o seu nome pessoal. A sua autoria fica registada internamente.</p></form>
      </div>
      <aside className="space-y-4"><div className="space-y-3 rounded-xl border border-border bg-card p-4"><h3 className="font-semibold">Gestão do atendimento</h3><Label htmlFor="ticket-category">Categoria</Label><select id="ticket-category" className={selectClass} value={tk.category} disabled={update.isPending} onChange={(e) => update.mutate({category:e.target.value})}>{SUPPORT_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select><Label htmlFor="ticket-status">Estado da solicitação</Label><select id="ticket-status" className={selectClass} value={tk.status} disabled={update.isPending} onChange={(e) => update.mutate({status:e.target.value})}>{SUPPORT_STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select><p className="break-words text-xs text-muted-foreground">Responsável: {tk.responsible ?? "Sem responsável"}</p><Button variant="outline" className="w-full" disabled={update.isPending} onClick={() => update.mutate({assign:true})}>Assumir atendimento</Button></div>
        <div className="rounded-xl border border-border bg-card p-4"><h3 className="mb-3 flex items-center gap-2 font-semibold"><History size={16} /> Histórico interno</h3><ol className="space-y-3">{events.map((event) => <li key={event.id} className="border-l-2 border-border pl-3 text-xs"><p className="font-semibold">{{created:"Solicitação criada",reply:"Resposta institucional",user_reply:"Resposta do utilizador",reclassified:"Categoria alterada",status:"Estado alterado",assigned:"Responsável atribuído"}[event.action] ?? event.action}</p><p className="break-words text-muted-foreground">{event.action==="reclassified" ? `${categoryLabel(event.from_value ?? "")} → ${categoryLabel(event.to_value ?? "")}` : event.action==="status" || event.action==="reply" || event.action==="user_reply" ? `${statusLabel(event.from_value ?? "")} → ${statusLabel(event.to_value ?? "")}` : ""}</p><p className="mt-1 break-words text-muted-foreground">{event.actor} · {date(event.created_at)}</p></li>)}</ol></div>
      </aside>
    </div>
  </section>;
}
