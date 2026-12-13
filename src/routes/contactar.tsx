import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Plus, Send } from "lucide-react";
import { brandMeta } from "@/lib/brand-meta";
import { AppShell } from "@/components/AppShell";
import { LiveTekaAvatar } from "@/components/LiveTekaBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { SUPPORT_CATEGORIES, categoryLabel, statusLabel, type SupportCategory } from "@/lib/support";

export const Route = createFileRoute("/contactar")({
  head: () => ({
    meta: brandMeta([
      { title: "Contactar o Live Teká" },
      { name: "description", content: "Envie mensagens, dúvidas, sugestões, reclamações ou propostas diretamente ao Live Teká e acompanhe as respostas." },
      { property: "og:title", content: "Contactar o Live Teká" },
      { property: "og:description", content: "Canal oficial de contacto com a plataforma Live Teká." },
    ]),
  }),
  validateSearch: z.object({ t: z.string().uuid().optional(), novo: z.boolean().optional() }),
  component: Page,
});

type Ticket = { id: string; reference: string; category: string; subject: string; status: string; user_unread: boolean; updated_at: string };

function Page() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const { t, novo } = Route.useSearch();
  if (loading) return <AppShell><div className="flex h-[50vh] items-center justify-center"><Loader2 className="animate-spin" /></div></AppShell>;
  if (!user) return (
    <AppShell>
      <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-6 py-16 text-center">
        <LiveTekaAvatar size={64} />
        <h1 className="text-xl font-bold">Contactar o Live Teká</h1>
        <p className="text-sm text-muted-foreground">Entre na sua conta para enviar uma mensagem e acompanhar as respostas.</p>
        <Button onClick={() => navigate({ to: "/login" })}>Entrar</Button>
      </div>
    </AppShell>
  );
  return (
    <AppShell>
      <div className="mx-auto w-full max-w-3xl px-4 py-6">
        {t ? <Thread id={t} /> : novo ? <NewTicket /> : <MyTickets />}
      </div>
    </AppShell>
  );
}

function Header({ title, back }: { title: string; back?: boolean }) {
  const navigate = useNavigate();
  return (
    <div className="mb-5 flex items-center gap-3">
      {back && <button aria-label="Voltar" onClick={() => navigate({ to: "/contactar", search: {} })}><ArrowLeft size={20} /></button>}
      <LiveTekaAvatar size={44} />
      <div className="min-w-0">
        <h1 className="truncate text-lg font-bold">{title}</h1>
        <p className="text-xs text-muted-foreground">Canal oficial · Live Teká</p>
      </div>
    </div>
  );
}

function MyTickets() {
  const navigate = useNavigate();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["support", "mine"],
    queryFn: async () => {
      const { data, error } = await supabase.from("support_tickets").select("id, reference, category, subject, status, user_unread, updated_at").order("updated_at", { ascending: false });
      if (error) throw error;
      return data as Ticket[];
    },
  });
  return (
    <>
      <Header title="Contactar o Live Teká" />
      <Button className="mb-5 w-full sm:w-auto" onClick={() => navigate({ to: "/contactar", search: { novo: true } })}><Plus size={16} /> Nova mensagem</Button>
      <h2 className="mb-2 text-sm font-semibold text-muted-foreground">As minhas solicitações</h2>
      {isLoading ? <Loader2 className="animate-spin" aria-label="A carregar solicitações" /> : isError ? (
        <div role="alert" className="rounded-xl border border-border p-6 text-center"><p className="text-sm">Não foi possível consultar as solicitações.</p><Button variant="outline" className="mt-3" onClick={() => refetch()}>Tentar novamente</Button></div>
      ) : !data?.length ? (
        <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">Ainda não enviou nenhuma mensagem ao Live Teká.</p>
      ) : (
        <ul className="space-y-2">
          {data.map((tk) => (
            <li key={tk.id}>
              <button onClick={() => navigate({ to: "/contactar", search: { t: tk.id } })} className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border bg-card p-3 text-left">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{tk.subject}</p>
                  <p className="truncate text-xs text-muted-foreground">{tk.reference} · {categoryLabel(tk.category)} · {new Date(tk.updated_at).toLocaleString("pt-PT")}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {tk.user_unread && <span className="h-2.5 w-2.5 rounded-full bg-[var(--live)]" aria-label="Não lida" />}
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[11px]">{statusLabel(tk.status)}</span>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function NewTicket() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [category, setCategory] = useState<SupportCategory>("geral");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const send = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("support_create_ticket", { p_category: category, p_subject: subject, p_body: body });
      if (error) throw error;
      return data as { id: string; reference: string };
    },
    onSuccess: (r) => {
      toast.success(`Mensagem recebida pelo Live Teká · ${r.reference}`);
      qc.invalidateQueries({ queryKey: ["support"] });
      navigate({ to: "/contactar", search: { t: r.id } });
    },
    onError: () => toast.error("Não foi possível enviar. A mensagem não foi registada; tente novamente."),
  });
  const valid = subject.trim().length >= 3 && body.trim().length >= 1;
  return (
    <>
      <Header title="Nova mensagem" back />
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (valid) send.mutate(); }}>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Categoria</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {SUPPORT_CATEGORIES.map((c) => (
              <label key={c.id} className={`cursor-pointer rounded-xl border p-3 text-sm ${category === c.id ? "border-primary bg-accent" : "border-border bg-card"}`}>
                <input type="radio" name="cat" className="sr-only" checked={category === c.id} onChange={() => setCategory(c.id)} />
                <span className="font-semibold">{c.label}</span>
                <span className="block text-xs text-muted-foreground">{c.hint}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div><Label htmlFor="subj">Assunto</Label><Input id="subj" maxLength={160} value={subject} onChange={(e) => setSubject(e.target.value)} /></div>
        <div><Label htmlFor="body">Mensagem</Label><Textarea id="body" rows={6} maxLength={5000} value={body} onChange={(e) => setBody(e.target.value)} /></div>
        <p className="text-xs text-muted-foreground">Os seus dados de conta são associados automaticamente. Anexos ainda não estão disponíveis.</p>
        <Button type="submit" disabled={!valid || send.isPending}>{send.isPending ? <Loader2 className="animate-spin" size={16} /> : <Send size={16} />} Enviar ao Live Teká</Button>
      </form>
    </>
  );
}

function Thread({ id }: { id: string }) {
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const ticket = useQuery({
    queryKey: ["support", "ticket", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("support_tickets").select("id, reference, category, subject, status, user_unread, updated_at").eq("id", id).maybeSingle();
      if (error) throw error;
      return data as Ticket | null;
    },
  });
  const msgs = useQuery({
    queryKey: ["support", "thread", id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("support_my_thread", { p_ticket: id });
      if (error) throw error;
      return data ?? [];
    },
  });
  const reply = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("support_user_reply", { p_ticket: id, p_body: text });
      if (error) throw error;
    },
    onSuccess: () => { setText(""); qc.invalidateQueries({ queryKey: ["support"] }); },
    onError: () => toast.error("Não foi possível enviar a resposta."),
  });
  const tk = ticket.data;
  return (
    <>
      <Header title={tk?.subject ?? "Solicitação"} back />
      {tk && <p className="mb-4 text-xs text-muted-foreground">{tk.reference} · {categoryLabel(tk.category)} · <strong>{statusLabel(tk.status)}</strong></p>}
      {(ticket.isError || msgs.isError) && <div role="alert" className="mb-4 rounded-xl border border-border p-4 text-sm">Não foi possível abrir a conversa. <button className="font-semibold text-primary" onClick={() => { void ticket.refetch(); void msgs.refetch(); }}>Tentar novamente</button></div>}
      {msgs.isPending && <Loader2 className="mx-auto animate-spin" aria-label="A carregar conversa" />}
      <div className="space-y-3">
        {(msgs.data ?? []).map((m) => (
          <div key={m.id} className={`flex ${m.from_live_teka ? "justify-start" : "justify-end"}`}>
            <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${m.from_live_teka ? "rounded-bl-sm border border-border bg-card" : "rounded-br-sm bg-primary text-primary-foreground"}`}>
              {m.from_live_teka && <p className="mb-0.5 text-[11px] font-semibold">Live Teká</p>}
              <p className="whitespace-pre-wrap break-words">{m.body}</p>
              <p className="mt-0.5 text-[10px] opacity-70">{new Date(m.created_at).toLocaleString("pt-PT")}</p>
            </div>
          </div>
        ))}
      </div>
      {tk && tk.status !== "encerrada" && (
        <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) reply.mutate(); }}>
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Escrever resposta…" maxLength={5000} aria-label="Resposta" />
          <Button type="submit" disabled={!text.trim() || reply.isPending} aria-label="Enviar"><Send size={16} /></Button>
        </form>
      )}
    </>
  );
}
