import { readFileSync } from 'node:fs';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// Only isolated authorization checks. No cloud connection and no real money.
const db=postgres({host:'/tmp/liveteka-finance-permissions/socket',port:55448,user:'postgres',max:1,onnotice:()=>{}});
const manager='ec01cf61-f7cb-438e-a864-2e7020198658';
const generic='00000000-0000-4000-8000-000000000002';
const finance='00000000-0000-4000-8000-000000000005';
const owner='00000000-0000-4000-8000-000000000006';
const store='00000000-0000-4000-8000-000000000201';
const id='00000000-0000-4000-8000-000000000202';
async function as<T>(user:string,fn:()=>Promise<T>){await db`select set_config('test.uid',${user},false)`;await db.unsafe('SET ROLE authenticated');try{return await fn();}finally{await db.unsafe('RESET ROLE');}}
const permissions=['finance.view','finance.prepare','finance.approve','finance.process','finance.reject','finance.invoice.register'];
const deniedCalls=[
 'admin_financial_summary()', 'admin_financial_transactions()', 'admin_payout_requests()',
 `store_ledger_summary('${store}')`, `admin_register_external_invoice('${id}','n','s',now(),10000)`,
 `admin_settle_payout('${id}','approved')`, `admin_withdrawal_action('${id}','approve')`,
 'admin_signup_fees()', 'admin_list_subscriptions()', `admin_confirm_signup_fee('${id}')`,
 `admin_waive_signup_fee('${store}','local reason')`, `admin_reject_signup_fee('${id}','local reason')`,
 `admin_reprocess_subscription('LOCAL',true)`, `admin_approve_agency_live_fee('${id}')`, `admin_reject_agency_live_fee('${id}','local reason')`,
];
describe.skipIf(process.env['FINANCE_PERMISSIONS_LOCAL']!=='1')('Blocos A/B — PostgreSQL isolado, autorização real',()=>{
 beforeAll(async()=>{
  await db.unsafe(readFileSync('src/lib/__tests__/fixtures/finance-permission-separation.sql','utf8'));
  await db.unsafe(readFileSync('drizzle/migrations/0032_finance_management_permission_separation.sql','utf8'));
  await db`insert into auth.users values(${manager},'manager@local.test',now()),(${generic},'admin@local.test',now()),(${finance},'finance@local.test',now()),(${owner},'owner@local.test',now())`;
  await db`insert into user_roles(user_id,role) values(${manager},'admin'),(${generic},'admin')`;
  await db`insert into staff_roles(id,name,category,permissions) values(${id},'LOCAL FINANCE','financeiro',${permissions})`;
  await db`insert into staff_members(user_id,role_id,status,permissions) values(${finance},${id},'active',ARRAY['finance.view'])`;
  await db`insert into stores(id,owner_id,name,partner_type) values(${store},${owner},'LOCAL STORE','retail')`;
  await db`insert into ledger_entries(id,store_id,net_aoa) values(${id},${store},10000)`;
  await db`insert into payouts(id,store_id,net_aoa) values(${id},${store},10000)`;
  await db`insert into store_withdrawals(id,store_id,requested_by,amount_aoa,status,destination) values(${id},${store},${owner},10000,'PENDING_REVIEW','{"version":"1"}')`;
  await db`insert into payout_requests(id,user_id,amount_aoa,status,kind,destination) values(${id},${owner},10000,'pending','affiliate','{"version":"1"}')`;
  await db`insert into invoices(id,store_id,issuer_kind,total_aoa) values(${id},${store},'platform',10000)`;
 },60000);
 afterAll(async()=>{await db.end();});
 it.each(permissions)('Gestor Geral conserva %s',async p=>{const [r]=await as(manager,()=>db`select staff_can(${p}) ok`);expect(r?.['ok']).toBe(true);});
 it.each(deniedCalls)('admin sem atribuição recusado: %s',async call=>{await expect(as(generic,()=>db.unsafe(`select ${call}`))).rejects.toThrow(/not_authorized|forbidden/);});
 it('documentos fiscais não revelados a admin sem atribuição',async()=>{expect(await as(generic,()=>db`select * from admin_platform_fiscal_documents()`)).toHaveLength(0);});
 it.each(['ledger_entries','payouts','store_withdrawals','payout_requests','invoices'])('RLS %s: admin sem permissão não lê; financeiro e titular leem',async table=>{
  expect(await as(generic,()=>db.unsafe(`select id from ${table}`))).toHaveLength(0);
  expect(await as(finance,()=>db.unsafe(`select id from ${table}`))).toHaveLength(1);
  expect(await as(owner,()=>db.unsafe(`select id from ${table}`))).toHaveLength(1);
 });
 it.each(['finance.approve','finance.process','finance.reject','finance.invoice.register'])('só finance.view não dá %s',async p=>{const [r]=await as(finance,()=>db`select staff_can(${p}) ok`);expect(r?.['ok']).toBe(false);});
 it.each(['approved','processing','paid','rejected','cancelled'])('consulta não permite decisão de pagamento %s',async status=>{await expect(as(finance,()=>db`select admin_settle_payout(${id},${status})`)).rejects.toThrow('not_authorized');});
 it.each(['approve','process','pay','reject'])('consulta não permite ação sobre levantamento %s',async action=>{await expect(as(finance,()=>db`select admin_withdrawal_action(${id},${action})`)).rejects.toThrow('not_authorized');});
 it.each(['finance.approve','finance.process','finance.reject','finance.invoice.register'])('atribuição individual %s não concede as outras decisões',async p=>{
  await db`update staff_members set permissions=ARRAY['finance.view',${p}] where user_id=${finance}`;
  try{for(const x of permissions.filter(x=>x!=='finance.prepare')){const [r]=await as(finance,()=>db`select staff_can(${x}) ok`);expect(r?.['ok']).toBe(x==='finance.view'||x===p);}}
  finally{await db`update staff_members set permissions=ARRAY['finance.view'] where user_id=${finance}`;}
 });
 it.each(['suspended','revoked'])('%s elimina leitura/RPC',async status=>{
  await db`update staff_members set status=${status} where user_id=${finance}`;
  try{expect(await as(finance,()=>db`select id from ledger_entries`)).toHaveLength(0);await expect(as(finance,()=>db`select admin_financial_summary()`)).rejects.toThrow('forbidden');}
  finally{await db`update staff_members set status='active' where user_id=${finance}`;}
 });
 it('retirada de finance.view revoga leitura',async()=>{await db`update staff_members set permissions=ARRAY[]::text[] where user_id=${finance}`;try{expect(await as(finance,()=>db`select id from ledger_entries`)).toHaveLength(0);}finally{await db`update staff_members set permissions=ARRAY['finance.view'] where user_id=${finance}`;}});
 it('Gestor Geral não marca pagamento como pago sem confirmação bancária',async()=>{const [r]=await as(manager,()=>db`select admin_settle_payout(${id},'paid') r`);expect(r?.['r']).toMatchObject({ok:false,reason:'bank_confirmation_required'});});
 it('Gestor Geral não marca levantamento como pago sem confirmação bancária',async()=>{const [r]=await as(manager,()=>db`select admin_withdrawal_action(${id},'pay') r`);expect(r?.['r']).toMatchObject({ok:false,reason:'bank_confirmation_required'});});
 it('autoaprovação de pagamento continua bloqueada',async()=>{await db`update payout_requests set user_id=${manager} where id=${id}`;try{const [r]=await as(manager,()=>db`select admin_settle_payout(${id},'approved') r`);expect(r?.['r']).toMatchObject({ok:false,reason:'self_approval_forbidden'});}finally{await db`update payout_requests set user_id=${owner} where id=${id}`;}});
 it('autoaprovação de levantamento continua bloqueada',async()=>{await db`update store_withdrawals set requested_by=${manager} where id=${id}`;try{await expect(as(manager,()=>db`select admin_withdrawal_action(${id},'approve')`)).rejects.toThrow('self_approval_forbidden');}finally{await db`update store_withdrawals set requested_by=${owner} where id=${id}`;}});
 it('aprovar/rejeitar subscrição são permissões separadas',async()=>{for(const [p,approve] of [['finance.approve',true],['finance.reject',false]] as const){await db`update staff_members set permissions=ARRAY['finance.view',${p}] where user_id=${finance}`;try{const [r]=await as(finance,()=>db`select admin_reprocess_subscription('LOCAL_NOT_FOUND',${approve}) r`);expect(r?.['r']).toMatchObject({ok:false,reason:'not_found'});await expect(as(finance,()=>db`select admin_reprocess_subscription('LOCAL_NOT_FOUND',${!approve})`)).rejects.toThrow('not_authorized');}finally{await db`update staff_members set permissions=ARRAY['finance.view'] where user_id=${finance}`;}}});
 it('valores e estados de ensaio intactos após recusas',async()=>{const [r]=await db`select (select net_aoa from ledger_entries limit 1) ledger,(select status from payout_requests limit 1) payout,(select status from store_withdrawals limit 1) wd`;expect(Number(r?.['ledger'])).toBe(10000);expect(r?.['payout']).toBe('pending');expect(r?.['wd']).toBe('PENDING_REVIEW');});
});
