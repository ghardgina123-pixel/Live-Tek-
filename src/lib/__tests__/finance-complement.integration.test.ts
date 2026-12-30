import { readFileSync } from 'node:fs';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// Estrutura real da base, linhas locais. Sem ligação à nuvem nem dinheiro real.
// `root` é o dono da base (tarefas internas); `api` liga-se como a API pública.
const conn = { host: '/tmp/liveteka-finance-complement/socket', port: 55449, database: 'postgres', max: 1, onnotice: () => {} };
const root = postgres({ ...conn, user: 'postgres' });
const api = postgres({ ...conn, user: 'authenticator' });
const u = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const P = {
  manager: 'ec01cf61-f7cb-438e-a864-2e7020198658', admin: u(2), finance: u(3), approver: u(4), rejector: u(5),
  viewer: u(6), operational: u(7), commercial: u(8), owner: u(9), other: u(10), customer: u(11),
};
type Who = keyof typeof P;
const store = u(201), otherStore = u(202), agency = u(203), order = u(204);
const sub = { pending: u(301), verified: u(302), dueActive: u(303), dueGrace: u(304), other: u(305) };
const fee = u(401), liveFee = u(402);
const FIN = ['finance.view', 'finance.prepare', 'finance.approve', 'finance.process', 'finance.reject', 'finance.invoice.register'];
type Row = Record<string, unknown>;
type Tx = { q: (sql: string) => Promise<Row[]>; inspect: (sql: string) => Promise<Row[]> };
class Undo extends Error {}
/** Executa como a pessoa indicada e desfaz sempre tudo no fim. */
async function as<T>(who: Who | 'service' | 'anon', fn: (t: Tx) => Promise<T>): Promise<T> {
  let out!: T;
  const role = who === 'service' ? 'service_role' : who === 'anon' ? 'anon' : 'authenticated';
  const uid = who === 'service' || who === 'anon' ? '' : P[who];
  await api.begin(async (tx) => {
    await tx`select set_config('test.uid',${uid},true), set_config('test.role',${role},true)`;
    await tx.unsafe(`set local role ${role}`);
    out = await fn({
      q: async (s) => (await tx.unsafe(s)) as unknown as Row[],
      inspect: async (s) => { await tx.unsafe('set local role service_role'); const r = (await tx.unsafe(s)) as unknown as Row[]; await tx.unsafe(`set local role ${role}`); return r; },
    });
    throw new Undo();
  }).catch((e) => { if (!(e instanceof Undo)) throw e; });
  return out;
}
const count = async (who: Who, table: string) => (await as(who, (t) => t.q(`select 1 from ${table}`))).length;
const subStatus = (id: string) => `select status, raw_payload, expires_at from store_subscriptions where id='${id}'`;
const denied = /not_authorized|forbidden|status_change_admin_only|permission denied|protected_fields/;
const complement = readFileSync('docs/finance/complemento-permissoes-financeiras-aplicar-2026-12-30.sql', 'utf8');
const addendum = readFileSync('docs/finance/adenda-taxa-adesao-e-expiracao-proposta.sql', 'utf8');
let addendumLive = false;

describe.skipIf(process.env['FINANCE_COMPLEMENT_LOCAL'] !== '1')('Complemento financeiro — estrutura real, isolado', () => {
  beforeAll(async () => {
    await root.unsafe('set session_replication_role=replica');
    for (const [n, id] of Object.entries(P)) await root`insert into auth.users(id,email,email_confirmed_at) values(${id},${n + '@local.test'},now())`;
    await root`insert into user_roles(user_id,role) values(${P.manager},'admin'),(${P.admin},'admin')`;
    const member = async (id: string, role: string, category: string, permissions: string[]) => {
      await root`insert into staff_roles(id,name,category,permissions,created_by) values(${role},${'LOCAL ' + role.slice(-3)},${category},${permissions},${P.manager})`;
      await root`insert into staff_members(user_id,role_id,status,permissions,invited_by,accepted_at) values(${id},${role},'active',${permissions},${P.manager},now())`;
    };
    await member(P.finance, u(103), 'financeiro', FIN);
    await member(P.approver, u(104), 'financeiro', ['finance.view', 'finance.approve']);
    await member(P.rejector, u(105), 'financeiro', ['finance.view', 'finance.reject']);
    await member(P.viewer, u(106), 'financeiro', ['finance.view']);
    await member(P.operational, u(107), 'gestor', ['team.read']);
    await member(P.commercial, u(108), 'gestor', ['support.manage']);
    await root`insert into stores(id,owner_id,name,partner_type,status,signup_fee_aoa,signup_fee_status) values(${store},${P.owner},'LOCAL A','service','pending',5000,'pending'),(${otherStore},${P.other},'LOCAL B','service','pending',5000,'pending')`;
    await root`insert into subscription_plans(code,name,price_aoa) values('local','LOCAL',7000)`;
    await root`insert into store_subscriptions(id,store_id,plan,status,price_aoa,reference,verified_at,verified_source,expires_at,grace_until) values
      (${sub.pending},${store},'local','pending',7000,'R-PEND',null,null,null,null),
      (${sub.verified},${store},'local','pending',7000,'R-VER',now(),'multicaixa_express_subscription_webhook',null,null),
      (${sub.dueActive},${store},'local','active',7000,'R-DUE',now(),'multicaixa_express_subscription_webhook',now()-interval '1 day',null),
      (${sub.dueGrace},${store},'local','grace',7000,'R-GRA',now(),'multicaixa_express_subscription_webhook',now()-interval '9 day',now()-interval '1 day'),
      (${sub.other},${otherStore},'local','pending',7000,'R-OTH',null,null,null,null)`;
    await root`insert into store_signup_fees(id,store_id,amount_aoa) values(${fee},${store},5000)`;
    await root`insert into real_estate_agencies(id,owner_id,name,phone) values(${agency},${P.owner},'LOCAL AG','0')`;
    await root`insert into agency_live_fees(id,agency_id) values(${liveFee},${agency})`;
    await root`insert into orders(id,customer_id,store_id,total_brl,subtotal_aoa,total_aoa) values(${order},${P.customer},${store},1,10000,10000)`;
    await root`insert into store_private(store_id,nif) values(${store},'LOCAL')`;
    await root`insert into customer_fiscal_profiles(user_id,legal_name) values(${P.customer},'LOCAL')`;
    await root`insert into admin_notifications(kind,subject) values('subscription.requested','x'),('store.created','y')`;
    await root`insert into affiliate_accounts(user_id,code) values(${P.other},'LOCAL')`;
    await root.unsafe(`insert into storage.objects(bucket_id,name,owner) values('subscription-proofs','${store}/a.png','${P.owner}')`);
    await root.unsafe('set session_replication_role=origin');

    const [pending] = await root`select exists(select 1 from pg_policies where policyname='admin_notif_admin_only') pending`;
    if (pending?.['pending']) await root.unsafe(complement);
    const [live] = await root`select pg_get_functiondef('public.guard_store_campaign_fields()'::regprocedure) like '%fee_decision%' live`;
    addendumLive = live?.['live'] === true;
  }, 60000);
  afterAll(async () => { await api.end(); await root.end(); });

  const decisions: [string, string, string][] = [
    ['aprovar subscrição confirmada', `select admin_reprocess_subscription('R-VER',true) r`, subStatus(sub.verified)],
    ['rejeitar subscrição', `select admin_reprocess_subscription('R-PEND',false) r`, subStatus(sub.pending)],
    ['aprovar taxa de live', `select admin_approve_agency_live_fee('${liveFee}') r`, `select status from agency_live_fees where id='${liveFee}'`],
    ['rejeitar taxa de live', `select admin_reject_agency_live_fee('${liveFee}','motivo') r`, `select status from agency_live_fees where id='${liveFee}'`],
    ['cancelar subscrição', `select cancel_store_subscription('${store}','motivo') r`, `select 'cancelled' status from store_subscriptions where store_id='${store}' and status='cancelled'`],
  ];
  const expected = ['active', 'rejected', 'approved', 'rejected', 'cancelled'];

  describe.each(['manager', 'finance'] as const)('%s', (who) => {
    it.each(decisions.map((d, i) => [d[0], d[1], d[2], expected[i]] as const))('consegue %s', async (_n, call, check, status) => {
      const [r] = await as(who, async (t) => { await t.q(call); return t.inspect(check); });
      expect(r?.['status']).toBe(status);
    });
    it.each(FIN)('tem %s', async (p) => { expect((await as(who, (t) => t.q(`select staff_can('${p}') ok`)))[0]?.['ok']).toBe(true); });
    it('prepara subscrição em nome da loja, sempre pendente', async () => {
      const [r] = await as(who, (t) => t.q(`select create_subscription_intent('${store}','local') r`));
      expect(r?.['r']).toMatchObject({ status: 'pending', amount_aoa: 7000 });
    });
    it('consulta saldo da loja', async () => { expect((await as(who, (t) => t.q(`select store_balance('${store}') r`)))[0]?.['r']).toHaveProperty('available_aoa'); });
    it('regista documento de venda', async () => { expect((await as(who, (t) => t.q(`select store_register_sale_document('${order}','D1') r`)))[0]?.['r']).toBeTruthy(); });
    it('não ativa sem confirmação do prestador', async () => {
      const [r] = await as(who, (t) => t.q(`select admin_reprocess_subscription('R-PEND',true) r`));
      expect(r?.['r']).toMatchObject({ ok: false, reason: 'gateway_confirmation_required' });
    });
    it('não altera o estado por escrita direta', async () => {
      await expect(as(who, (t) => t.q(`update store_subscriptions set status='active' where id='${sub.verified}'`))).rejects.toThrow('permission denied');
    });
  });

  it.each([['approver', 'R-PEND', false], ['rejector', 'R-VER', true]] as const)('%s não executa a decisão que não lhe foi atribuída', async (who, ref, approve) => {
    await expect(as(who, (t) => t.q(`select admin_reprocess_subscription('${ref}',${approve})`))).rejects.toThrow('not_authorized');
    await expect(as(who, (t) => t.q(who === 'approver' ? `select admin_reject_agency_live_fee('${liveFee}','x')` : `select admin_approve_agency_live_fee('${liveFee}')`))).rejects.toThrow('not_authorized');
  });

  const calls = [...decisions.map((d) => d[1]), `select create_subscription_intent('${store}','local')`, `select store_balance('${store}')`,
    `select store_register_sale_document('${order}','D')`, 'select admin_financial_summary()', 'select admin_financial_transactions()',
    'select admin_payout_requests()', 'select admin_signup_fees()', 'select admin_list_subscriptions()', `select store_ledger_summary('${store}')`,
    `select admin_confirm_signup_fee('${fee}')`, `select admin_reject_signup_fee('${fee}','motivo')`, `select admin_waive_signup_fee('${store}','motivo')`,
    `select admin_settle_payout('${u(999)}','approved')`, `select admin_withdrawal_action('${u(999)}','approve')`,
    `select admin_register_external_invoice('${u(999)}','n','s',now(),1)`];
  describe.each(['operational', 'commercial', 'admin', 'customer'] as const)('%s sem autorização financeira', (who) => {
    it.each(calls)('recusado: %s', async (call) => { await expect(as(who, (t) => t.q(call))).rejects.toThrow(denied); });
  });
  const tables = ['store_subscriptions', 'store_signup_fees', 'agency_live_fees', 'store_private', 'subscription_history', 'subscription_logs',
    'ledger_entries', 'payouts', 'store_withdrawals', 'payout_requests', 'invoices', 'affiliate_accounts', 'customer_fiscal_profiles', 'admin_notifications', 'orders', 'storage.objects'];
  it.each(tables)('Operacional, Comercial e administrador sem permissão não leem %s', async (table) => {
    for (const who of ['operational', 'commercial', 'admin'] as const) expect(await count(who, table)).toBe(0);
  });
  it.each(['store_subscriptions', 'store_signup_fees', 'agency_live_fees', 'store_private', 'orders', 'affiliate_accounts', 'storage.objects'])('Gestor Geral e financeiro leem %s', async (table) => {
    for (const who of ['manager', 'viewer'] as const) expect(await count(who, table)).toBeGreaterThan(0);
  });
  it('financeiro só recebe avisos financeiros; dados fiscais pessoais só o Gestor Geral', async () => {
    expect((await as('viewer', (t) => t.q('select kind from admin_notifications'))).map((r) => r['kind'])).toEqual(['subscription.requested']);
    expect(await count('manager', 'admin_notifications')).toBe(2);
    expect(await count('finance', 'customer_fiscal_profiles')).toBe(0);
    expect(await count('manager', 'customer_fiscal_profiles')).toBe(1);
  });
  it('só o Gestor Geral altera planos', async () => {
    const n = async (who: Who) => (await as(who, (t) => t.q(`update subscription_plans set price_aoa=1 where code='local' returning 1`))).length;
    expect([await n('manager'), await n('finance'), await n('admin')]).toEqual([1, 0, 0]);
  });
  it('canal de subscrições em tempo real segue finance.view', async () => {
    const ok = async (who: Who) => (await as(who, (t) => t.q(`select can_access_realtime_topic('admin-subscriptions') ok`)))[0]?.['ok'];
    expect([await ok('manager'), await ok('viewer'), await ok('operational'), await ok('admin')]).toEqual([true, true, false, false]);
  });

  describe('utilizador comum', () => {
    it('titular vê apenas os seus registos', async () => {
      for (const [t, col] of [['store_subscriptions', 'store_id'], ['store_signup_fees', 'store_id'], ['store_private', 'store_id']] as const) {
        const rows = await as('owner', (x) => x.q(`select ${col} v from ${t}`));
        expect(rows.length).toBeGreaterThan(0); expect(new Set(rows.map((r) => r['v']))).toEqual(new Set([store]));
        expect((await as('other', (x) => x.q(`select 1 from ${t} where ${col}='${store}'`)))).toHaveLength(0);
      }
      expect(await count('customer', 'orders')).toBe(1); expect(await count('customer', 'store_subscriptions')).toBe(0);
      expect(await count('customer', 'customer_fiscal_profiles')).toBe(1); expect(await count('other', 'customer_fiscal_profiles')).toBe(0);
    });
    it('titular consulta saldo, prepara, junta comprovativo e cancela a própria subscrição', async () => {
      await as('owner', async (t) => {
        await t.q(`select store_balance('${store}')`);
        expect((await t.q(`select create_subscription_intent('${store}','local') r`))[0]?.['r']).toMatchObject({ status: 'pending' });
        expect(await t.q(`update store_subscriptions set proof_url='p' where id='${sub.pending}' returning 1`)).toHaveLength(1);
        expect((await t.q(`select cancel_store_subscription('${store}','x') r`))[0]?.['r']).toMatchObject({ ok: true });
      });
    });
    it('não cria subscrição já ativa nem decide a própria', async () => {
      const [r] = await as('owner', (t) => t.q(`insert into store_subscriptions(store_id,plan,status,price_aoa) values('${store}','local','active',1) returning status,price_aoa::int p`));
      expect(r).toMatchObject({ status: 'pending', p: 7000 });
      await expect(as('owner', (t) => t.q(`update store_subscriptions set status='active' where id='${sub.verified}'`))).rejects.toThrow('permission denied');
      await expect(as('other', (t) => t.q(`select cancel_store_subscription('${store}','x')`))).rejects.toThrow('not_authorized');
    });
  });

  it('suspensão retira de imediato o acesso financeiro', async () => {
    await root`update staff_members set status='suspended' where user_id=${P.finance}`;
    try {
      expect(await count('finance', 'store_subscriptions')).toBe(0);
      await expect(as('finance', (t) => t.q(`select admin_reprocess_subscription('R-PEND',false)`))).rejects.toThrow('not_authorized');
    } finally { await root`update staff_members set status='active' where user_id=${P.finance}`; }
  });
  it('sem sessão: funções e tabelas financeiras recusadas', async () => {
    await expect(as('anon', (t) => t.q(`select admin_reprocess_subscription('R-VER',true)`))).rejects.toThrow(denied);
    await expect(as('anon', (t) => t.q(`update store_subscriptions set proof_url='x' returning 1`)).then((r) => { if (r.length === 0) throw new Error('permission denied'); })).rejects.toThrow('permission denied');
  });
  it('confirmação do prestador continua a ativar pela via de serviço', async () => {
    const [r] = await as('service', async (t) => { await t.q(`select activate_subscription_by_reference('R-PEND','X','{}','multicaixa_express_subscription_webhook')`); return t.q(subStatus(sub.pending)); });
    expect(r?.['status']).toBe('active');
  });
  it('aprovação de lojas e imobiliárias mantém a regra anterior', async () => {
    const set = (t: Tx) => t.q(`update real_estate_agencies set status='active' where id='${agency}' returning status::text`);
    expect(await as('admin', set)).toHaveLength(1);
    await expect(as('owner', set)).rejects.toThrow('status_change_admin_only');
    expect(await as('admin', (t) => t.q(`update stores set status='active' where id='${store}' returning 1`))).toHaveLength(1);
  });

  describe('defeitos fora do complemento (adenda proposta)', () => {
    const feeState = `select (select status from store_signup_fees where id='${fee}') f, (select signup_fee_status from stores where id='${store}') s`;
    const confirm = (who: Who) => as(who, async (t) => { await t.q(`select admin_confirm_signup_fee('${fee}')`); return (await t.inspect(feeState))[0]; });
    const cron = () => root.begin(async (tx) => { await tx`select expire_due_subscriptions()`; const r = await tx`select status from store_subscriptions where id in (${sub.dueActive},${sub.dueGrace}) order by id`; throw Object.assign(new Undo(), { r }); }).catch((e) => { if (e instanceof Undo) return (e as Undo & { r: Row[] }).r.map((x) => x['status']); throw e; });
    it('sem a adenda: confirmação da taxa fica incompleta e a expiração automática é recusada', async () => {
      if (addendumLive) return;
      expect(await confirm('finance')).toEqual({ f: 'paid', s: 'pending' });
      await expect(cron()).rejects.toThrow('not_authorized');
    });
    it('com a adenda: taxa coerente e só a tarefa interna expira', async () => {
      if (!addendumLive) await root.unsafe(addendum);
      expect(await confirm('finance')).toEqual({ f: 'paid', s: 'paid' });
      expect(await confirm('manager')).toEqual({ f: 'paid', s: 'paid' });
      expect((await as('finance', async (t) => { await t.q(`select admin_waive_signup_fee('${store}','motivo')`); return t.inspect(feeState); }))[0]?.['s']).toBe('waived');
      expect((await as('owner', async (t) => { await t.q(`update stores set signup_fee_status='waived', signup_fee_aoa=0 where id='${store}'`); return t.inspect(`select signup_fee_status s, signup_fee_aoa::int a from stores where id='${store}'`); }))[0]).toEqual({ s: 'pending', a: 5000 });
      expect(await cron()).toEqual(['grace', 'suspended']);
      await expect(as('operational', (t) => t.q('select expire_due_subscriptions()'))).rejects.toThrow(denied);
      await expect(as('anon', (t) => t.q('select expire_due_subscriptions()'))).rejects.toThrow(denied);
    });
  });
});
