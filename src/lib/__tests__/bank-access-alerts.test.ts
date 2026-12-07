import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
const sql = readFileSync('docs/finance/alertas-acesso-bancario.sql', 'utf8');
describe('Proposta de alertas bancários — verificações estáticas, não testes funcionais SQL', () => {
 it('mantém autorização e justificativa da revelação', () => {
  expect(sql).toContain("public.staff_can('finance.view')");
  expect(sql).not.toContain('CREATE OR REPLACE FUNCTION public.finance_reveal_bank');
  expect(sql).toContain('public.staff_inviter_valid(NEW.actor_id)');
 });
 it('serializa antes de auditar a revelação', () => {
  const prepare = sql.slice(sql.indexOf('CREATE FUNCTION public.finance_bank_access_prepare'),sql.indexOf('CREATE FUNCTION public.finance_bank_access_alert'));
  expect(prepare.indexOf('pg_advisory_xact_lock')).toBeLessThan(prepare.indexOf('NEW.created_at:=clock_timestamp()'));
 });
 it('aplica apenas a consultas integrais concluídas', () => {
  expect(sql).toContain("WHEN (NEW.action='bank.details.viewed')");
  expect(sql).toContain('NEW.actor_id IS DISTINCT FROM auth.uid()');
 });
 it('reutiliza histórico e notificações sem estruturas financeiras paralelas', () => {
  expect(sql).not.toMatch(/CREATE TABLE|UPDATE public\.(ledger_entries|withdrawal_limits|store_withdrawals|payout_requests)/i);
  expect(sql).toContain("public.fin_audit('bank.access.unusual'");
  expect(sql).toContain('INSERT INTO public.user_notifications');
 });
 it('notifica apenas a identidade protegida e não copia dados bancários', () => {
  const notification = sql.slice(sql.indexOf('INSERT INTO public.user_notifications'), sql.indexOf('RETURN NEW;', sql.indexOf('INSERT INTO public.user_notifications')));
  expect(notification).toContain('VALUES(NEW.actor_id');
  expect(notification).not.toMatch(/identifier|iban|_reason|\bbi\b/i);
 });
 it('torna o trigger privado', () => {
  expect(sql).toMatch(/REVOKE ALL ON FUNCTION public\.finance_bank_access_alert\(\)\s+FROM PUBLIC,anon,authenticated,service_role/);
 });
});
