import { z } from "zod";

export const SUPPORT_CATEGORIES = [
  { id: "geral", label: "Mensagens gerais", hint: "Contactos gerais e dúvidas sem categoria" },
  { id: "esclarecimentos", label: "Esclarecimentos", hint: "Contas, compras, pagamentos, funcionalidades" },
  { id: "orientacoes", label: "Orientações e apoio", hint: "Lojas, produtos, Lives, encomendas, entregas" },
  { id: "sugestoes", label: "Sugestões e recomendações", hint: "Melhorias e novas ideias" },
  { id: "reclamacoes", label: "Reclamações", hint: "Reclamações dirigidas à plataforma" },
  { id: "parcerias", label: "Parcerias e propostas", hint: "Empresas, investimento, colaboração" },
] as const;
export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number]["id"];

export const SUPPORT_STATUSES = [
  { id: "nova", label: "Nova" },
  { id: "pendente", label: "Pendente" },
  { id: "em_analise", label: "Em análise" },
  { id: "aguardando_utilizador", label: "Aguardando resposta do utilizador" },
  { id: "respondida", label: "Respondida" },
  { id: "encerrada", label: "Encerrada" },
] as const;

export const categoryLabel = (id: string) => SUPPORT_CATEGORIES.find((c) => c.id === id)?.label ?? id;
export const statusLabel = (id: string) => SUPPORT_STATUSES.find((s) => s.id === id)?.label ?? id;
export const OPEN_STATUSES = ["nova", "pendente", "em_analise"];

export const supportReplySchema = z.object({
  body: z.string().trim().min(1).max(5000),
  status: z.enum(["respondida", "aguardando_utilizador", "em_analise"]),
});
