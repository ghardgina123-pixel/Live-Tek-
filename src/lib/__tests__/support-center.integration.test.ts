import { readFileSync } from 'node:fs';
import postgres from 'postgres';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
// Ensaio exclusivamente local: PostgreSQL descartável em socket Unix (docs/support/run-support-isolated.sh).
const enabled = process.env['SUPPORT_LOCAL_TEST'] === '1';
const db = postgres({ host: '/tmp/liveteka-support-isolated/socket', port: 55446, user: 'postgres', max: 1, onnotice: () => {} });
const manager = 'ec01cf61-f7cb-438e-a864-2e7020198658';
const admin2 = '00000000-0000-4000-8000-000000000002';
const a1 = '00000000-0000-4000-8000-0000000000a1';
const a2 = '00000000-0000-4000-8000-0000000000a2';
const a3 = '00000000-0000-4000-8000-0000000000a3';
const agent = '00000000-0000-4000-8000-0000000000a4';
const staffNoSupport = '00000000-0000-4000-8000-0000000000a5';
const storeB = '00000000-0000-4000-8000-0000000000b1';
const categories = ['geral', 'esclarecimentos', 'orientacoes', 'sugestoes', 'reclamacoes', 'parcerias'];
const tables = ['support_tickets', 'support_ticket_messages', 'support_ticket_events'];
type Row = Record<string, any>;
async function sys() { await db.unsafe('RESET ROLE'); }
async function as(id: string | null) {
 await sys(); await db`select set_config('test.uid',${id ?? ''},false)`; await db.unsafe('SET ROLE authenticated');
}
async function fails(q: () => Promise<unknown>, message: string | RegExp) {
 await db.unsafe('SAVEPOINT expected_failure');
 await expect(q()).rejects.toThrow(message);
 await db.unsafe('ROLLBACK TO SAVEPOINT expected_failure');
}
async function create(category = 'geral'): Promise<{ id: string; reference: string }> {
 const [r] = await db`select support_create_ticket(${category},'Assunto local de teste','Mensagem local de teste') r`;
 return r?.['r'];
}
async function conversation(): Promise<string> {
 await as(a1);
 const [c] = await db`insert into conversations(customer_id,store_id) values(${a1},${storeB}) returning id`;
 return c?.['id'];
}
async function notifications(user: string): Promise<Row[]> {
 await sys(); return db`select kind,title,body,url from user_notifications where user_id=${user} order by created_at,kind`;
}
function transactional() {
 beforeEach(async () => { await db.unsafe('BEGIN'); });
 afterEach(async () => { await db.unsafe('ROLLBACK'); await db.unsafe('RESET ROLE'); });
}
function coreFlows(exclusiveSupport = false) {
 it.each(categories)('categoria %s: pedido criado com referência, mensagem, evento e aviso ao atendimento', async (category) => {
  await as(a1); const t = await create(category);
  expect(t.reference).toMatch(/^LT-[0-9A-F]{8}$/);
  const [own] = await db`select category,status,user_unread from support_tickets where id=${t.id}`;
  expect(own).toMatchObject({ category, status: 'nova', user_unread: false });
  await sys();
  const [m] = await db`select count(*)::int n from support_ticket_messages where ticket_id=${t.id} and author_id=${a1} and not from_staff`;
  const [e] = await db`select count(*)::int n from support_ticket_events where ticket_id=${t.id} and action='created' and to_value=${category}`;
  expect(m?.['n']).toBe(1); expect(e?.['n']).toBe(1);
  const rec = await db`select user_id from user_notifications where kind='support_new' and ref_id=${t.id} order by user_id`;
  expect(rec.map((r) => r['user_id']).sort()).toEqual((exclusiveSupport ? [agent, manager] : [admin2, agent, manager]).sort());
 });
 it('categoria, assunto e mensagem inválidos são recusados', async () => {
  await as(a1);
  await fails(() => db`select support_create_ticket('financeiro','Assunto local','Mensagem')`, 'invalid_category');
  await fails(() => db`select support_create_ticket('geral','ab','Mensagem')`, 'invalid_subject');
  await fails(() => db`select support_create_ticket('geral','Assunto local','   ')`, 'invalid_body');
  await fails(() => db`select support_create_ticket('geral','Assunto local',${'x'.repeat(5001)})`, 'invalid_body');
 });
 it('sem sessão não cria pedido; papel anónimo não executa a função', async () => {
  await as(null); await fails(() => db`select support_create_ticket('geral','Assunto local','Mensagem')`, 'not_authenticated');
  await sys(); await db.unsafe('SET ROLE anon');
  await fails(() => db`select support_create_ticket('geral','Assunto local','Mensagem')`, 'permission denied');
 });
 it('outro utilizador não vê nem responde ao pedido alheio', async () => {
  await as(a1); const t = await create();
  await as(a2);
  expect(await db`select id from support_tickets where id=${t.id}`).toHaveLength(0);
  await fails(() => db`select * from support_my_thread(${t.id})`, 'not_found');
  await fails(() => db`select support_user_reply(${t.id},'Intromissão')`, 'not_found');
 });
 it('titular não lê diretamente mensagens nem histórico interno', async () => {
  await as(a1); const t = await create();
  expect(await db`select id from support_ticket_messages where ticket_id=${t.id}`).toHaveLength(0);
  expect(await db`select id from support_ticket_events where ticket_id=${t.id}`).toHaveLength(0);
 });
 it('resposta do atendimento chega como Live Teká, sem identidade do agente, e marca não lida', async () => {
  await as(a1); const t = await create();
  await as(agent); await db`select support_agent_reply(${t.id},'Resposta oficial local')`;
  await as(a1);
  const [before] = await db`select status,user_unread from support_tickets where id=${t.id}`;
  expect(before).toMatchObject({ status: 'respondida', user_unread: true });
  const thread = await db`select * from support_my_thread(${t.id})`;
  expect(thread).toHaveLength(2);
  expect(Object.keys(thread[1] ?? {}).sort()).toEqual(['body', 'created_at', 'from_live_teka', 'id']);
  expect(thread[1]).toMatchObject({ from_live_teka: true, body: 'Resposta oficial local' });
  expect(JSON.stringify(thread)).not.toContain(agent);
  const [after] = await db`select user_unread from support_tickets where id=${t.id}`;
  expect(after?.['user_unread']).toBe(false);
  const n = (await notifications(a1)).filter((x) => x['kind'] === 'support_reply');
  expect(n).toHaveLength(1);
  expect(n[0]?.['title']).toBe('Nova resposta do Live Teká');
  expect(n[0]?.['url']).toBe(`/contactar?t=${t.id}`);
  expect(JSON.stringify(n)).not.toMatch(/AGENTE PESSOAL|00a4/);
 });
 it('resposta do titular volta a pendente, regista evento e avisa só o atendimento', async () => {
  await as(a1); const t = await create();
  await as(agent); await db`select support_agent_reply(${t.id},'Resposta oficial local','aguardando_utilizador')`;
  await as(a1); await db`select support_user_reply(${t.id},'Resposta do titular')`;
  const [s] = await db`select status from support_tickets where id=${t.id}`;
  expect(s?.['status']).toBe('pendente');
  await sys();
  const [e] = await db`select from_value,to_value from support_ticket_events where ticket_id=${t.id} and action='user_reply'`;
  expect(e).toMatchObject({ from_value: 'aguardando_utilizador', to_value: 'pendente' });
  const rec = await db`select user_id from user_notifications where kind='support_user_reply' and ref_id=${t.id}`;
  expect(rec.map((r) => r['user_id']).sort()).toEqual((exclusiveSupport ? [agent, manager] : [admin2, agent, manager]).sort());
 });
 it('pedido encerrado não aceita nova resposta do titular', async () => {
  await as(a1); const t = await create();
  await as(agent); await db`select support_agent_update(${t.id},'encerrada')`;
  await as(a1); await fails(() => db`select support_user_reply(${t.id},'Depois de encerrado')`, 'ticket_closed');
 });
 it('reclassificação, estado e responsável ficam no histórico; estado inválido é recusado', async () => {
  await as(a1); const t = await create('geral');
  await as(agent);
  await db`select support_agent_update(${t.id},'em_analise','reclamacoes',true)`;
  await fails(() => db`select support_agent_update(${t.id},'paga')`, 'invalid_status');
  await fails(() => db`select support_agent_reply(${t.id},'Texto','encerrada')`, 'invalid_status');
  const ev = await db`select action,from_value,to_value from support_ticket_events where ticket_id=${t.id} order by action`;
  expect(ev.map((e) => e['action'])).toEqual(['assigned', 'created', 'reclassified', 'status']);
  expect(ev.find((e) => e['action'] === 'reclassified')).toMatchObject({ from_value: 'geral', to_value: 'reclamacoes' });
  expect(ev.find((e) => e['action'] === 'status')).toMatchObject({ from_value: 'nova', to_value: 'em_analise' });
  const n = (await notifications(a1)).filter((x) => x['kind'] === 'support_status');
  expect(n).toHaveLength(1); expect(n[0]?.['body']).toContain('em analise');
 });
 it('utilizador comum e membro da equipa sem support.manage não atendem', async () => {
  await as(a1); const t = await create();
  for (const id of [a2, staffNoSupport]) {
   await as(id);
   const [r] = await db`select support_is_agent() ok`; expect(r?.['ok']).toBe(false);
   expect(await db`select id from support_tickets`).toHaveLength(0);
   await fails(() => db`select support_agent_reply(${t.id},'Sem permissão')`, 'forbidden');
   await fails(() => db`select support_agent_update(${t.id},'encerrada')`, 'forbidden');
  }
 });
 it('revogar a permissão do agente retira leitura e resposta de imediato', async () => {
  await as(a1); const t = await create();
  await as(agent); expect(await db`select id from support_tickets where id=${t.id}`).toHaveLength(1);
  await sys(); await db`update staff_members set status='suspended' where user_id=${agent}`;
  await as(agent);
  expect(await db`select id from support_tickets where id=${t.id}`).toHaveLength(0);
  expect(await db`select id from support_ticket_messages where ticket_id=${t.id}`).toHaveLength(0);
  await fails(() => db`select support_agent_reply(${t.id},'Depois de revogado')`, 'forbidden');
 });
 it('mensagens e histórico são imutáveis, mesmo para o dono da base', async () => {
  await as(a1); const t = await create(); await sys();
  await fails(() => db`update support_ticket_messages set body='alterado' where ticket_id=${t.id}`, 'immutable_record');
  await fails(() => db`delete from support_ticket_messages where ticket_id=${t.id}`, 'immutable_record');
  await fails(() => db`update support_ticket_events set action='x' where ticket_id=${t.id}`, 'immutable_record');
  await fails(() => db`delete from support_ticket_events where ticket_id=${t.id}`, 'immutable_record');
 });
 it('escrita direta nas tabelas de atendimento é recusada às contas autenticadas', async () => {
  await as(a1); const t = await create();
  await fails(() => db`insert into support_tickets(user_id,category,subject) values(${a1},'geral','Direto')`, /row-level security|permission denied/);
  await fails(() => db`insert into support_ticket_messages(ticket_id,author_id,from_staff,body) values(${t.id},${a1},true,'Falso Live Teká')`, /row-level security|permission denied/);
  await db.unsafe('SAVEPOINT w');
  const changed = await db`update support_tickets set status='encerrada' where id=${t.id} returning id`.catch(() => []);
  await db.unsafe('ROLLBACK TO SAVEPOINT w');
  expect(changed).toHaveLength(0);
 });
 it('avisos são privados e a função interna de aviso não é executável por contas', async () => {
  await as(a1); const t = await create();
  await as(agent); await db`select support_agent_reply(${t.id},'Resposta oficial local')`;
  await as(a2); expect(await db`select id from user_notifications where user_id=${a1}`).toHaveLength(0);
  await as(a1);
  await fails(() => db`select support_notify_agents(${t.id},'support_new','Falso','Falso')`, 'permission denied');
 });
 it('chat: cliente e loja trocam mensagens; terceiro não lê nem escreve', async () => {
  const c = await conversation();
  await db`insert into messages(conversation_id,sender_id,text) values(${c},${a1},'Olá loja')`;
  await as(a2);
  expect(await db`select text from messages where conversation_id=${c}`).toHaveLength(1);
  await db`insert into messages(conversation_id,sender_id,text) values(${c},${a2},'Olá cliente')`;
  await as(a1); expect(await db`select text from messages where conversation_id=${c}`).toHaveLength(2);
  await fails(() => db`insert into messages(conversation_id,sender_id,text) values(${c},${a2},'Falsa loja')`, 'row-level security');
  await as(a3);
  expect(await db`select id from conversations where id=${c}`).toHaveLength(0);
  expect(await db`select id from messages where conversation_id=${c}`).toHaveLength(0);
  await fails(() => db`insert into messages(conversation_id,sender_id,text) values(${c},${a3},'Intruso')`, 'row-level security');
  await fails(() => db`select chat_mark_read(${c})`, 'not_found');
 });
 it('chat: cada participante só marca a sua própria leitura pela função', async () => {
  const c = await conversation(); await sys();
  await db`update conversations set customer_read_at=now()-interval '2 hours',seller_read_at=now()-interval '2 hours' where id=${c}`;
  await as(a1); await db`insert into messages(conversation_id,sender_id,text) values(${c},${a1},'Olá loja')`;
  await as(a2);
  const [unread] = await db`select last_message_at>seller_read_at pending from conversations where id=${c}`;
  expect(unread?.['pending']).toBe(true);
  await db`select chat_mark_read(${c})`;
  const [r] = await db`select last_message_at>seller_read_at seller_pending,customer_read_at<now()-interval '1 hour' customer_untouched from conversations where id=${c}`;
  expect(r).toMatchObject({ seller_pending: false, customer_untouched: true });
 });
 it('chat: o aviso de nova mensagem vai apenas para a outra parte', async () => {
  const c = await conversation();
  await db`insert into messages(conversation_id,sender_id,text) values(${c},${a1},'Olá loja')`;
  expect((await notifications(a2)).filter((n) => n['kind'] === 'chat_message')).toHaveLength(1);
  expect((await notifications(a1)).filter((n) => n['kind'] === 'chat_message')).toHaveLength(0);
  expect((await notifications(a3)).filter((n) => n['kind'] === 'chat_message')).toHaveLength(0);
 });
}
describe.skipIf(!enabled)('Centro de Comunicação e chat — PostgreSQL descartável', () => {
 beforeAll(async () => {
  await db.unsafe(readFileSync('src/lib/__tests__/fixtures/m1-m2-security.sql', 'utf8'));
  await db.unsafe(readFileSync('docs/finance/m2-seguranca-final-2026-12-01.sql', 'utf8'));
  await db.unsafe(readFileSync('src/lib/__tests__/fixtures/support-center.sql', 'utf8'));
  await db.unsafe(readFileSync('drizzle/migrations/0027_support_center.sql', 'utf8'));
  await db.unsafe(readFileSync('drizzle/migrations/0028_support_center_completion.sql', 'utf8'));
  // Coluna e permissões de profiles tal como lidas na base real em 17/12/2026 (tema sem leitura; telefone sem leitura).
  await db.unsafe(`ALTER TABLE profiles ADD COLUMN phone text, ADD COLUMN theme_preference text NOT NULL DEFAULT 'auto';
   GRANT SELECT(id,display_name,avatar_url), UPDATE ON profiles TO authenticated;
   ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
   CREATE POLICY profiles_select_own ON profiles FOR SELECT USING(auth.uid()=id OR has_role(auth.uid(),'admin'));
   CREATE POLICY profiles_update_own ON profiles FOR UPDATE USING(auth.uid()=id);`);
  await db`insert into staff_roles(id,name,category,permissions,created_by) values
   ('00000000-0000-4000-8000-0000000000c1','ATENDIMENTO LOCAL','gestor',ARRAY['support.manage'],${manager}),
   ('00000000-0000-4000-8000-0000000000c2','EQUIPA LOCAL','gestor',ARRAY['team.read'],${manager})`;
  await db`insert into staff_members(user_id,role_id,status,permissions,invited_by) values
   (${agent},'00000000-0000-4000-8000-0000000000c1','active',ARRAY['support.manage'],${manager}),
   (${staffNoSupport},'00000000-0000-4000-8000-0000000000c2','active',ARRAY['team.read'],${manager})`;
 }, 60000);
 afterAll(async () => { await db.end(); });

 describe('A. estado atual (migrations 0027 e 0028 tal como aplicadas)', () => {
  transactional();
  coreFlows();
  it('DEFEITO reproduzido: o titular lê quem assumiu o pedido e obtém o nome pessoal do agente', async () => {
   await as(a1); const t = await create();
   await as(agent); await db`select support_agent_reply(${t.id},'Resposta oficial local')`;
   await as(a1);
   const [r] = await db`select p.display_name from support_tickets t join public_profiles p on p.id=t.assigned_to where t.id=${t.id}`;
   expect(r?.['display_name']).toBe('AGENTE PESSOAL LOCAL');
  });
  it('DEFEITO reproduzido: o cliente altera a marca de leitura da loja', async () => {
   const c = await conversation();
   const changed = await db`update conversations set seller_read_at=now()+interval '1 day' where id=${c} returning id`;
   expect(changed).toHaveLength(1);
  });
  it('DEFEITO reproduzido: um participante troca a loja de uma conversa', async () => {
   const c = await conversation();
   const changed = await db`update conversations set store_id='00000000-0000-4000-8000-0000000000b2' where id=${c} returning id`;
   expect(changed).toHaveLength(1);
  });
  it('DEFEITO reproduzido: contas autenticadas têm permissão de escrita e esvaziamento no atendimento', async () => {
   for (const t of tables) for (const p of ['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) {
    const [r] = await db`select has_table_privilege('authenticated',${'public.' + t},${p}) ok`;
    expect(r?.['ok']).toBe(true);
   }
  });
  it('DEFEITO reproduzido: o aviso do chat mostra à loja o seu próprio nome e ao cliente o nome pessoal do lojista', async () => {
   const c = await conversation();
   await db`insert into messages(conversation_id,sender_id,text) values(${c},${a1},'Olá loja')`;
   await as(a2); await db`insert into messages(conversation_id,sender_id,text) values(${c},${a2},'Olá cliente')`;
   expect((await notifications(a2)).find((n) => n['kind'] === 'chat_message')?.['title']).toBe('Nova mensagem de LOJA LOCAL B');
   expect((await notifications(a1)).find((n) => n['kind'] === 'chat_message')?.['title']).toBe('Nova mensagem de Titular Local B');
  });
  it('DEFEITO reproduzido: a conta não consegue ler a sua própria preferência de tema', async () => {
   await as(a1);
   await fails(() => db`select theme_preference from profiles where id=${a1}`, 'permission denied');
  });
  it('DECISÃO PENDENTE: administrador sem support.manage atende hoje', async () => {
   await as(admin2);
   const [r] = await db`select support_is_agent() agent, staff_can('support.manage') permission`;
   expect(r).toMatchObject({ agent: true, permission: false });
  });
 });

 describe('B. com as correções aplicadas na base real (migrations 0029 e 0030)', () => {
  beforeAll(async () => {
   for (const f of ['0029_support_chat_phase1_fixes.sql', '0030_chat_participants_grant_and_notification_fix.sql']) {
    const sql = readFileSync('drizzle/migrations/' + f, 'utf8');
    await db.unsafe(sql);
    // As correções são repetíveis.
    await db.unsafe(sql);
   }
  });
  transactional();
  coreFlows();
  it('CORRIGIDO: o titular não lê o responsável; o agente obtém-no pela função reservada', async () => {
   await as(a1); const t = await create();
   await as(agent); await db`select support_agent_reply(${t.id},'Resposta oficial local')`;
   const got = await db`select * from support_agent_assignments(${[t.id]}::uuid[])`;
   expect(got).toEqual([expect.objectContaining({ ticket_id: t.id, assigned_to: agent })]);
   await as(a1);
   await fails(() => db`select assigned_to from support_tickets where id=${t.id}`, 'permission denied');
   await fails(() => db`select * from support_tickets where id=${t.id}`, 'permission denied');
   await fails(() => db`select * from support_agent_assignments(${[t.id]}::uuid[])`, 'forbidden');
   const [own] = await db`select id,reference,category,subject,status,user_unread,updated_at from support_tickets where id=${t.id}`;
   expect(own?.['id']).toBe(t.id);
  });
  it('CORRIGIDO: marcas de leitura e data da última mensagem não são alteráveis diretamente', async () => {
   const c = await conversation();
   await fails(() => db`update conversations set seller_read_at=now() where id=${c}`, 'permission denied');
   await fails(() => db`update conversations set customer_read_at=now() where id=${c}`, 'permission denied');
   await fails(() => db`update conversations set last_message_at=now() where id=${c}`, 'permission denied');
   await db`select chat_mark_read(${c})`;
  });
  it('CORRIGIDO: nenhuma coluna da conversa é alterável por contas; a proteção dos participantes mantém-se para acessos internos', async () => {
   for (const col of ['customer_id', 'store_id', 'customer_read_at', 'seller_read_at', 'last_message_at']) {
    const [r] = await db`select has_column_privilege('authenticated','public.conversations',${col},'UPDATE') ok`;
    expect(r?.['ok']).toBe(false);
   }
   const c = await conversation();
   await fails(() => db`update conversations set store_id='00000000-0000-4000-8000-0000000000b2' where id=${c}`, 'permission denied');
   await as(a2);
   await fails(() => db`update conversations set customer_id=${a3} where id=${c}`, 'permission denied');
   await fails(() => db`insert into conversations(customer_id,store_id) values(${a1},${storeB})
    on conflict(customer_id,store_id) do update set customer_id=excluded.customer_id,store_id=excluded.store_id`, /permission denied|row-level security/);
   await sys();
   await fails(() => db`update conversations set customer_id=${a3} where id=${c}`, 'conversation_participants_immutable');
  });
  it('CORRIGIDO: a loja envia campanha pela conversa já aberta pelo cliente, sem a recriar', async () => {
   const c = await conversation();
   await as(a2);
   const [found] = await db`select id from conversations where customer_id=${a1} and store_id=${storeB}`;
   expect(found?.['id']).toBe(c);
   await db`insert into messages(conversation_id,sender_id,text) values(${c},${a2},'Campanha local')`;
   expect((await notifications(a1)).filter((n) => n['kind'] === 'chat_message')).toHaveLength(1);
  });
  it('CORRIGIDO: loja offline recebe um único aviso por mensagem; loja online recebe só o aviso do chat', async () => {
   const c = await conversation(); await sys();
   await db`update stores set is_online=false where id=${storeB}`;
   await as(a1); await db`insert into messages(conversation_id,sender_id,text) values(${c},${a1},'Olá loja offline')`;
   expect((await notifications(a2)).map((n) => n['kind'])).toEqual(['chat_offline']);
   await sys(); await db`delete from user_notifications where user_id=${a2}`;
   await db`update stores set is_online=true where id=${storeB}`;
   await as(a1); await db`insert into messages(conversation_id,sender_id,text) values(${c},${a1},'Olá loja online')`;
   expect((await notifications(a2)).map((n) => n['kind'])).toEqual(['chat_message']);
   expect(await notifications(a1)).toHaveLength(0);
  });
  it('CORRIGIDO: loja offline responde e o cliente recebe um único aviso; quem envia nunca é avisado', async () => {
   const c = await conversation(); await sys();
   await db`update stores set is_online=false where id=${storeB}`;
   await as(a2); await db`insert into messages(conversation_id,sender_id,text) values(${c},${a2},'Resposta da loja')`;
   expect((await notifications(a1)).map((n) => n['kind'])).toEqual(['chat_message']);
   expect(await notifications(a2)).toHaveLength(0);
  });
  it('CORRIGIDO: conversa do titular com a própria loja não gera aviso para si próprio', async () => {
   await as(a2);
   const [c] = await db`insert into conversations(customer_id,store_id) values(${a2},${storeB}) returning id`;
   await db`insert into messages(conversation_id,sender_id,text) values(${c?.['id']},${a2},'Nota para mim')`;
   await sys(); await db`update stores set is_online=false where id=${storeB}`;
   await as(a2); await db`insert into messages(conversation_id,sender_id,text) values(${c?.['id']},${a2},'Outra nota')`;
   expect(await notifications(a2)).toHaveLength(0);
  });
  it('CORRIGIDO: a função interna de aviso do chat não é executável por contas', async () => {
   for (const role of ['anon', 'authenticated']) {
    const [r] = await db`select has_function_privilege(${role},'public.notify_conversation_message()','EXECUTE') ok`;
    expect(r?.['ok']).toBe(false);
   }
  });
  it('CORRIGIDO: contas autenticadas sem escrita nem esvaziamento no atendimento', async () => {
   for (const t of tables) {
    for (const p of ['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) {
     const [r] = await db`select has_table_privilege('authenticated',${'public.' + t},${p}) ok`;
     expect(r?.['ok']).toBe(false);
    }
    const [s] = await db`select has_table_privilege('service_role',${'public.' + t},'INSERT') ok`;
    expect(s?.['ok']).toBe(true);
   }
  });
  it('CORRIGIDO: o aviso do chat identifica quem enviou', async () => {
   const c = await conversation();
   await db`insert into messages(conversation_id,sender_id,text) values(${c},${a1},'Olá loja')`;
   await as(a2); await db`insert into messages(conversation_id,sender_id,text) values(${c},${a2},'Olá cliente')`;
   expect((await notifications(a2)).find((n) => n['kind'] === 'chat_message')?.['title']).toBe('Nova mensagem de Titular Local A');
   expect((await notifications(a1)).find((n) => n['kind'] === 'chat_message')?.['title']).toBe('Nova mensagem de LOJA LOCAL B');
  });
  it('CORRIGIDO: a conta lê só a sua preferência de tema; o telefone continua protegido', async () => {
   await as(a1);
   const [own] = await db`select theme_preference from profiles where id=${a1}`;
   expect(own?.['theme_preference']).toBe('auto');
   expect(await db`select theme_preference from profiles where id=${a2}`).toHaveLength(0);
   await fails(() => db`select phone from profiles where id=${a1}`, 'permission denied');
  });
 });
 describe('C. Etapa A — atendimento exclusivo', () => {
  beforeAll(async () => {
   await db.unsafe(readFileSync('drizzle/migrations/0031_exclusive_support_stage_a.sql', 'utf8'));
  });
  transactional();
  coreFlows(true);
  it('Gestor Geral sem support.manage mantém supervisão, leitura e resposta', async () => {
   await as(a1); const t = await create();
   await as(manager);
   const [r] = await db`select support_is_agent() allowed, staff_can('support.manage') permission`;
   expect(r).toMatchObject({ allowed: true, permission: false });
   expect(await db`select id from support_tickets where id=${t.id}`).toHaveLength(1);
   await db`select support_agent_reply(${t.id},'Supervisão institucional')`;
  });
  it('admin genérico sem autorização não lê nem responde nem recebe avisos', async () => {
   await as(a1); const t = await create();
   await as(admin2);
   const [r] = await db`select support_is_agent() allowed`;
   expect(r?.['allowed']).toBe(false);
   for (const table of tables) expect(await db.unsafe(`select id from ${table}`)).toHaveLength(0);
   await fails(() => db`select support_agent_reply(${t.id},'Sem autorização')`, 'forbidden');
   await fails(() => db`select support_agent_update(${t.id},'encerrada')`, 'forbidden');
   await fails(() => db`select * from support_agent_assignments(ARRAY[${t.id}]::uuid[])`, 'forbidden');
   expect(await notifications(admin2)).toHaveLength(0);
  });
  it.each(['suspended','revoked'])('%s retira autorização e novos avisos mesmo com papel admin', async (status) => {
   await sys();
   await db`insert into user_roles(user_id,role) values(${agent},'admin')`;
   await db`update staff_members set status=${status} where user_id=${agent}`;
   await as(a1); const t = await create();
   await as(agent);
   const [r] = await db`select support_is_agent() allowed`;
   expect(r?.['allowed']).toBe(false);
   expect(await db`select id from support_tickets where id=${t.id}`).toHaveLength(0);
   expect(await notifications(agent)).toHaveLength(0);
  });
  it('retirar a permissão impede acesso e novos avisos', async () => {
   await sys(); await db`update staff_members set permissions=ARRAY[]::text[] where user_id=${agent}`;
   await as(a1); await create(); await as(agent);
   const [r] = await db`select support_is_agent() allowed`;
   expect(r?.['allowed']).toBe(false);
   expect(await notifications(agent)).toHaveLength(0);
  });
  it('aviso de atendimento nunca vai ao próprio remetente', async () => {
   await as(agent); const t = await create();
   expect(await notifications(agent)).toHaveLength(0);
   const n = await notifications(manager);
   expect(n.filter((r) => r['kind']==='support_new')).toHaveLength(1);
   expect(n[0]?.['url']).toBe(`/admin/comunicacao?t=${t.id}`);
  });
 });

});
