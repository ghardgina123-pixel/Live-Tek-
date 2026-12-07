import { readFileSync } from 'node:fs';
import postgres from 'postgres';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

// Socket literal: never reads PG*, app configuration, credentials or a remote URL.
const options = { onnotice: () => {}, host: '/tmp/liveteka-m2-isolated/socket', port: 55444, user: 'postgres', database: 'postgres', max: 1 };
const enabled = process.env['M2_ISOLATED_TEST'] === '1';
const db = postgres(options);
const manager = 'ec01cf61-f7cb-438e-a864-2e7020198658'; // local facsimile required by pinned SQL, no real session
const generic = '00000000-0000-4000-8000-000000000002';
const limits = '00000000-0000-4000-8000-000000000003';
const reviewer = '00000000-0000-4000-8000-000000000004';
const person = '00000000-0000-4000-8000-000000000005';
const outsider = '00000000-0000-4000-8000-000000000006';
const initialRole = '00000000-0000-4000-8000-000000000101';
const limitsRole = '00000000-0000-4000-8000-000000000102';
type Json = Record<string, unknown>;
async function session<T>(id: string | null, action: () => Promise<T>, connection = db, role = 'authenticated'): Promise<T> {
  await connection`select set_config('test.uid',${id ?? ''},false)`;
  await connection.unsafe(`SET ROLE ${role}`);
  try { return await action(); } finally { await connection.unsafe('RESET ROLE'); }
}
async function result(rows: Promise<postgres.RowList<postgres.Row[]>>): Promise<Json> {
  const [row] = await rows;
  if (!row?.['result'] || typeof row['result'] !== 'object') throw new Error('missing_rpc_result');
  return row['result'] as Json;
}
async function invite(email: string, role = limitsRole, connection = db) {
  const r = await session(manager, () => result(connection`select admin_invite_staff(${email},${role},'EXPLICIT LOCAL NOMINATION') as result`), connection);
  expect(r['ok']).toBe(true);
  expect(r).not.toHaveProperty('token');
  const [queued] = await connection`select payload->>'text' as text from local_email_queue order by id desc limit 1`;
  const token = String(queued?.['text']).split('#token=')[1];
  if (!token || !/^[a-f0-9]{64}$/.test(token)) throw new Error('missing_local_token');
  return { id: String(r['invitation_id']), version: Number(r['version']), token, response: r };
}
async function bootstrap() {
  const i = await invite('single.use@local.test', initialRole);
  expect(await session(reviewer, () => result(db`select accept_staff_invite(${i.token}) as result`))).toMatchObject({ ok: true });
  return i;
}
async function request(payload: Record<string, postgres.JSONValue> = { name: 'Local team role', category: 'gestor', permissions: ['team.read'] }) {
  const r = await session(manager, () => result(db`select admin_request_staff_change('role.save',${db.json(payload)},'LOCAL ROLE PROPOSAL') as result`));
  expect(r['ok']).toBe(true);
  return String(r['request_id']);
}
async function decision(id: string, approve = true, actor = reviewer, connection = db) {
  return session(actor, () => result(connection`select admin_review_staff_change(${id},${approve},'LOCAL INDEPENDENT DECISION') as result`), connection);
}

describe.skipIf(!enabled)('M2 only — disposable PostgreSQL, no M1, no real emails', () => {
  beforeAll(async () => {
    const [r] = await db`select current_setting('listen_addresses') as listen, inet_server_addr() is null as socket`;
    expect(r).toMatchObject({ listen: '', socket: true });
  });
  beforeEach(async () => {
    await db.unsafe('DROP SCHEMA IF EXISTS public CASCADE; DROP SCHEMA IF EXISTS auth CASCADE; DROP SCHEMA IF EXISTS extensions CASCADE; CREATE SCHEMA public; DROP ROLE IF EXISTS anon,authenticated,service_role;');
    await db.unsafe(readFileSync('src/lib/__tests__/fixtures/m1-m2-security.sql', 'utf8'));
    // Standard auth schema access reproduced locally; no access to a real auth service.
    await db.unsafe('GRANT USAGE ON SCHEMA auth,public TO authenticated,anon,service_role;');
    await db.unsafe('CREATE TRIGGER local_existing_audit_immutable BEFORE UPDATE OR DELETE ON financial_audit_log FOR EACH ROW EXECUTE FUNCTION block_mutation(); GRANT INSERT ON financial_audit_log TO service_role;');
    await db.unsafe(readFileSync('docs/finance/m2-seguranca-final-2026-12-01.sql', 'utf8'));
    // DLQ transport double. This verifies the double ACL, not the hosted queue configuration.
    await db.unsafe('CREATE TABLE local_email_dlq (LIKE local_email_queue INCLUDING ALL); REVOKE ALL ON local_email_dlq FROM PUBLIC,anon,authenticated,service_role;');
  });
  afterEach(async () => { await db.unsafe('RESET ROLE'); });
  afterAll(async () => { await db.end(); });

  it('01 installation creates templates only, no accounts or members', async () => {
    const [r] = await db`select (select count(*)::int from auth.users) as users,(select count(*)::int from staff_members) as members,(select count(*)::int from staff_roles) as templates`;
    expect(r).toMatchObject({ users: 7, members: 0, templates: 2 });
  });
  it('02 explicit bootstrap nomination and voluntary verified acceptance', async () => {
    const i = await invite('single.use@local.test', initialRole);
    const [before] = await db`select count(*)::int as n from staff_members`; expect(before?.['n']).toBe(0);
    await session(reviewer, () => db`select accept_staff_invite(${i.token})`);
    const [r] = await db`select nominated_user_id,accepted_by,status from staff_invitations where id=${i.id}`;
    expect(r).toMatchObject({ nominated_user_id: reviewer, accepted_by: reviewer, status: 'accepted' });
  });
  it('03 bootstrap rejects missing or unconfirmed nominees', async () => {
    await expect(invite('nonexistent@local.test',initialRole)).rejects.toThrow('verified_bootstrap_reviewer_required');
    await db`update auth.users set email_confirmed_at=null where id=${reviewer}`;
    await expect(invite('single.use@local.test',initialRole)).rejects.toThrow('verified_bootstrap_reviewer_required');
  });
  it('04 bootstrap cannot nominate oneself or another administrator', async () => {
    await expect(invite('antoniogarciagarcia375@gmail.com',initialRole)).rejects.toThrow('self_or_admin_invitation_forbidden');
    await expect(invite('second.admin@local.test',initialRole)).rejects.toThrow('self_or_admin_invitation_forbidden');
  });
  it('05 bootstrap cannot accept as another identity', async () => {
    const i = await invite('single.use@local.test',initialRole);
    await expect(session(outsider, () => db`select accept_staff_invite(${i.token})`)).rejects.toThrow('invalid_invitation');
  });
  it('06 bootstrap closes permanently even after member revocation', async () => {
    await bootstrap();
    await session(manager, () => db`select admin_set_staff_status(${reviewer},'revoked',1,'LOCAL REVOCATION')`);
    await expect(invite('invited.person@local.test',initialRole)).rejects.toThrow('bootstrap_permanently_closed');
  });
  it('07 initial reviewer has no financial or limit permissions', async () => {
    await bootstrap();
    for (const p of ['finance.view','finance.prepare','finance.approve','finance.process','finance.reject','limits.read','limits.manage','limits.review','team.manage']) {
      const [r] = await session(reviewer, () => db`select staff_can(${p}) as permitted`); expect(r?.['permitted']).toBe(false);
    }
    const [r] = await session(reviewer, () => db`select staff_can('team.read') as read,staff_can('team.approve') as review`);
    expect(r).toMatchObject({ read: true, review: true });
  });
  it('08 generic administrators inherit no staff or financial permissions', async () => {
    for (const p of ['team.read','team.manage','team.approve','limits.read','limits.manage','limits.review','finance.view','finance.process']) {
      const [r] = await session(generic, () => db`select staff_can(${p}) as permitted`); expect(r?.['permitted']).toBe(false);
    }
    await expect(session(generic, () => db`select admin_invite_staff('outsider@local.test',${limitsRole},'LOCAL ATTACK')`)).rejects.toThrow('designated_inviter_only');
  });
  it('09 pinned manager loses authority when email or verification changes', async () => {
    await db`update auth.users set email_confirmed_at=null where id=${manager}`;
    await expect(invite('limit.reviewer@local.test')).rejects.toThrow('designated_inviter_only');
    await db`update auth.users set email_confirmed_at=now(),email='changed@local.test' where id=${manager}`;
    await expect(invite('limit.reviewer@local.test')).rejects.toThrow('designated_inviter_only');
  });
  it('10 self approval is refused by the review RPC', async () => {
    const id = await request(); await expect(decision(id,true,manager)).rejects.toMatchObject({code:'P0001',message:'self_approval_forbidden'});
  });
  it('11 independent reviewer approves a role and audit records both actors', async () => {
    await bootstrap(); const id = await request(); expect(await decision(id)).toMatchObject({ ok:true,status:'approved' });
    const [r] = await db`select requested_by,reviewed_by,status from staff_change_requests where id=${id}`;
    expect(r).toMatchObject({ requested_by:manager,reviewed_by:reviewer,status:'approved' });
    const [a] = await db`select count(*)::int as n from financial_audit_log where resource_id=${id} and action in ('team.change.requested','team.change.approved')`;
    expect(a?.['n']).toBe(2);
  });
  it('12 approved decisions cannot be reviewed or rewritten again', async () => {
    await bootstrap(); const id = await request(); await decision(id);
    await expect(decision(id,false)).rejects.toThrow('missing_or_terminal_request');
    await expect(db`update staff_change_requests set status='pending' where id=${id}`).rejects.toThrow('immutable_or_self_review');
  });
  it('13 rejected decisions are terminal and do not create roles', async () => {
    await bootstrap(); const id = await request(); expect(await decision(id,false)).toMatchObject({ ok:true,status:'rejected' });
    await expect(decision(id)).rejects.toThrow('missing_or_terminal_request');
    const [r] = await db`select count(*)::int as n from staff_roles`; expect(r?.['n']).toBe(2);
  });
  it('14 pending payloads cannot be rewritten or deleted', async () => {
    const id = await request();
    await expect(db`update staff_change_requests set reason='TAMPER' where id=${id}`).rejects.toThrow('immutable_or_self_review');
    await expect(db`delete from staff_change_requests where id=${id}`).rejects.toThrow('immutable_request');
  });
  it('15 accountant payment execution and invalid categories are rejected', async () => {
    for (const payload of [
      {name:'Unsafe accountant',category:'contabilista',permissions:['finance.view','finance.process']},
      {name:'Unsafe category',category:'apronal_limites',permissions:['limits.review']},
      {name:'Unsafe limits role',category:'aprovador_limites',permissions:['limits.review','finance.view']},
    ]) await expect(request(payload)).rejects.toThrow('invalid_permissions');
  });
  it('16 limit reviewer has only limits.review and cannot invite or review team', async () => {
    const i=await invite('limit.reviewer@local.test'); await session(limits,()=>db`select accept_staff_invite(${i.token})`);
    const [r]=await session(limits,()=>db`select staff_can('limits.review') as limits,staff_can('finance.view') as finance,staff_can('team.approve') as team`);
    expect(r).toMatchObject({limits:true,finance:false,team:false});
    await expect(decision(await request(),true,limits)).rejects.toThrow('not_authorized');
    await expect(session(limits,()=>db`select admin_invite_staff('outsider@local.test',${limitsRole},'LOCAL ATTACK')`)).rejects.toThrow('designated_inviter_only');
  });
  it('17 tokens are hashed, absent from RPC metadata and financial audit', async () => {
    const i=await invite('limit.reviewer@local.test');
    const [r]=await db`select token_hash=extensions.digest(${i.token},'sha256') as hashed from staff_invitations where id=${i.id}`; expect(r?.['hashed']).toBe(true);
    expect(JSON.stringify(i.response).includes(i.token)).toBe(false);
    const [a]=await db`select exists(select 1 from financial_audit_log where to_jsonb(financial_audit_log)::text like ${'%'+i.token+'%'}) as leak`; expect(a?.['leak']).toBe(false);
  });
  it('18 tokens reject wrong recipient and single-use replay', async () => {
    const i=await invite('invited.person@local.test');
    await expect(session(outsider,()=>db`select accept_staff_invite(${i.token})`)).rejects.toThrow('invalid_invitation');
    await session(person,()=>db`select accept_staff_invite(${i.token})`);
    await expect(session(person,()=>db`select accept_staff_invite(${i.token})`)).rejects.toThrow('invalid_invitation');
    const [r]=await db`select token_hash is null as cleared from staff_invitations where id=${i.id}`; expect(r?.['cleared']).toBe(true);
  });
  it('19 unconfirmed email cannot accept a valid invitation', async () => {
    const i=await invite('invited.person@local.test'); await db`update auth.users set email_confirmed_at=null where id=${person}`;
    await expect(session(person,()=>db`select accept_staff_invite(${i.token})`)).rejects.toThrow('invalid_invitation');
  });
  it('20 matching email on a different UUID does not bypass nomination', async () => {
    const i=await invite('invited.person@local.test');
    await db`update auth.users set email='replaced@local.test' where id=${person}`;
    await db`update auth.users set email='invited.person@local.test' where id=${outsider}`;
    await expect(session(outsider,()=>db`select accept_staff_invite(${i.token})`)).rejects.toThrow('invitation_identity_mismatch');
  });
  it('21 accountless invitation creates no account and binds only on verified acceptance', async () => {
    const i=await invite('new.person@local.test');
    const [r]=await db`select count(*)::int as n from auth.users`; expect(r?.['n']).toBe(7);
    const newId='00000000-0000-4000-8000-000000000008';
    await db`insert into auth.users values(${newId},'new.person@local.test',now())`;
    await session(newId,()=>db`select accept_staff_invite(${i.token})`);
    const [m]=await db`select accepted_by from staff_invitations where id=${i.id}`; expect(m?.['accepted_by']).toBe(newId);
  });
  it('22 expiry refuses even a retained queue token', async () => {
    const i=await invite('invited.person@local.test'); await db`update staff_invitations set expires_at=clock_timestamp()-interval '1 second' where id=${i.id}`;
    await expect(session(person,()=>db`select accept_staff_invite(${i.token})`)).rejects.toThrow('invalid_invitation');
  });
  it('23 revocation invalidates token retained in local DLQ', async () => {
    const i=await invite('invited.person@local.test'); await db`insert into local_email_dlq select * from local_email_queue`;
    await session(manager,()=>db`select admin_revoke_staff_invitation(${i.id},${i.version},'LOCAL REVOCATION')`);
    await expect(session(person,()=>db`select accept_staff_invite(${i.token})`)).rejects.toThrow('invalid_invitation');
    const [r]=await db`select count(*)::int as n from local_email_dlq`; expect(r?.['n']).toBe(1);
  });
  it('24 reissue invalidates old token and increments invitation version', async () => {
    const first=await invite('invited.person@local.test'); const second=await invite('invited.person@local.test');
    expect(second.version).toBe(first.version+1);
    await expect(session(person,()=>db`select accept_staff_invite(${first.token})`)).rejects.toThrow('invalid_invitation');
    await session(person,()=>db`select accept_staff_invite(${second.token})`);
  });
  it('25 suppressed and unsubscribed recipients cause no queue or token writes', async () => {
    await db`insert into suppressed_emails(email) values('invited.person@local.test')`;
    await db`insert into email_unsubscribe_tokens values('limit.reviewer@local.test','LOCAL-ONLY',now())`;
    for(const e of ['invited.person@local.test','limit.reviewer@local.test']) {
      expect(await session(manager,()=>result(db`select admin_invite_staff(${e},${limitsRole},'LOCAL SUPPRESSION') as result`))).toMatchObject({ok:false,reason:'email_suppressed'});
    }
    const [r]=await db`select (select count(*)::int from staff_invitations) as invites,(select count(*)::int from local_email_queue) as queue`; expect(r).toMatchObject({invites:0,queue:0});
  });
  it('26 local queue and DLQ payloads are inaccessible to all application roles', async () => {
    await invite('invited.person@local.test'); await db`insert into local_email_dlq select * from local_email_queue`;
    for(const role of ['anon','authenticated','service_role']) for(const table of ['local_email_queue','local_email_dlq']) {
      await expect(session(manager,()=>db.unsafe(`select payload from ${table}`),db,role)).rejects.toThrow('permission denied');
    }
  });
  it('27 token columns cannot be selected even by the manager', async () => {
    await bootstrap();
    await expect(session(manager,()=>db`select token_hash from staff_invitations`)).rejects.toThrow('permission denied');
    await expect(session(manager,()=>db`select invite_token_hash from staff_members`)).rejects.toThrow('permission denied');
  });
  it('28 RLS hides every team table from outsider and generic admin', async () => {
    await bootstrap(); await request();
    for(const actor of [outsider,generic]) for(const table of ['staff_roles','staff_members','staff_invitations','staff_change_requests']) {
      const rows=await session(actor,()=>db.unsafe(`select ${table==='staff_members'?'user_id':table==='staff_invitations'?'id,email':'*'} from ${table}`)); expect(rows).toHaveLength(0);
    }
  });
  it('29 member sees own member and role but not team invitations', async () => {
    await bootstrap(); const i=await invite('limit.reviewer@local.test'); await session(limits,()=>db`select accept_staff_invite(${i.token})`);
    expect(await session(limits,()=>db`select user_id from staff_members`)).toEqual([{user_id:limits}]);
    expect(await session(limits,()=>db`select id from staff_roles`)).toEqual([{id:limitsRole}]);
    expect(await session(limits,()=>db`select id from staff_invitations`)).toHaveLength(0);
  });
  it('30 manager and initial team reviewer can consult team metadata', async () => {
    await bootstrap(); await request();
    for(const actor of [manager,reviewer]) {
      expect(await session(actor,()=>db`select id from staff_roles`)).toHaveLength(2);
      expect(await session(actor,()=>db`select user_id from staff_members`)).toHaveLength(1);
      expect(await session(actor,()=>db`select id from staff_invitations`)).toHaveLength(1);
      expect(await session(actor,()=>db`select id from staff_change_requests`)).toHaveLength(1);
    }
  });
  it('31 direct writes and TRUNCATE are forbidden to all app roles', async () => {
    for(const role of ['anon','authenticated','service_role']) for(const table of ['staff_roles','staff_members','staff_invitations','staff_change_requests']) for(const sql of [`insert into ${table} default values`,`delete from ${table}`,`update ${table} set ${table==='staff_members'?'version=version':'id=id'}`,`truncate ${table}`]) {
      await expect(session(manager,()=>db.unsafe(sql),db,role)).rejects.toMatchObject({code:'42501'});
    }
  });
  it('32 private recipient/delivery/authorization RPCs cannot be called by app roles', async () => {
    for(const role of ['anon','authenticated','service_role']) for(const sql of ["select staff_authorize('team.read')",'select staff_invite_authorize()',`select staff_invitation_recipient('${outsider}','invalid')`,`select staff_invitation_delivery('${outsider}',1,'queued')`]) {
      await expect(session(manager,()=>db.unsafe(sql),db,role)).rejects.toMatchObject({code:'42501'});
    }
  });
  it('33 public RPC grants exclude anonymous and service callers', async () => {
    const signatures=['staff_can(text)','admin_request_staff_change(text,jsonb,text)','admin_review_staff_change(uuid,boolean,text)','admin_invite_staff(text,uuid,text)','accept_staff_invite(text)','admin_set_staff_status(uuid,text,bigint,text)','admin_revoke_staff_invitation(uuid,bigint,text)'];
    for(const signature of signatures) {
      const [r]=await db`select has_function_privilege('authenticated',${signature},'EXECUTE') as auth,has_function_privilege('anon',${signature},'EXECUTE') as anon,has_function_privilege('service_role',${signature},'EXECUTE') as service`;
      expect(r).toMatchObject({auth:true,anon:false,service:false});
    }
    await expect(session(null,()=>db`select admin_request_staff_change('role.save','{}'::jsonb,'LOCAL ATTACK')`)).rejects.toThrow('not_authenticated');
  });
  it('34 suspended and revoked membership immediately blocks all staff authority', async () => {
    await bootstrap();
    await session(manager,()=>db`select admin_set_staff_status(${reviewer},'suspended',1,'LOCAL SUSPENSION')`);
    await expect(decision(await request())).rejects.toThrow('not_authorized');
    await session(manager,()=>db`select admin_set_staff_status(${reviewer},'revoked',2,'LOCAL REVOCATION')`);
    const [r]=await session(reviewer,()=>db`select staff_can('team.approve') as permitted`); expect(r?.['permitted']).toBe(false);
  });
  it('35 stale member versions and self status changes fail', async () => {
    await bootstrap();
    await expect(session(manager,()=>db`select admin_set_staff_status(${manager},'active',1,'LOCAL ATTACK')`)).rejects.toThrow('invalid_or_self_change');
    await expect(session(manager,()=>db`select admin_set_staff_status(${reviewer},'suspended',99,'LOCAL STALE')`)).rejects.toThrow('missing_terminal_or_conflict');
  });
  it('36 concurrent token acceptances produce one member and one success', async () => {
    const i=await invite('invited.person@local.test'); const other=postgres(options);
    try {
      const outcomes=await Promise.allSettled([session(person,()=>db`select accept_staff_invite(${i.token})`),session(person,()=>other`select accept_staff_invite(${i.token})`,other)]);
      expect(outcomes.filter(x=>x.status==='fulfilled')).toHaveLength(1);
      const [r]=await db`select count(*)::int as n from staff_members where user_id=${person}`; expect(r?.['n']).toBe(1);
    } finally { await other.end(); }
  });
  it('37 concurrent nominations cannot create two pending bootstrap reviewers', async () => {
    const other=postgres(options);
    try {
      const outcomes=await Promise.allSettled([invite('single.use@local.test',initialRole),invite('invited.person@local.test',initialRole,other)]);
      expect(outcomes.filter(x=>x.status==='fulfilled')).toHaveLength(1);
      const [r]=await db`select count(*)::int as n from staff_invitations where bootstrap and status='pending'`; expect(r?.['n']).toBe(1);
    } finally { await other.end(); }
  });
  it('38 concurrent reviews yield one terminal decision and one role creation', async () => {
    await bootstrap(); const id=await request(); const other=postgres(options);
    try {
      const outcomes=await Promise.allSettled([decision(id),decision(id,true,reviewer,other)]);
      expect(outcomes.filter(x=>x.status==='fulfilled')).toHaveLength(1);
      const [r]=await db`select count(*)::int as n from staff_roles`; expect(r?.['n']).toBe(3);
    } finally { await other.end(); }
  });
  it('39 role change invalidates previously issued invitation', async () => {
    await bootstrap(); const id=await request(); await decision(id);
    const [role]=await db`select id,version from staff_roles where name='Local team role'`; const roleId=String(role?.['id']);
    const i=await invite('invited.person@local.test',roleId);
    const change=await request({id:roleId,version:1,name:'Local renamed role',category:'gestor',permissions:['team.read','team.manage']}); await decision(change);
    await expect(session(person,()=>db`select accept_staff_invite(${i.token})`)).rejects.toThrow('invitation_role_changed');
  });
  it('40 concurrent role review and invitation never activate stale permissions', async () => {
    await bootstrap(); const id=await request(); await decision(id);
    const [role]=await db`select id from staff_roles where name='Local team role'`; const roleId=String(role?.['id']);
    const change=await request({id:roleId,version:1,name:'Local renamed role',category:'gestor',permissions:['team.read','team.manage']}); const other=postgres(options);
    try {
      const [i]=await Promise.all([invite('invited.person@local.test',roleId),decision(change,true,reviewer,other)]);
      const [r]=await db`select i.role_version=r.version as current from staff_invitations i join staff_roles r on r.id=i.role_id where i.id=${i.id}`;
      if(r?.['current']) await session(person,()=>db`select accept_staff_invite(${i.token})`);
      else await expect(session(person,()=>db`select accept_staff_invite(${i.token})`)).rejects.toThrow('invitation_role_changed');
    } finally {await other.end();}
  });
  it('41 existing audit writer and service INSERT ACL remain unchanged', async () => {
    await session(manager,()=>db`select fin_audit('local.existing.module','local',null,null,null,'ok',null)`);
    const [r]=await db`select has_table_privilege('service_role','financial_audit_log','INSERT') as insert, exists(select 1 from financial_audit_log where action='local.existing.module') as written`;
    expect(r).toMatchObject({insert:true,written:true});
    await expect(db`update financial_audit_log set action='TAMPER'`).rejects.toThrow('immutable_record');
    await expect(db`delete from financial_audit_log`).rejects.toThrow('immutable_record');
    await expect(db`truncate financial_audit_log`).rejects.toThrow('immutable_record');
  });
  it('43 member permissions require independent review and stay inside role ceiling', async () => {
    await bootstrap(); const roleRequest=await request({name:'Local manager role',category:'gestor',permissions:['team.read','team.manage']}); await decision(roleRequest);
    const [role]=await db`select id from staff_roles where name='Local manager role'`; const roleId=String(role?.['id']);
    const i=await invite('invited.person@local.test',roleId); await session(person,()=>db`select accept_staff_invite(${i.token})`);
    const payload={user_id:person,role_id:roleId,version:1,permissions:['team.read']};
    const r=await session(manager,()=>result(db`select admin_request_staff_change('member.permissions',${db.json(payload)},'LOCAL REDUCE AUTHORITY') as result`));
    const [before]=await db`select permissions from staff_members where user_id=${person}`; expect(before?.['permissions']).toEqual(['team.read','team.manage']);
    await decision(String(r['request_id']));
    const [after]=await db`select permissions,version from staff_members where user_id=${person}`; expect(after).toMatchObject({permissions:['team.read'],version:'2'});
    await expect(session(manager,()=>db`select admin_request_staff_change('member.permissions',${db.json({...payload,version:2,permissions:['team.read','team.approve']})},'LOCAL EXCESS PERMISSION')`)).rejects.toThrow('role_permission_ceiling');
  });
  it('44 administrators cannot be promoted through member permission review', async () => {
    await bootstrap();
    await db`insert into staff_members(user_id,role_id,status,permissions,invited_by,accepted_at) values(${generic},${limitsRole},'active',ARRAY['limits.review'],${manager},now())`;
    const payload={user_id:generic,role_id:limitsRole,version:1,permissions:['limits.review']};
    const r=await session(manager,()=>result(db`select admin_request_staff_change('member.permissions',${db.json(payload)},'LOCAL ADMIN PROMOTION ATTACK') as result`));
    await expect(decision(String(r['request_id']))).rejects.toThrow('self_or_admin_change_forbidden');
    const [p]=await session(generic,()=>db`select staff_can('limits.review') as allowed`); expect(p?.['allowed']).toBe(false);
  });
  it('45 loss of requester authority blocks an already pending decision', async () => {
    await bootstrap(); const id=await request();
    await db`update auth.users set email_confirmed_at=null where id=${manager}`;
    await expect(decision(id)).rejects.toThrow('requester_no_longer_authorized');
  });
  it('46 queue failure rolls back invitation, unsubscribe token and audit writes', async () => {
    await db.unsafe("CREATE OR REPLACE FUNCTION enqueue_email(queue_name text,payload jsonb) RETURNS bigint LANGUAGE sql AS 'SELECT NULL::bigint'");
    await expect(invite('invited.person@local.test')).rejects.toThrow('invitation_queue_failed');
    const [r]=await db`select (select count(*)::int from staff_invitations) as invites,(select count(*)::int from email_unsubscribe_tokens) as unsubscribe,(select count(*)::int from financial_audit_log) as audit`;
    expect(r).toMatchObject({invites:0,unsubscribe:0,audit:0});
  });
  it('47 concurrent permission changes apply only one matching member version', async () => {
    await bootstrap(); const i=await invite('invited.person@local.test'); await session(person,()=>db`select accept_staff_invite(${i.token})`);
    const payload={user_id:person,role_id:limitsRole,version:1,permissions:['limits.review']};
    const submit=()=>session(manager,()=>result(db`select admin_request_staff_change('member.permissions',${db.json(payload)},'LOCAL CONCURRENT PERMISSIONS') as result`));
    const first=await submit(); const second=await submit(); const other=postgres(options);
    try {
      const outcomes=await Promise.allSettled([decision(String(first['request_id'])),decision(String(second['request_id']),true,reviewer,other)]);
      expect(outcomes.filter(x=>x.status==='fulfilled')).toHaveLength(1);
      const refused=outcomes.find((x): x is PromiseRejectedResult => x.status==='rejected'); expect(String(refused?.reason)).toContain('configuration_changed_reload');
      const [r]=await db`select version from staff_members where user_id=${person}`; expect(String(r?.['version'])).toBe('2');
    } finally {await other.end();}
  });
  it('48 team reviewer cannot read limit proposals; only author and limit reviewer can', async () => {
    await bootstrap();
    const i=await invite('limit.reviewer@local.test'); await session(limits,()=>db`select accept_staff_invite(${i.token})`);
    await db`select set_config('test.uid',${manager},false)`;
    await db`insert into staff_change_requests(operation,payload,requested_by,reason) values('limits.change','{"currency":"AOA"}',${manager},'LOCAL VISIBILITY TEST')`;
    await db`select set_config('test.uid','',false)`;
    expect(await session(reviewer,()=>db`select id from staff_change_requests`)).toHaveLength(0);
    expect(await session(manager,()=>db`select id from staff_change_requests`)).toHaveLength(1);
    expect(await session(limits,()=>db`select id from staff_change_requests`)).toHaveLength(1);
  });
  it('42 no M1, financial changes, subscriptions or administrator promotion', async () => {
    await bootstrap(); const id=await request(); await decision(id);
    const [r]=await db`select (select count(*)::int from user_roles where role='admin') as admins,(select min_amount::int from withdrawal_limits where currency='AOA') as min,(select max_daily_amount::int from withdrawal_limits where currency='AOA') as max,(select timezone from withdrawal_limits where currency='AOA') as timezone,(select count(*)::int from store_subscriptions) as subscriptions,to_regprocedure('admin_save_withdrawal_limit(text,text,text,numeric,numeric,bigint,text)') is null as no_m1`;
    expect(r).toMatchObject({admins:2,min:10000,max:200000,timezone:'Africa/Luanda',subscriptions:0,no_m1:true});
    const [promoted]=await db`select has_role(${reviewer},'admin') as admin`; expect(promoted?.['admin']).toBe(false);
  });
});
