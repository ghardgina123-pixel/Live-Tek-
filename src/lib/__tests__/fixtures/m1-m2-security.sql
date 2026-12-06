-- Fixture exclusivamente local e descartável para validar as propostas M1/M2.
-- Não usa credenciais nem dados da base Live Teká.
CREATE SCHEMA auth;
CREATE SCHEMA extensions;
CREATE EXTENSION pgcrypto SCHEMA extensions;
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN;

CREATE TYPE public.app_role AS ENUM ('customer','seller','admin');
CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,email_confirmed_at timestamptz);
INSERT INTO auth.users VALUES
 ('ec01cf61-f7cb-438e-a864-2e7020198658','antoniogarciagarcia375@gmail.com',now()),
 ('00000000-0000-4000-8000-000000000002','second.admin@local.test',now()),
 ('00000000-0000-4000-8000-000000000003','limit.reviewer@local.test',now()),
 ('00000000-0000-4000-8000-000000000004','single.use@local.test',now()),
 ('00000000-0000-4000-8000-000000000005','invited.person@local.test',now()),
 ('00000000-0000-4000-8000-000000000006','outsider@local.test',now()),
 ('00000000-0000-4000-8000-000000000007','expired.invite@local.test',now());

CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
 SELECT NULLIF(current_setting('test.uid',true),'')::uuid
$$;
GRANT EXECUTE ON FUNCTION auth.uid() TO PUBLIC;

CREATE TABLE public.user_roles(user_id uuid NOT NULL,role public.app_role NOT NULL,created_at timestamptz DEFAULT now(),PRIMARY KEY(user_id,role));
INSERT INTO public.user_roles(user_id,role) VALUES
 ('ec01cf61-f7cb-438e-a864-2e7020198658','admin'),
 ('00000000-0000-4000-8000-000000000002','admin');
CREATE FUNCTION public.has_role(_user_id uuid,_role public.app_role) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role=_role)
$$;
GRANT EXECUTE ON FUNCTION public.has_role(uuid,public.app_role) TO PUBLIC;

CREATE TABLE public.financial_audit_log(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),actor_id uuid,action text NOT NULL,
 resource text NOT NULL,resource_id text,previous_state text,new_state text,
 result text NOT NULL,operation_id text,metadata jsonb NOT NULL DEFAULT '{}',created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.financial_audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY fin_audit_select_admin ON public.financial_audit_log FOR SELECT TO authenticated
 USING(public.has_role(auth.uid(),'admin'));
GRANT SELECT ON public.financial_audit_log TO authenticated;
CREATE FUNCTION public.fin_audit(_action text,_resource text,_rid text,_prev text,_new text,_result text,_op text,_meta jsonb DEFAULT '{}')
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$
 INSERT INTO public.financial_audit_log(actor_id,action,resource,resource_id,previous_state,new_state,result,operation_id,metadata)
 VALUES(auth.uid(),_action,_resource,_rid,_prev,_new,_result,_op,COALESCE(_meta,'{}'))
$$;
CREATE FUNCTION public.block_mutation() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN RAISE EXCEPTION 'immutable_record:%',TG_TABLE_NAME; END
$$;

CREATE TABLE public.financial_settings(min_withdrawal_aoa numeric);
CREATE TABLE public.withdrawal_limits(
 currency text PRIMARY KEY,max_daily_amount numeric NOT NULL CHECK(max_daily_amount>0),
 timezone text NOT NULL DEFAULT 'Africa/Luanda',updated_at timestamptz NOT NULL DEFAULT now(),
 min_amount numeric DEFAULT 10000
);
INSERT INTO public.withdrawal_limits(currency,max_daily_amount,min_amount) VALUES('AOA',200000,10000);
ALTER TABLE public.withdrawal_limits ENABLE ROW LEVEL SECURITY;
CREATE POLICY withdrawal_limits_read ON public.withdrawal_limits FOR SELECT TO authenticated
 USING(public.has_role(auth.uid(),'admin'));
GRANT SELECT ON public.withdrawal_limits TO authenticated;
GRANT ALL ON public.withdrawal_limits TO service_role;
CREATE FUNCTION public.min_withdrawal_aoa() RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT min_amount FROM public.withdrawal_limits WHERE currency='AOA'
$$;
CREATE FUNCTION public.max_daily_withdrawal_aoa() RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT max_daily_amount FROM public.withdrawal_limits WHERE currency='AOA'
$$;
CREATE FUNCTION public.withdrawal_day_start(_currency text DEFAULT 'AOA') RETURNS timestamptz
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT date_trunc('day',now() AT TIME ZONE 'Africa/Luanda') AT TIME ZONE 'Africa/Luanda'
$$;

-- Estruturas mínimas para comprovar que a contenção de planos não grava pedido nem email/notificação.
CREATE TABLE public.store_subscriptions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),store_id uuid,reference text,status text);
CREATE TABLE public.admin_notifications(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),kind text,payload jsonb);
CREATE FUNCTION public.create_subscription_intent(_store_id uuid,_plan_code text,_payment_method text DEFAULT 'multicaixa_express')
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE id uuid;
BEGIN
 INSERT INTO public.store_subscriptions(store_id,reference,status)
 VALUES(_store_id,'LOCAL-UNSAFE-REFERENCE','pending') RETURNING store_subscriptions.id INTO id;
 INSERT INTO public.admin_notifications(kind,payload) VALUES('subscription.requested',jsonb_build_object('id',id));
 RETURN jsonb_build_object('subscription_id',id,'reference','LOCAL-UNSAFE-REFERENCE');
END
$$;

-- Captura local do transporte, nunca fornecedor de email ou prova de entrega.
CREATE TABLE public.local_email_queue(id bigserial PRIMARY KEY,queue_name text,payload jsonb);
REVOKE ALL ON public.local_email_queue FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.enqueue_email(queue_name text,payload jsonb) RETURNS bigint
LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$
 INSERT INTO public.local_email_queue(queue_name,payload) VALUES($1,$2) RETURNING id
$$;
REVOKE ALL ON FUNCTION public.enqueue_email(text,jsonb) FROM PUBLIC,anon,authenticated,service_role;

-- Dependências locais de supressão; nenhuma mensagem real é enviada nesta fixture.
CREATE TABLE public.suppressed_emails(id uuid DEFAULT gen_random_uuid(),email text PRIMARY KEY);
CREATE TABLE public.email_unsubscribe_tokens(email text PRIMARY KEY,token text NOT NULL,used_at timestamptz);
REVOKE ALL ON public.suppressed_emails,public.email_unsubscribe_tokens FROM PUBLIC,anon,authenticated,service_role;
