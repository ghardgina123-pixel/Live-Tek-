export const PERMISSION_LABELS: Record<string, string> = {
  "finance.view": "Consultar informação financeira",
  "finance.prepare": "Preparar operações financeiras",
  "finance.approve": "Aprovar operações financeiras",
  "finance.process": "Processar operações financeiras",
  "finance.reject": "Rejeitar operações financeiras",
  "finance.invoice.register": "Registar faturas externas",
  "limits.read": "Consultar limites",
  "limits.review": "Aprovar ou rejeitar propostas de limites",
  "support.manage": "Atender e gerir solicitações do Centro de Comunicação",
  "team.read": "Consultar equipa",
  "team.manage": "Gerir membros e propor alterações",
  "team.approve": "Rever propostas da equipa",
};

export const CATEGORY_LABELS: Record<string, string> = {
  contabilista: "Contabilista",
  financeiro: "Financeiro",
  gestor: "Gestor operacional",
  aprovador_limites: "Aprovador exclusivo de limites",
};

export const CATEGORY_PERMISSIONS: Record<string, string[]> = {
  contabilista: ["finance.view", "finance.invoice.register"],
  financeiro: ["finance.view", "finance.prepare", "finance.approve", "finance.process", "finance.reject", "limits.read"],
  gestor: ["team.read", "team.manage", "team.approve", "limits.read", "support.manage"],
  aprovador_limites: ["limits.review"],
};

export const STATUS_LABELS: Record<string, string> = {
  pending: "Pendente",
  accepted: "Aceite",
  active: "Ativo",
  suspended: "Suspenso",
  revoked: "Revogado",
  approved: "Aprovado",
  rejected: "Rejeitado",
  queued: "Na fila de envio",
  failed: "Falha no envio",
  suppressed: "Email suprimido",
  not_queued: "Não enfileirado",
};

export function permissionLabel(permission: string) {
  return PERMISSION_LABELS[permission] ?? permission;
}
