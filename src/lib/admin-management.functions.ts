import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json, Tables } from "@/integrations/supabase/types";

export type StaffRole = Tables<"staff_roles">;
export type StaffMember = Omit<Tables<"staff_members">, "invite_token_hash">;
export type StaffInvitation = Omit<Tables<"staff_invitations">, "token_hash">;
export type StaffChange = Tables<"staff_change_requests">;
export type WithdrawalLimit = Tables<"withdrawal_limits">;
export type ManagementAudit = Pick<
  Tables<"financial_audit_log">,
  "id" | "actor_id" | "action" | "resource" | "resource_id" | "previous_state" | "new_state" | "created_at" | "result" | "operation_id"
>;

type RpcObject = Record<string, Json>;
type Payload = Record<string, string | number | boolean | string[] | null>;

const permissionNames = [
  "team.read",
  "team.manage",
  "team.approve",
  "limits.read",
  "limits.manage",
  "limits.review",
  "finance.view",
] as const;

function resultObject(data: Json): RpcObject {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("A operação não devolveu uma confirmação válida.");
  }
  return data as RpcObject;
}

function actionError(message: string): Error {
  const known: Record<string, string> = {
    not_authenticated: "Inicie sessão novamente.",
    not_authorized: "Não tem autorização para esta operação.",
    designated_inviter_only: "Apenas o Gestor Geral pode criar ou reemitir convites.",
    self_approval_forbidden: "O autor da proposta não pode aprovar ou rejeitar a própria proposta.",
    self_change_forbidden: "Não pode alterar a sua própria função ou permissões.",
    configuration_changed_reload: "A configuração mudou. Atualize o painel antes de continuar.",
    missing_or_terminal_request: "A proposta já foi decidida ou não existe.",
    member_already_exists: "Já existe um membro ativo ou pendente para esta conta.",
    accepted_invitation_immutable: "Este convite já foi aceite e não pode ser reemitido.",
    verified_bootstrap_reviewer_required: "O primeiro revisor precisa de uma conta existente com email confirmado.",
    bootstrap_permanently_closed: "A nomeação inicial de equipa já foi utilizada.",
    bootstrap_nomination_pending: "Já existe uma nomeação inicial pendente; revogue-a antes de nomear outra pessoa.",
    invitation_changed: "O convite mudou. Atualize o painel antes de continuar.",
    invitation_role_changed: "A função mudou depois do convite. Crie um novo convite.",
    invitation_identity_mismatch: "Este convite pertence a outra conta.",
    inviter_no_longer_authorized: "O Gestor Geral que emitiu o convite já não tem autorização.",
    invalid_invitation: "O convite é inválido, expirou, foi revogado ou pertence a outro email.",
    unsupported_market_currency: "Apenas a configuração de Angola em AOA é suportada.",
    invalid_limit: "Indique valores válidos, com máximo diário igual ou superior ao mínimo.",
  };
  const key = Object.keys(known).find((code) => message.includes(code));
  return new Error(key ? known[key] : "A operação foi recusada. Reveja os dados e tente novamente.");
}

export const getManagementOverview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const permissions: Record<string, boolean> = {};
    for (const permission of permissionNames) {
      const { data, error } = await supabase.rpc("staff_can", { _permission: permission });
      if (error) throw actionError(error.message);
      permissions[permission] = data === true;
    }

    const canTeamRead = permissions["team.read"] === true;
    const canTeamManage = permissions["team.manage"] === true;
    const canTeamApprove = permissions["team.approve"] === true;
    const canLimitsRead = permissions["limits.read"] === true;
    const canLimitsManage = permissions["limits.manage"] === true;
    const canLimitsReview = permissions["limits.review"] === true;
    const canFinanceView = permissions["finance.view"] === true;
    if (!canTeamRead && !canLimitsRead && !canLimitsReview) {
      return {
        roles: [], members: [], invitations: [], changes: [], limits: [], history: [], administrators: [],
        currentUserId: userId,
        canTeamRead, canTeamManage, canTeamApprove, canLimitsRead, canLimitsManage, canLimitsReview,
        canFinanceView, canInvite: false, isAdmin: false,
      };
    }

    const { data: admin, error: adminError } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "admin",
    });
    if (adminError) throw actionError(adminError.message);
    const isAdmin = admin === true;

    let roles: StaffRole[] = [];
    let members: StaffMember[] = [];
    let invitations: StaffInvitation[] = [];
    let changes: StaffChange[] = [];
    let limits: WithdrawalLimit[] = [];
    let history: ManagementAudit[] = [];
    let administrators: { user_id: string; role: string; created_at: string; name: string | null }[] = [];

    if (canTeamRead || canLimitsReview) {
      const response = await supabase
        .from("staff_change_requests")
        .select("id,operation,payload,requested_by,requested_at,status,reviewed_by,reviewed_at,reason,review_reason")
        .order("requested_at", { ascending: false })
        .limit(100);
      if (response.error) throw actionError(response.error.message);
      changes = response.data ?? [];
    }

    if (canTeamRead) {
      const [roleResponse, memberResponse, invitationResponse, auditResponse] = await Promise.all([
        supabase.from("staff_roles").select("id,name,category,permissions,version,created_by,created_at,updated_at").order("name"),
        supabase
          .from("staff_members")
          .select("user_id,role_id,status,permissions,version,invited_by,invited_at,accepted_at,invite_expires_at,invitation_delivery,updated_at")
          .order("invited_at", { ascending: false }),
        supabase
          .from("staff_invitations")
          .select("id,email,bootstrap,nominated_user_id,role_id,role_version,permissions,invited_by,expires_at,version,status,delivery,accepted_by,accepted_at,created_at,updated_at")
          .order("created_at", { ascending: false }),
        supabase
          .from("financial_audit_log")
          .select("id,actor_id,action,resource,resource_id,previous_state,new_state,created_at,result,operation_id")
          .in("resource", ["staff_members", "staff_roles"])
          .order("created_at", { ascending: false })
          .limit(100),
      ]);
      for (const response of [roleResponse, memberResponse, invitationResponse, auditResponse]) {
        if (response.error) throw actionError(response.error.message);
      }
      roles = roleResponse.data ?? [];
      members = memberResponse.data ?? [];
      invitations = invitationResponse.data ?? [];
      history = auditResponse.data ?? [];
    }

    if (canLimitsRead) {
      const [limitResponse, auditResponse] = await Promise.all([
        supabase
          .from("withdrawal_limits")
          .select("currency,min_amount,max_daily_amount,timezone,country_code,market_code,revision,updated_at")
          .order("currency"),
        supabase
          .from("financial_audit_log")
          .select("id,actor_id,action,resource,resource_id,previous_state,new_state,created_at,result,operation_id")
          .eq("resource", "withdrawal_limits")
          .order("created_at", { ascending: false })
          .limit(100),
      ]);
      if (limitResponse.error) throw actionError(limitResponse.error.message);
      if (auditResponse.error) throw actionError(auditResponse.error.message);
      limits = limitResponse.data ?? [];
      history = [...history, ...(auditResponse.data ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at));
    }

    if (isAdmin && canTeamRead) {
      const adminResponse = await supabase
        .from("user_roles")
        .select("user_id,role,created_at")
        .eq("role", "admin")
        .order("created_at");
      if (adminResponse.error) throw actionError(adminResponse.error.message);
      const ids = [...new Set((adminResponse.data ?? []).map((row) => row.user_id))];
      const profileResponse = ids.length
        ? await supabase.from("profiles").select("id,display_name").in("id", ids)
        : { data: [], error: null };
      if (profileResponse.error) throw actionError(profileResponse.error.message);
      administrators = (adminResponse.data ?? []).map((row) => ({
        ...row,
        name: profileResponse.data?.find((profile) => profile.id === row.user_id)?.display_name ?? null,
      }));
    }

    return {
      roles,
      members,
      invitations,
      changes,
      limits,
      history,
      administrators,
      currentUserId: userId,
      canTeamRead,
      canTeamManage,
      canTeamApprove,
      canLimitsRead,
      canLimitsManage,
      canLimitsReview,
      canFinanceView,
      canInvite: canTeamManage && isAdmin && userId === "ec01cf61-f7cb-438e-a864-2e7020198658",
      isAdmin,
    };
  });

export const requestStaffChange = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { operation: "role.save" | "member.permissions"; payload: Payload; reason: string }) => input)
  .handler(async ({ data, context }) => {
    const response = await context.supabase.rpc("admin_request_staff_change", {
      _operation: data.operation,
      _payload: data.payload as Json,
      _reason: data.reason,
    });
    if (response.error) throw actionError(response.error.message);
    return resultObject(response.data);
  });

export const reviewStaffChange = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; approve: boolean; reason: string }) => input)
  .handler(async ({ data, context }) => {
    const response = await context.supabase.rpc("admin_review_staff_change", {
      _id: data.id,
      _approve: data.approve,
      _reason: data.reason,
    });
    if (response.error) throw actionError(response.error.message);
    return resultObject(response.data);
  });

export const inviteStaff = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { email: string; roleId: string; reason: string }) => input)
  .handler(async ({ data, context }) => {
    const response = await context.supabase.rpc("admin_invite_staff", {
      _email: data.email.trim().toLowerCase(),
      _role_id: data.roleId,
      _reason: data.reason,
    });
    if (response.error) throw actionError(response.error.message);
    return resultObject(response.data);
  });

export const revokeStaffInvitation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; version: number; reason: string }) => input)
  .handler(async ({ data, context }) => {
    const response = await context.supabase.rpc("admin_revoke_staff_invitation", {
      _id: data.id,
      _version: data.version,
      _reason: data.reason,
    });
    if (response.error) throw actionError(response.error.message);
    return resultObject(response.data);
  });

export const setStaffStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string; status: "active" | "suspended" | "revoked"; version: number; reason: string }) => input)
  .handler(async ({ data, context }) => {
    const response = await context.supabase.rpc("admin_set_staff_status", {
      _user: data.userId,
      _status: data.status,
      _version: data.version,
      _reason: data.reason,
    });
    if (response.error) throw actionError(response.error.message);
    return resultObject(response.data);
  });

export const proposeWithdrawalLimit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { country: string; market: string; currency: string; min: number; max: number; revision: number; reason: string }) => input)
  .handler(async ({ data, context }) => {
    const response = await context.supabase.rpc("admin_save_withdrawal_limit", {
      _country: data.country,
      _market: data.market,
      _currency: data.currency,
      _min: data.min,
      _max: data.max,
      _revision: data.revision,
      _reason: data.reason,
    });
    if (response.error) throw actionError(response.error.message);
    return resultObject(response.data);
  });

export const reviewWithdrawalLimit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; approve: boolean; reason: string }) => input)
  .handler(async ({ data, context }) => {
    const response = await context.supabase.rpc("admin_review_withdrawal_limit", {
      _id: data.id,
      _approve: data.approve,
      _reason: data.reason,
    });
    if (response.error) throw actionError(response.error.message);
    return resultObject(response.data);
  });

export const acceptStaffInvitation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { token: string }) => {
    if (!/^[a-f0-9]{64}$/.test(input.token)) throw new Error("O convite é inválido.");
    return input;
  })
  .handler(async ({ data, context }) => {
    const response = await context.supabase.rpc("accept_staff_invite", { _token: data.token });
    if (response.error) throw actionError(response.error.message);
    return resultObject(response.data);
  });
