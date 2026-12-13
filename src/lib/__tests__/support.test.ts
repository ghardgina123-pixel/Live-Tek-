import { describe, expect, it } from "vitest";
import { supportReplySchema } from "@/lib/support";
import { conversationUnread, participantInitials } from "@/lib/chat-presentation";

const conversation = {
  customer_id: "customer",
  last_message_at: "2026-12-13T05:00:00.000Z",
  customer_read_at: "2026-12-13T04:00:00.000Z",
  seller_read_at: "2026-12-13T05:00:00.000Z",
  store: { owner_id: "seller" },
};

describe("respostas do atendimento", () => {
  it("aceita uma resposta institucional com estado permitido e remove espaços nas pontas", () => {
    expect(supportReplySchema.parse({ body: "  Resposta do Live Teká  ", status: "respondida" })).toEqual({ body: "Resposta do Live Teká", status: "respondida" });
  });

  it("rejeita uma resposta vazia", () => {
    expect(() => supportReplySchema.parse({ body: "   ", status: "respondida" })).toThrow();
  });

  it("rejeita encerramento através do formulário de resposta", () => {
    expect(() => supportReplySchema.parse({ body: "Resposta", status: "encerrada" })).toThrow();
  });
});

describe("identificação e leitura das conversas", () => {
  it("mostra não lida ao cliente quando há mensagem depois da última leitura", () => {
    expect(conversationUnread(conversation, "customer")).toBe(true);
  });

  it("não mostra não lida ao lojista quando já leu a última mensagem", () => {
    expect(conversationUnread(conversation, "seller")).toBe(false);
  });

  it("nunca expõe indicador de leitura a quem não participa", () => {
    expect(conversationUnread(conversation, "outsider")).toBe(false);
  });

  it("usa iniciais reais quando não existe fotografia", () => {
    expect(participantInitials("António Garcia")).toBe("AG");
    expect(participantInitials("TESTE")).toBe("TE");
  });
});
