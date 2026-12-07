import { readFileSync } from 'node:fs';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// Base PostgreSQL descartável em 127.0.0.1:55443; nunca usa a base Live Teká.
const enabled = process.env['M1_M2_LOCAL_TEST'] === '1';
const db = postgres({ host: '127.0.0.1', port: 55443, user: 'postgres', database: 'postgres', max: 1 });
const manager = 'ec01cf61-f7cb-438e-a864-2e7020198658';
const secondAdmin = '00000000-0000-4000-8000-000000000002';
const reviewer = '00000000-0000-4000-8000-000000000003';
const singleUse = '00000000-0000-4000-8000-000000000004';
const invited = '00000000-0000-4000-8000-000000000005';
const outsider = '00000000-0000-4000-8000-000000000006';
const expired = '00000000-0000-4000-8000-000000000007';

type Json = Record<string, unknown>;
async function asUser<T>(userId: string, action: () => Promise<T>): Promise<T> {
  await db`select set_config('test.uid',${userId},false)`;
  await db.unsafe('SET ROLE authenticated');
  try { return await action(); } finally { await db.unsafe('RESET ROLE'); }
}
async function inviteLocal(email: string, roleId: string): Promise<Json> {
  const [row] = await asUser(manager, () => db`
    select admin_invite_staff(${email},${roleId},'LOCAL TEST EXPLICIT INVITE') as result
  `);
  const result = row?.result as Json;
  expect(result).not.toHaveProperty('token');
  const [queued] = await db`select payload->>'text' as text from local_email_queue order by id desc limit 1`;
  const token = String(queued?.text).split('#token=')[1];
  if (!token || !/^[a-f0-9]{64}$/.test(token)) throw new Error('local_queue_token_missing');
  return { ...result, token };
}
async function propose(min: number, max: number, revision?: number) {
  const [current] = await db`select revision from withdrawal_limits where currency='AOA'`;
  const [row] = await asUser(manager, () => db`
    select admin_save_withdrawal_limit('AO','AO-main','AOA',${min},${max},${revision ?? current?.revision},'LOCAL TEST LIMIT CHANGE') as result
  `);
  return row?.result as Json;
}
async function review(id: string, approve: boolean, actor = reviewer) {
  const [row] = await asUser(actor, () => db`
    select admin_review_withdrawal_limit(${id},${approve},'LOCAL TEST INDEPENDENT REVIEW') as result
  `);
  return row?.result as Json;
}

describe('M1/M2 proposal static safety', () => {
  it('M1 does not replace withdrawal, balance, Ledger or settlement functions', () => {
    const sql = readFileSync('docs/finance/m1-seguranca-final-2026-12-02.sql', 'utf8');
    for (const name of ['request_store_withdrawal','request_payout','store_withdrawn_today','payout_withdrawn_today','user_withdrawn_today','admin_settle_payout','admin_withdrawal_action']) {
      expect(sql).not.toContain(`CREATE OR REPLACE FUNCTION public.${name}`);
    }
  });
  it('M1 preserves service-role INSERT on the existing financial audit', () => {
    const sql = readFileSync('docs/finance/m1-seguranca-final-2026-12-02.sql', 'utf8');
    expect(sql).toContain('REVOKE INSERT ON public.financial_audit_log FROM PUBLIC,anon,authenticated;');
    expect(sql).not.toMatch(/REVOKE\s+INSERT[^;]*financial_audit_log[^;]*service_role/is);
    expect(sql).not.toContain('CREATE OR REPLACE FUNCTION public.fin_audit');
  });
  it('M1 preserves transaction-stable now() for the Luanda daily boundary', () => {
    const sql = readFileSync('docs/finance/m1-seguranca-final-2026-12-02.sql', 'utf8');
    expect(sql).toContain("RETURN date_trunc('day',now() AT TIME ZONE r.timezone) AT TIME ZONE r.timezone;");
    expect(sql).not.toContain("RETURN date_trunc('day',clock_timestamp() AT TIME ZONE r.timezone)");
  });
  it('M1 and M2 leave transaction control to the migration tool', () => {
    for (const path of ['docs/finance/m1-seguranca-final-2026-12-02.sql','docs/finance/m2-seguranca-final-2026-12-01.sql','docs/finance/planos-servico-bloqueio-final-2026-12-02.sql']) {
      const sql = readFileSync(path, 'utf8');
      expect(sql).not.toMatch(/^BEGIN;$/m);
      expect(sql).not.toMatch(/^COMMIT;$/m);
    }
  });
});

describe.skipIf(!enabled)('M1/M2 isolated PostgreSQL execution', () => {
  let approverRole = '';

  beforeAll(async () => {
    await db.unsafe(readFileSync('src/lib/__tests__/fixtures/m1-m2-security.sql', 'utf8'));
    await db.unsafe(readFileSync('docs/finance/m2-seguranca-final-2026-12-01.sql', 'utf8'));
    await db.unsafe(readFileSync('docs/finance/m1-seguranca-final-2026-12-02.sql', 'utf8'));
    await db.unsafe(readFileSync('docs/finance/planos-servico-bloqueio-final-2026-12-02.sql', 'utf8'));

    const bootstrapRole = '00000000-0000-4000-8000-000000000101';
    const bootstrap = await inviteLocal('single.use@local.test', bootstrapRole);
    await asUser(singleUse, () => db`select accept_staff_invite(${bootstrap.token as string})`);
    approverRole = '00000000-0000-4000-8000-000000000102';
    const invite = await inviteLocal('limit.reviewer@local.test', approverRole);
    await asUser(reviewer, () => db`select accept_staff_invite(${invite.token as string})`);
  });

  afterAll(async () => { await db.end(); });

  it('preserves Angola 10,000/200,000 AOA and Africa/Luanda after installation', async () => {
    const [row] = await db`select * from withdrawal_limits where currency='AOA'`;
    expect(Number(row?.min_amount)).toBe(10000);
    expect(Number(row?.max_daily_amount)).toBe(200000);
    expect(row).toMatchObject({ country_code: 'AO', market_code: 'AO-main', timezone: 'Africa/Luanda' });
    const [values] = await asUser(manager, () => db`select min_withdrawal_aoa() as minimum,max_daily_withdrawal_aoa() as maximum`);
    expect(Number(values?.minimum)).toBe(10000);
    expect(Number(values?.maximum)).toBe(200000);
  });

  it('only the designated Gestor 1 can issue invitations', async () => {
    await expect(asUser(secondAdmin, () => db`
      select admin_invite_staff('outsider@local.test',${approverRole},'LOCAL FORBIDDEN INVITE')
    `)).rejects.toThrow('designated_inviter_only');
  });

  it('a member cannot approve their own role request', async () => {
    const [requested] = await asUser(manager, () => db`
      select admin_request_staff_change('role.save',${db.json({ name: 'LOCAL SELF REVIEW', category: 'gestor', permissions: ['team.read','team.manage','team.approve'] })},'LOCAL SELF REVIEW') as result
    `);
    await expect(asUser(manager, () => db`
      select admin_review_staff_change(${(requested?.result as Json).request_id as string},true,'LOCAL SELF REVIEW')
    `)).rejects.toThrow('self_approval_forbidden');
  });

  it('rejects permissions forbidden to an accountant', async () => {
    await expect(asUser(manager, () => db`
      select admin_request_staff_change('role.save',${db.json({ name: 'LOCAL INVALID ACCOUNTANT', category: 'contabilista', permissions: ['finance.execute'] })},'LOCAL INVALID PERMISSIONS')
    `)).rejects.toThrow('invalid_permissions');
  });

  it('a proposal does not change limits before independent approval', async () => {
    const result = await propose(11000, 199000);
    expect(result).toMatchObject({ ok: true, status: 'pending' });
    const [row] = await db`select min_amount,max_daily_amount from withdrawal_limits where currency='AOA'`;
    expect(Number(row?.min_amount)).toBe(10000);
    expect(Number(row?.max_daily_amount)).toBe(200000);
    await review(result.request_id as string, false);
  });

  it('the proposer cannot approve their own limit request through the RPC', async () => {
    const result = await propose(11000, 199000);
    await expect(review(result.request_id as string, true, manager)).rejects.toThrow('not_authorized');
    await review(result.request_id as string, false);
  });

  it('the independent reviewer approves and only then applies the exact values', async () => {
    const result = await propose(12000, 190000);
    const decision = await review(result.request_id as string, true);
    expect(decision).toMatchObject({ ok: true, status: 'approved', applied_revision: 2 });
    const [row] = await db`select min_amount,max_daily_amount,revision from withdrawal_limits where currency='AOA'`;
    expect(Number(row?.min_amount)).toBe(12000);
    expect(Number(row?.max_daily_amount)).toBe(190000);
    expect(Number(row?.revision)).toBe(2);
  });

  it('a rejected proposal leaves the active values unchanged', async () => {
    const result = await propose(13000, 180000);
    await expect(review(result.request_id as string, false)).resolves.toMatchObject({ ok: true, status: 'rejected' });
    const [row] = await db`select min_amount,max_daily_amount from withdrawal_limits where currency='AOA'`;
    expect(Number(row?.min_amount)).toBe(12000);
    expect(Number(row?.max_daily_amount)).toBe(190000);
  });

  it('an approved proposal is terminal and cannot be reviewed again', async () => {
    const result = await propose(12000, 189000);
    await review(result.request_id as string, true);
    await expect(review(result.request_id as string, false)).rejects.toThrow('missing_or_terminal_request');
  });

  it('a stale proposal cannot overwrite a newer approved revision', async () => {
    const [current] = await db`select revision from withdrawal_limits where currency='AOA'`;
    const first = await propose(12000, 188000, Number(current?.revision));
    const stale = await propose(14000, 170000, Number(current?.revision));
    await review(first.request_id as string, true);
    await expect(review(stale.request_id as string, true)).rejects.toThrow('configuration_changed_reload');
    const [row] = await db`select min_amount,max_daily_amount from withdrawal_limits where currency='AOA'`;
    expect(Number(row?.min_amount)).toBe(12000);
    expect(Number(row?.max_daily_amount)).toBe(188000);
  });

  it('the reviewer cannot read general configuration, financial audit or other permissions', async () => {
    expect(await asUser(reviewer, () => db`select * from withdrawal_limits`)).toHaveLength(0);
    expect(await asUser(reviewer, () => db`select * from financial_audit_log`)).toHaveLength(0);
    const [permissions] = await asUser(reviewer, () => db`
      select staff_can('limits.review') as review,staff_can('finance.view') as finance,staff_can('team.manage') as team
    `);
    expect(permissions).toMatchObject({ review: true, finance: false, team: false });
    await expect(asUser(reviewer, () => db`select min_withdrawal_aoa()`)).rejects.toThrow('not_authorized');
    await expect(asUser(reviewer, () => db`select max_daily_withdrawal_aoa()`)).rejects.toThrow('not_authorized');
  });

  it('two simultaneous reviews cannot apply two proposals for the same revision', async () => {
    const [current] = await db`select revision from withdrawal_limits where currency='AOA'`;
    const first = await propose(12000, 186000, Number(current?.revision));
    const second = await propose(15000, 160000, Number(current?.revision));
    const secondDb = postgres({ host: '127.0.0.1', port: 55443, user: 'postgres', database: 'postgres', max: 1 });
    const reviewSecond = async () => {
      await secondDb`select set_config('test.uid',${reviewer},false)`;
      await secondDb.unsafe('SET ROLE authenticated');
      try {
        await secondDb`select admin_review_withdrawal_limit(${second.request_id as string},true,'LOCAL CONCURRENT REVIEW')`;
      } finally { await secondDb.unsafe('RESET ROLE'); }
    };
    try {
      const results = await Promise.allSettled([
        review(first.request_id as string, true),
        reviewSecond(),
      ]);
      expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
      const refused = results.find((result): result is PromiseRejectedResult => result.status === 'rejected');
      expect(String(refused?.reason)).toContain('configuration_changed_reload');
      const [row] = await db`select min_amount,max_daily_amount from withdrawal_limits where currency='AOA'`;
      expect([[12000,186000],[15000,160000]]).toContainEqual([Number(row?.min_amount),Number(row?.max_daily_amount)]);
    } finally { await secondDb.end(); }
  });

  it('suspension immediately overrides limit-review authorization', async () => {
    const [member] = await db`select version from staff_members where user_id=${reviewer}`;
    await asUser(manager, () => db`select admin_set_staff_status(${reviewer},'suspended',${member?.version},'LOCAL TEST SUSPENSION')`);
    const result = await propose(12000, 187000);
    await expect(review(result.request_id as string, true)).rejects.toThrow('not_authorized');
    await expect(asUser(reviewer, () => db`select min_withdrawal_aoa()`)).rejects.toThrow('not_authorized');
    await expect(asUser(reviewer, () => db`select max_daily_withdrawal_aoa()`)).rejects.toThrow('not_authorized');
    const [after] = await db`select version from staff_members where user_id=${reviewer}`;
    await asUser(manager, () => db`select admin_set_staff_status(${reviewer},'active',${after?.version},'LOCAL TEST RESTORE')`);
    await review(result.request_id as string, false);
  });

  it('an invitation token cannot be accepted by another person or used twice', async () => {
    const invite = await inviteLocal('invited.person@local.test', approverRole);
    const token = invite.token as string;
    await expect(asUser(outsider, () => db`select accept_staff_invite(${token})`)).rejects.toThrow('invalid_invitation');
    await asUser(invited, () => db`select accept_staff_invite(${token})`);
    await expect(asUser(invited, () => db`select accept_staff_invite(${token})`)).rejects.toThrow('invalid_invitation');
  });

  it('an expired invitation cannot be accepted', async () => {
    const result = await inviteLocal('expired.invite@local.test', approverRole);
    await db`update staff_invitations set expires_at=clock_timestamp()-interval '1 second' where id=${result.invitation_id as string}`;
    await expect(asUser(expired, () => db`select accept_staff_invite(${result.token as string})`)).rejects.toThrow('invalid_invitation');
  });

  it('subscription calls fail before creating a local reference, request or notification', async () => {
    await expect(asUser(manager, () => db`
      select create_subscription_intent(${crypto.randomUUID()},'basic','multicaixa_express')
    `)).rejects.toThrow('official_provider_initiation_required');
    const [counts] = await db`select (select count(*)::int from store_subscriptions) as subscriptions,(select count(*)::int from admin_notifications) as notifications`;
    expect(counts).toMatchObject({ subscriptions: 0, notifications: 0 });
  });
});
