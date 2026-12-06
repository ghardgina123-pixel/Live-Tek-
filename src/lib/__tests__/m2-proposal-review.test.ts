import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Source-only regression checks. No DB connection, SQL execution or email sending.
const sql = readFileSync('docs/finance/m2-seguranca-final-2026-12-01.sql', 'utf8');
const active = sql.replace(/--[^\n]*/g, '');
function body(name: string) {
  const result = active.match(new RegExp(`CREATE FUNCTION public\\.${name}\\([\\s\\S]*?AS \\$fn\\$([\\s\\S]*?)\\$fn\\$;`));
  if (!result?.[1]) throw new Error(`missing_function:${name}`);
  return result[1];
}
const inviter = body('admin_invite_staff');
const can = body('staff_can');
const accept = body('accept_staff_invite');

describe('M2 reviewed source safeguards — not database validation', () => {
  it('keeps only the correct manager email, excluding the erroneous 370', () => {
    expect(body('staff_inviter_valid')).toContain("u.email))='antoniogarciagarcia375@gmail.com'");
    expect(active).not.toContain('antoniogarciagarcia370@gmail.com');
  });
  it('pins the invitation issuer to the protected UUID and verified auth identity', () => {
    expect(body('staff_inviter_valid')).toContain("_user='ec01cf61-f7cb-438e-a864-2e7020198658'::uuid");
    expect(body('staff_inviter_valid')).toContain('u.email_confirmed_at IS NOT NULL');
    expect(inviter).toContain('a:=public.staff_invite_authorize()');
  });
  it('requires active staff instead of falling back to generic admin access', () => {
    expect(can).toContain("IF m.status<>'active' THEN RETURN false");
    expect(can).not.toContain("RETURN public.has_role(a,'admin');");
    expect(can).toContain('RETURN public.staff_inviter_valid(a) AND _permission=ANY');
  });
  it('requires permission subsets of the assigned role', () => {
    expect(can).toContain('m.permissions <@ r.permissions');
    expect(body('admin_request_staff_change')).toContain('perms <@ r.permissions');
  });
  it('keeps the limit reviewer restricted to limits.review and no admin inheritance', () => {
    expect(can).toContain("RETURN _permission='limits.review'");
    expect(can).toContain("m.permissions=ARRAY['limits.review']::text[]");
    expect(can).toContain("AND NOT public.has_role(a,'admin')");
    expect(body('staff_permissions_valid')).toContain("_category='aprovador_limites' THEN _permissions=ARRAY['limits.review']");
  });
  it('has no misspelled limit reviewer category', () => {
    expect(active).not.toContain('apronal_limites');
    expect(active).toContain("'aprovador_limites'");
  });
  it('does not create personal accounts or admin roles', () => {
    expect(active).not.toMatch(/INSERT\s+INTO\s+(auth\.users|public\.user_roles|public\.profiles)/i);
    expect(active).not.toMatch(/UPDATE\s+(auth\.users|public\.user_roles)/i);
  });
  it('creates an explicit bootstrap role with team-only review permissions', () => {
    expect(active).toContain("'Revisor inicial de equipa','gestor',ARRAY['team.read','team.approve']");
    expect(inviter).toContain('verified_bootstrap_reviewer_required');
  });
  it('bootstrap nomination requires a different non-admin verified person', () => {
    expect(inviter).toContain("t=a OR public.has_role(t,'admin')");
    expect(inviter).toContain('u.id=t AND u.email_confirmed_at IS NOT NULL');
    expect(inviter).toContain('bootstrap_nomination_pending');
  });
  it('permanently closes bootstrap after accepted invitation even if membership is revoked', () => {
    for (const text of [inviter, accept]) {
      expect(text).toContain("x.bootstrap AND x.status='accepted'");
      expect(text).toContain('bootstrap_permanently_closed');
    }
    expect(inviter).toContain('accepted_invitation_immutable');
  });
  it('protects bootstrap templates from reviewed role edits or direct reassignment', () => {
    for (const name of ['admin_request_staff_change', 'admin_review_staff_change']) {
      expect(body(name)).toContain('bootstrap_template_immutable');
      expect(body(name)).toContain('bootstrap_invitation_only');
    }
  });
  it('rejects self-review through both the RPC and the request trigger', () => {
    expect(body('admin_review_staff_change')).toContain("q.requested_by=a THEN RAISE EXCEPTION 'self_approval_forbidden'");
    expect(body('staff_request_immutable_guard')).toContain('NEW.reviewed_by=OLD.requested_by');
  });
  it('rejects self-elevation and stale permission requests', () => {
    expect(body('admin_request_staff_change')).toContain("(_payload->>'user_id')::uuid=a");
    expect(body('admin_review_staff_change')).toContain('target IN (a,q.requested_by)');
    expect(body('admin_review_staff_change')).toContain('m.version IS DISTINCT FROM');
  });
  it('generates 256-bit tokens and stores only their SHA-256 digest in invitation rows', () => {
    expect(inviter).toContain("extensions.gen_random_bytes(32)");
    expect(inviter).toContain("extensions.digest(token,'sha256')");
    expect(inviter).toContain("to_jsonb(i)-'token_hash'");
  });
  it('never returns token or queue payload from the browser-accessible invitation RPC', () => {
    const returns = inviter.match(/RETURN\s+jsonb_build_object\([\s\S]*?\);/g);
    expect(returns).toHaveLength(2);
    for (const response of returns ?? []) expect(response).not.toMatch(/'token'|token,|'payload'|'html'|'text'/);
    expect(returns?.[1]).toContain("'delivery','queued'");
  });
  it('uses the existing transactional queue and fails if enqueue is not confirmed', () => {
    expect(inviter).toContain("public.enqueue_email('transactional_emails'");
    expect(inviter).toContain("IF queued IS NULL THEN RAISE EXCEPTION 'invitation_queue_failed'");
    expect(inviter).toContain('staff-invite:');
  });
  it('does not grant browser or service callers internal recipient and delivery helpers', () => {
    const grants = [...active.matchAll(/GRANT EXECUTE ON FUNCTION([\s\S]*?)TO\s+(authenticated|service_role)/g)].map((m) => m[1]).join('\n');
    expect(grants).not.toContain('staff_invitation_recipient');
    expect(grants).not.toContain('staff_invitation_delivery');
  });
  it('acceptance requires verified identity, matching email/hash and a pending unexpired invitation', () => {
    expect(accept).toContain('u.id=a AND u.email_confirmed_at IS NOT NULL');
    expect(accept).toContain("email=e AND status='pending' FOR UPDATE");
    expect(accept).toContain('i.expires_at<=clock_timestamp()');
    expect(accept).toContain("i.token_hash<>extensions.digest(_token,'sha256')");
    expect(accept).toContain("status='accepted',token_hash=NULL,accepted_by=a");
  });
  it('pins existing-account invitations to the nominated UUID, not only the email', () => {
    expect(inviter).toContain('bootstrap,nominated_user_id)');
    expect(inviter).toContain("interval '7 days',is_bootstrap,t)");
    expect(accept).toContain('i.nominated_user_id IS DISTINCT FROM a');
    expect(accept).toContain('invitation_identity_mismatch');
  });
  it('refuses suppressed or unsubscribed recipients before generating the invitation token', () => {
    expect(inviter).toContain('public.suppressed_emails se WHERE se.email=e');
    expect(inviter).toContain('ut.email=e AND ut.used_at IS NOT NULL');
    expect(inviter.indexOf("'reason','email_suppressed'")).toBeLessThan(inviter.indexOf('token:=encode'));
    expect(inviter).toContain("'unsubscribe_token',unsubscribe_token");
  });
  it('rejects invitation acceptance after role changes or issuer revocation', () => {
    expect(accept).toContain('r.version<>i.role_version');
    expect(accept).toContain('public.staff_inviter_valid(i.invited_by)');
  });
  it('does not give the accountant execution or processing authority', () => {
    expect(body('staff_permissions_valid')).toContain("_category='contabilista' AND _permissions && ARRAY['finance.execute','finance.process']");
    expect(can).not.toContain("'finance.execute'");
  });
  it('preserves existing audit ACL, RLS and audit-writing functions', () => {
    expect(active).not.toMatch(/(?:GRANT|REVOKE)[^;]*ON\s+public\.financial_audit_log/i);
    expect(active).not.toMatch(/CREATE(?: OR REPLACE)? FUNCTION public\.fin_audit\(/i);
    expect(active).not.toMatch(/(?:DROP|ALTER|CREATE) POLICY[^;]*financial_audit_log/i);
  });
  it('adds only a truncate guard without weakening the audit immutability trigger', () => {
    expect(active).toContain('BEFORE TRUNCATE ON public.financial_audit_log');
    expect(active).not.toMatch(/DROP TRIGGER[^;]*financial_audit_log/i);
  });
  it('does not alter balances, commissions, limits or existing settlement RPCs', () => {
    expect(active).not.toMatch(/(?:INSERT INTO|UPDATE|ALTER TABLE|DELETE FROM)\s+public\.(ledger_entries|payouts|payout_requests|store_withdrawals|withdrawal_limits|affiliate_commissions)\b/i);
    expect(active).not.toMatch(/CREATE(?: OR REPLACE)? FUNCTION public\.(request_payout|request_store_withdrawal|admin_settle_payout|admin_withdrawal_action|calc_transaction_split)\(/i);
  });
  it('each new public table grants access before enabling RLS', () => {
    const tables = [...active.matchAll(/CREATE TABLE public\.(\w+)/g)].map((m) => m[1]);
    expect(tables).toHaveLength(4);
    for (const table of tables) {
      expect(table).toBeDefined();
      const start = active.indexOf(`CREATE TABLE public.${table}`);
      const rls = active.indexOf(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY`, start);
      const grant = active.slice(start, rls).match(new RegExp(`GRANT [\\s\\S]*?ON public\\.${table} TO (authenticated|service_role)`));
      expect(rls).toBeGreaterThan(start);
      expect(grant).not.toBeNull();
    }
  });
});
