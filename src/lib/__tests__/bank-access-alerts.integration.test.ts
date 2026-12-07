import { readFileSync } from 'node:fs';
import postgres from 'postgres';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
const enabled = process.env['BANK_ALERT_LOCAL_TEST'] === '1';
const options = { host: '/tmp/liveteka-bank-alert-isolated/socket', port: 55446, user: 'postgres', max: 1 };
const db = postgres(options);
const manager = 'ec01cf61-f7cb-438e-a864-2e7020198658';
const member = '00000000-0000-4000-8000-000000000005';
const admin = '00000000-0000-4000-8000-000000000002';
const store = '00000000-0000-4000-8000-000000000201';
const account = '12345678901234567890';
const sql = readFileSync('docs/finance/alertas-acesso-bancario.sql', 'utf8');
async function user(id: string) { await db`select set_config('test.uid',${id},false)`; }
async function reveal(reason = 'LOCAL SECURITY TEST REASON') {
 const [r] = await db`select finance_reveal_bank(${store},'store',${reason}) result`;
 return r?.['result'] as Record<string, unknown>;
}
async function event(resource = store) {
 await db`select fin_audit('bank.details.viewed','bank_beneficiary',${resource},null,null,'viewed',null,'{"kind":"store"}')`;
}
async function totals() {
 const [r] = await db`select count(*)::int total,count(*) filter(where action='bank.access.unusual')::int alerts,count(*) filter(where action='bank.details.viewed')::int accesses from financial_audit_log`;
 return r;
}
async function historical(resource: string, minutes: number) {
 await db.unsafe('ALTER TABLE financial_audit_log DISABLE TRIGGER finance_bank_access_prepare; ALTER TABLE financial_audit_log DISABLE TRIGGER finance_bank_access_alert');
 await db`insert into financial_audit_log(actor_id,action,resource,resource_id,result,metadata,created_at) values(${manager},'bank.details.viewed','bank_beneficiary',${resource},'viewed','{"kind":"store"}',clock_timestamp()-${minutes}*interval '1 minute')`;
 await db.unsafe('ALTER TABLE financial_audit_log ENABLE TRIGGER finance_bank_access_prepare; ALTER TABLE financial_audit_log ENABLE TRIGGER finance_bank_access_alert');
}
describe.skipIf(!enabled)('Alertas bancários PostgreSQL descartável — SQL consolidado', () => {
 beforeAll(async () => {
  await db.unsafe(readFileSync('src/lib/__tests__/fixtures/m1-m2-security.sql', 'utf8'));
  await db.unsafe(readFileSync('docs/finance/m2-seguranca-final-2026-12-01.sql', 'utf8'));
  await db.unsafe(readFileSync('src/lib/__tests__/fixtures/conjunto3.sql', 'utf8'));
  await db.unsafe(readFileSync('docs/finance/conjunto3-consulta-auditoria.sql', 'utf8'));
  await db.unsafe(readFileSync('docs/finance/conjunto3-snapshots-consulta.sql', 'utf8'));
  await db.unsafe(`CREATE TABLE user_notifications(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL,kind text NOT NULL,title text NOT NULL,body text,url text,ref_id uuid,read_at timestamptz,created_at timestamptz NOT NULL DEFAULT now()); GRANT SELECT,UPDATE ON user_notifications TO authenticated; ALTER TABLE user_notifications ENABLE ROW LEVEL SECURITY; CREATE POLICY own_notifications ON user_notifications TO authenticated USING(user_id=auth.uid()) WITH CHECK(user_id=auth.uid());`);
  const [before] = await db`select md5(pg_get_functiondef('finance_reveal_bank(uuid,text,text)'::regprocedure)) hash`;
  await db.unsafe(sql);
  const [after] = await db`select md5(pg_get_functiondef('finance_reveal_bank(uuid,text,text)'::regprocedure)) hash`;
  expect(after?.['hash']).toBe(before?.['hash']);
  await db`insert into stores(id,owner_id,name) values(${store},${member},'LOCAL ALERT STORE')`;
  await db`insert into customer_fiscal_profiles(user_id,bi_normalized,legal_name,identity_locked_at) values(${member},'123456789LA001','LOCAL HOLDER',now())`;
  await db`insert into store_private(store_id,bank_name,bank_account,bank_holder) values(${store},'LOCAL BANK',${account},'LOCAL HOLDER')`;
  await db`insert into staff_roles(id,name,category,permissions,created_by) values('00000000-0000-4000-8000-000000000203','LOCAL FINANCE','contabilista',ARRAY['finance.view'],${manager})`;
  await db`insert into staff_members(user_id,role_id,status,permissions,invited_by) values(${member},'00000000-0000-4000-8000-000000000203','active',ARRAY['finance.view'],${manager})`;
 }, 60000);
 afterAll(async () => { await db.end(); });
 describe('regras, autorização e falhas em transações revertidas', () => {
  beforeEach(async () => { await db.unsafe('BEGIN'); await user(manager); });
  afterEach(async () => { await db.unsafe('ROLLBACK'); });
  it('consulta financeira autorizada é mascarada', async () => {
   await user(member); await db.unsafe('SET ROLE authenticated');
   const [r] = await db`select finance_beneficiaries() result`;
   expect(r?.['result'].rows[0].account).toBe('•••• 7890');
   expect(JSON.stringify(r)).not.toContain(account);
  });
  it('membro com finance.view não revela dados', async () => { await user(member); await expect(reveal()).rejects.toThrow('not_authorized'); });
  it('admin genérico não revela dados', async () => { await user(admin); await expect(reveal()).rejects.toThrow('not_authorized'); });
  it('Gestor Geral revela com justificativa e auditoria', async () => {
   expect((await reveal())['account']).toBe(account);
   const [r] = await db`select actor_id,metadata from financial_audit_log where action='bank.details.viewed' order by created_at desc limit 1`;
   expect(r?.['actor_id']).toBe(manager); expect(r?.['metadata'].reason).toBe('LOCAL SECURITY TEST REASON'); expect(JSON.stringify(r)).not.toContain(account);
  });
  it('justificativa vazia é recusada', async () => { await expect(reveal('')).rejects.toThrow('justification_required'); });
  it('justificativa abaixo de 10 caracteres é recusada', async () => { await expect(reveal('123456789')).rejects.toThrow('justification_required'); });
  it('justificativa acima de 500 caracteres é recusada', async () => { await expect(reveal('a'.repeat(501))).rejects.toThrow('justification_required'); });
  it('5 consultas em 10 minutos geram high_frequency', async () => {
   for (let i=0;i<4;i++) await historical(`local-${i}`,1);
   await event(); const [r] = await db`select metadata from financial_audit_log where action='bank.access.unusual' order by created_at desc limit 1`;
   expect(r?.['metadata'].rules).toContain('high_frequency'); expect(r?.['metadata'].accesses_10_minutes).toBe(5);
  });
  it('3 consultas ao mesmo beneficiário geram repeated_beneficiary', async () => {
   await reveal(); await reveal(); await reveal();
   const [r] = await db`select metadata from financial_audit_log where action='bank.access.unusual' order by created_at desc limit 1`;
   expect(r?.['metadata'].rules).toContain('repeated_beneficiary'); expect(r?.['metadata'].same_beneficiary_10_minutes).toBe(3);
  });
  it('consultas com mais de 10 minutos não contam', async () => {
   for (let i=0;i<5;i++) await historical(`local-${i}`,11);
   await event(); const [r] = await db`select count(*)::int n from financial_audit_log where action='bank.access.unusual' and metadata->'rules' ? 'high_frequency'`;
   expect(r?.['n']).toBe(0);
  });
  it('cooldown de 15 minutos suprime repetição do padrão', async () => {
   await reveal(); await reveal(); await reveal(); await reveal();
   expect((await totals())?.['alerts']).toBe(1);
  });
  it('novo padrão durante cooldown gera novo alerta', async () => {
   for(let i=0;i<5;i++) await reveal();
   expect((await totals())?.['alerts']).toBe(2);
  });
  it('notificação é exclusiva do Gestor Geral e sem dados completos', async () => {
   await reveal(); await reveal(); await reveal();
   const rows = await db`select * from user_notifications`;
   expect(rows).toHaveLength(1); expect(rows[0]?.['user_id']).toBe(manager); expect(rows[0]?.['url']).toBe('/admin/auditoria'); expect(JSON.stringify(rows)).not.toContain(account); expect(JSON.stringify(rows)).not.toContain('123456789LA001');
   await user(member); await db.unsafe('SET ROLE authenticated'); expect(await db`select * from user_notifications`).toHaveLength(0);
  });
  it('pesquisa filtra alertas e responsável', async () => {
   await reveal(); await reveal(); await reveal();
   const [r] = await db`select finance_audit_search('{"action":"bank.access.","actor":"ec01cf61-f7cb-438e-a864-2e7020198658","status":"alerted"}') result`;
   expect(r?.['result'].total).toBe(1); expect(r?.['result'].rows[0].action).toBe('bank.access.unusual');
  });
  it('RLS impede leitura bancária administrativa direta', async () => { await db.unsafe('SET ROLE authenticated'); await expect(db`select bank_account from store_private`).rejects.toThrow('permission denied'); });
  it('helpers privados e RPC anónima bloqueados', async () => {
   const [r] = await db`select has_function_privilege('authenticated','finance_bank_access_alert()','EXECUTE') helper,has_function_privilege('anon','finance_reveal_bank(uuid,text,text)','EXECUTE') anonymous`;
   expect(r?.['helper']).toBe(false); expect(r?.['anonymous']).toBe(false);
  });
  it('falha da notificação preserva consulta, alerta e auditoria de falha', async () => {
   await db.unsafe(`CREATE FUNCTION local_fail_notification() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'LOCAL NOTIFICATION FAILURE'; END $$; CREATE TRIGGER local_fail_notification BEFORE INSERT ON user_notifications FOR EACH ROW EXECUTE FUNCTION local_fail_notification();`);
   await reveal(); await reveal(); expect((await reveal())['account']).toBe(account);
   const [r] = await db`select metadata from financial_audit_log where action='bank.access.notification_failed'`;
   expect(r?.['metadata'].sqlstate).toBe('P0001'); expect(JSON.stringify(r)).not.toContain('LOCAL NOTIFICATION FAILURE'); expect((await totals())?.['accesses']).toBe(3);
  });
  it('falha de auditoria impede retorno dos dados', async () => {
   await db.unsafe(`CREATE FUNCTION local_fail_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'LOCAL AUDIT FAILURE'; END $$; CREATE TRIGGER local_fail_audit BEFORE INSERT ON financial_audit_log FOR EACH ROW WHEN(NEW.action='bank.details.viewed') EXECUTE FUNCTION local_fail_audit();`);
   await expect(reveal()).rejects.toThrow('LOCAL AUDIT FAILURE');
  });
  it('auditoria permanece imutável', async () => { await expect(db`update financial_audit_log set result='tamper'`).rejects.toThrow('immutable_record'); });
  it('preserva 10000/200000 AOA, fuso e ledger', async () => {
   const [r] = await db`select min_withdrawal_aoa() minimum,max_daily_withdrawal_aoa() maximum,(select timezone from withdrawal_limits where currency='AOA') timezone,(select count(*)::int from ledger_entries) ledger`;
   expect(Number(r?.['minimum'])).toBe(10000); expect(Number(r?.['maximum'])).toBe(200000); expect(r?.['timezone']).toBe('Africa/Luanda'); expect(r?.['ledger']).toBe(0);
  });
  it('isolation com snapshot fixo é recusado explicitamente', async () => { await db.unsafe('ROLLBACK; BEGIN ISOLATION LEVEL REPEATABLE READ'); await user(manager); await expect(reveal()).rejects.toThrow('bank_access_requires_read_committed'); });
  it('reaplicação aborta antes de criar duplicações', async () => { await expect(db.unsafe(sql)).rejects.toThrow('bank_access_alert_already_present_review_required'); });
  it('fora de 06:00–22:00 usa Africa/Luanda — relógio controlado só no ensaio', async () => {
   const [r] = await db`select pg_get_functiondef('finance_bank_access_prepare()'::regprocedure) definition`;
   const definition = r?.['definition']; if (typeof definition !== 'string') throw new Error('missing definition');
   await db.unsafe(definition.replace('NEW.created_at:=clock_timestamp();', "NEW.created_at:=coalesce(nullif(current_setting('test.bank_access_time',true),'')::timestamptz,clock_timestamp());"));
   await db`select set_config('test.bank_access_time','2026-12-07 21:00:00+00',true)`;
   await event(); const [a] = await db`select metadata from financial_audit_log where action='bank.access.unusual' order by created_at desc limit 1`;
   expect(a?.['metadata'].rules).toContain('outside_hours');
  });
 });
 it('acessos simultâneos contam cinco commits, inclusive transação iniciada antes da espera', async () => {
  const first = postgres(options); const second = postgres(options);
  try {
   await first.unsafe('BEGIN'); await first`select set_config('test.uid',${manager},false)`;
   await first`select pg_advisory_xact_lock(hashtextextended('liveteka:bank-access:'||${manager}::text,0))`;
   await second.unsafe('BEGIN'); await second`select set_config('test.uid',${manager},false)`;
   const waiting = second`select finance_reveal_bank(${store},'store','LOCAL CONCURRENT TEST REASON')`.execute();
   for(let i=0;i<4;i++) await first`select finance_reveal_bank(${store},'store','LOCAL CONCURRENT TEST REASON')`;
   await first.unsafe('COMMIT'); await waiting; await second.unsafe('COMMIT');
   const [r] = await db`select metadata from financial_audit_log where action='bank.access.unusual' and metadata->'rules' ? 'high_frequency' order by created_at desc limit 1`;
   expect(r?.['metadata'].accesses_10_minutes).toBe(5); expect((await totals())?.['accesses']).toBe(5); expect((await totals())?.['alerts']).toBe(2);
  } finally { await first.end(); await second.end(); }
 }, 20000);
});
