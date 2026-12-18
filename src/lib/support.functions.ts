import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { OPEN_STATUSES, SUPPORT_CATEGORIES } from "./support";

const filters = z.object({ q: z.string().max(160).default(""), category: z.string().default(""), status: z.string().default(""), page: z.number().int().min(1).max(10000).default(1) });
export const getSupportInbox = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator(filters).handler(async ({ context, data }) => {
  setResponseHeader("Cache-Control", "private, no-store");
  const client = context.supabase;
  const allowed = await client.rpc("support_is_agent");
  if (allowed.error) throw new Error("Não foi possível verificar o acesso.");
  if (!allowed.data) return { allowed: false as const };
  const needle = data.q.trim().replace(/[,%()\\]/g, " ");
  const people = needle ? await client.from("public_profiles").select("id").ilike("display_name", `%${needle}%`).limit(50) : null;
  if (people?.error) throw new Error("Não foi possível pesquisar o remetente.");
  let query = client.from("support_tickets").select("id,reference,user_id,category,subject,status,created_at,updated_at", { count: "exact" });
  if (data.category) query = query.eq("category", data.category);
  if (data.status === "abertas") query = query.in("status", OPEN_STATUSES);
  else if (data.status) query = query.eq("status", data.status);
  if (needle) {
    const ids = people?.data?.map((p) => p.id) ?? [];
    query = query.or(`subject.ilike.%${needle}%,reference.ilike.%${needle}%${ids.length ? `,user_id.in.(${ids.join(",")})` : ""}`);
  }
  const result = await query.order("updated_at", { ascending: false }).range((data.page - 1) * 25, data.page * 25 - 1);
  if (result.error) throw new Error("Não foi possível consultar as solicitações.");
  const ticketIds = (result.data ?? []).map((t) => t.id);
  const assigned = ticketIds.length ? await client.rpc("support_agent_assignments", { p_tickets: ticketIds }) : null;
  if (assigned?.error) throw new Error("Não foi possível consultar os responsáveis internos.");
  const assignedTo = (id: string) => assigned?.data?.find((a) => a.ticket_id === id)?.assigned_to ?? null;
  const ids = [...new Set((result.data ?? []).flatMap((t) => { const a = assignedTo(t.id); return [t.user_id, ...(a ? [a] : [])]; }))];
  const profiles = ids.length ? await client.from("public_profiles").select("id,display_name,avatar_url").in("id", ids) : null;
  if (profiles?.error) throw new Error("Não foi possível consultar os nomes.");
  const counts = await Promise.all(SUPPORT_CATEGORIES.map(async (c) => {
    const r = await client.from("support_tickets").select("id", { count: "exact", head: true }).eq("category", c.id).in("status", OPEN_STATUSES);
    if (r.error) throw new Error("Não foi possível consultar os pendentes.");
    return { category: c.id, count: r.count ?? 0 };
  }));
  const rows = (result.data ?? []).map((t) => { const assigned_to = assignedTo(t.id); return { ...t, assigned_to, sender: profiles?.data?.find((p) => p.id === t.user_id)?.display_name ?? "Utilizador", responsible: profiles?.data?.find((p) => p.id === assigned_to)?.display_name ?? null }; });
  return { allowed: true as const, rows, counts, total: result.count ?? 0, userId: context.userId };
});

export const getSupportAdminThread = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id: z.string().uuid() })).handler(async ({ context, data }) => {
  setResponseHeader("Cache-Control", "private, no-store");
  const client = context.supabase;
  const allowed = await client.rpc("support_is_agent");
  if (allowed.error || !allowed.data) throw new Error("Acesso reservado ao atendimento autorizado.");
  const found = await client.from("support_tickets").select("id,reference,user_id,category,subject,status,created_at,updated_at").eq("id", data.id).maybeSingle();
  if (found.error || !found.data) throw new Error("Solicitação não encontrada.");
  const assigned = await client.rpc("support_agent_assignments", { p_tickets: [data.id] });
  if (assigned.error) throw new Error("Não foi possível consultar os responsáveis internos.");
  const ticket = { data: { ...found.data, assigned_to: assigned.data?.[0]?.assigned_to ?? null } };
  const [messages, events, sender] = await Promise.all([
    client.from("support_ticket_messages").select("id,author_id,from_staff,body,created_at").eq("ticket_id", data.id).order("created_at", { ascending: false }).limit(200),
    client.from("support_ticket_events").select("id,actor_id,action,from_value,to_value,created_at").eq("ticket_id", data.id).order("created_at", { ascending: false }).limit(100),
    client.from("public_profiles").select("id,display_name").eq("id", ticket.data.user_id).maybeSingle(),
  ]);
  if (messages.error || events.error || sender.error) throw new Error("Não foi possível consultar o atendimento.");
  const actors = [...new Set([...(messages.data ?? []).map((m) => m.author_id), ...(events.data ?? []).map((e) => e.actor_id), ...(ticket.data.assigned_to ? [ticket.data.assigned_to] : [])])];
  const profiles = actors.length ? await client.from("public_profiles").select("id,display_name").in("id", actors) : null;
  if (profiles?.error) throw new Error("Não foi possível consultar os responsáveis internos.");
  const name = (id: string) => profiles?.data?.find((p) => p.id === id)?.display_name ?? id;
  return { ticket: { ...ticket.data, sender: sender.data?.display_name ?? "Utilizador", responsible: ticket.data.assigned_to ? name(ticket.data.assigned_to) : null }, messages: (messages.data ?? []).reverse().map((m) => ({ ...m, author: name(m.author_id) })), events: (events.data ?? []).map((e) => ({ ...e, actor: name(e.actor_id) })) };
});
