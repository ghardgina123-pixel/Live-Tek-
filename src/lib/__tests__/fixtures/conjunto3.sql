GRANT USAGE ON SCHEMA public,auth TO authenticated,anon,service_role;
CREATE TABLE public.profiles(id uuid PRIMARY KEY,display_name text);
CREATE TABLE public.stores(id uuid PRIMARY KEY,owner_id uuid,name text,created_at timestamptz DEFAULT now());
GRANT SELECT ON public.stores TO authenticated;
CREATE TABLE public.store_private(store_id uuid PRIMARY KEY,nif text,bank_name text,bank_account text,bank_holder text,created_at timestamptz DEFAULT now(),updated_at timestamptz DEFAULT now(),legal_name text,fiscal_address text,fiscal_province text,fiscal_municipality text,fiscal_email text,fiscal_phone text,tax_regime text);
GRANT ALL ON public.store_private TO authenticated,service_role;
ALTER TABLE public.store_private ENABLE ROW LEVEL SECURITY;
CREATE POLICY store_private_owner_or_admin_select ON public.store_private FOR SELECT TO authenticated USING(public.has_role(auth.uid(),'admin') OR EXISTS(SELECT 1 FROM public.stores s WHERE s.id=store_id AND s.owner_id=auth.uid()));
CREATE TABLE public.customer_fiscal_profiles(user_id uuid,bi_normalized text,legal_name text,identity_locked_at timestamptz,identity_conflict boolean DEFAULT false);
CREATE TABLE public.user_payment_accounts(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid,method_type text,bank_name text,account_holder text,account_number text,iban text,is_default boolean DEFAULT false,updated_at timestamptz DEFAULT now());
GRANT ALL ON public.user_payment_accounts TO authenticated,service_role;
ALTER TABLE public.user_payment_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY upa_own ON public.user_payment_accounts TO authenticated USING(user_id=auth.uid()) WITH CHECK(user_id=auth.uid());
CREATE TABLE public.couriers(id uuid,user_id uuid,full_name text,created_at timestamptz DEFAULT now());
CREATE TABLE public.affiliate_accounts(id uuid,user_id uuid,created_at timestamptz DEFAULT now());
CREATE TABLE public.store_withdrawals(id uuid DEFAULT gen_random_uuid(),store_id uuid,amount_aoa numeric,status text,destination jsonb,created_at timestamptz DEFAULT now(),updated_at timestamptz DEFAULT now());
CREATE TABLE public.payout_requests(id uuid DEFAULT gen_random_uuid(),user_id uuid,kind text,amount_aoa numeric,status text,destination jsonb,created_at timestamptz DEFAULT now(),updated_at timestamptz DEFAULT now());
CREATE TABLE public.ledger_entries(id uuid DEFAULT gen_random_uuid(),net_aoa numeric);
CREATE OR REPLACE FUNCTION public.withdrawal_bank_identifier_valid(_identifier text)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path=public AS $$
DECLARE s text := upper(regexp_replace(coalesce(_identifier,''),'[[:space:]]','','g'));
 rotated text; ch text; digits text; remainder integer := 0; i integer; j integer;
BEGIN
 IF s ~ '^[0-9]{8,34}$' THEN RETURN true; END IF;
 IF s !~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$' THEN RETURN false; END IF;
 IF left(s,2)='AO' AND s !~ '^AO[0-9]{23}$' THEN RETURN false; END IF;
 rotated := substr(s,5)||left(s,4);
 FOR i IN 1..length(rotated) LOOP
  ch := substr(rotated,i,1);
  digits := CASE WHEN ch ~ '[A-Z]' THEN (ascii(ch)-55)::text ELSE ch END;
  FOR j IN 1..length(digits) LOOP remainder := (remainder*10+substr(digits,j,1)::int)%97; END LOOP;
 END LOOP;
 RETURN remainder=1;
END $$;
REVOKE ALL ON FUNCTION public.withdrawal_bank_identifier_valid(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.withdrawal_bank_identifier_valid(text) TO authenticated, service_role;


CREATE TRIGGER audit_immutable BEFORE UPDATE OR DELETE ON public.financial_audit_log FOR EACH ROW EXECUTE FUNCTION public.block_mutation();
GRANT INSERT ON public.financial_audit_log TO service_role;
ALTER TABLE public.store_withdrawals ADD bank_reference text, ADD rejection_reason text;
ALTER TABLE public.payout_requests ADD note text;
GRANT SELECT ON public.store_withdrawals,public.payout_requests TO authenticated;
ALTER TABLE public.store_withdrawals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payout_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY local_admin_store_read ON public.store_withdrawals FOR SELECT TO authenticated USING(public.has_role(auth.uid(),'admin') OR EXISTS(SELECT 1 FROM public.stores s WHERE s.id=store_id AND s.owner_id=auth.uid()));
CREATE POLICY local_admin_payout_read ON public.payout_requests FOR SELECT TO authenticated USING(public.has_role(auth.uid(),'admin') OR user_id=auth.uid());
