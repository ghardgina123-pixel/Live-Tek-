-- LIVE TEKÁ — COMPRAS INTERNACIONAIS — FASE 1 (PROPOSTA, NÃO APLICADA)
-- Apenas adições. Não altera saldos, Ledger, comissões, levantamentos nem regras de pagamento.

-- 1. Modalidade de entrega
CREATE TYPE public.fulfillment_mode AS ENUM ('home_delivery', 'store_pickup');

-- 2. Snapshot internacional e destinatário na encomenda (colunas opcionais)
ALTER TABLE public.orders
  ADD COLUMN fulfillment_mode public.fulfillment_mode NOT NULL DEFAULT 'home_delivery',
  ADD COLUMN buyer_country text,
  ADD COLUMN store_country text,
  ADD COLUMN recipient_country text,
  ADD COLUMN store_currency text,
  ADD COLUMN display_currency text,
  ADD COLUMN settlement_currency text,
  ADD COLUMN fx_rate numeric(20,8),
  ADD COLUMN fx_rate_source text,
  ADD COLUMN fx_rate_at timestamptz,
  ADD COLUMN is_gift boolean NOT NULL DEFAULT false,
  ADD COLUMN recipient_snapshot jsonb,
  ADD COLUMN delivery_instructions text;

ALTER TABLE public.orders
  ADD CONSTRAINT orders_recipient_required_for_gift
  CHECK (NOT is_gift OR (recipient_snapshot ? 'name' AND recipient_snapshot ? 'phone'));

-- Snapshot imutável depois de criado (só o servidor define na criação)
CREATE OR REPLACE FUNCTION public.orders_freeze_intl_snapshot()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF (NEW.buyer_country, NEW.store_country, NEW.recipient_country, NEW.store_currency,
      NEW.display_currency, NEW.settlement_currency, NEW.fx_rate, NEW.fx_rate_source,
      NEW.fx_rate_at, NEW.is_gift, NEW.recipient_snapshot, NEW.fulfillment_mode)
     IS DISTINCT FROM
     (OLD.buyer_country, OLD.store_country, OLD.recipient_country, OLD.store_currency,
      OLD.display_currency, OLD.settlement_currency, OLD.fx_rate, OLD.fx_rate_source,
      OLD.fx_rate_at, OLD.is_gift, OLD.recipient_snapshot, OLD.fulfillment_mode) THEN
    RAISE EXCEPTION 'order_international_snapshot_immutable';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER orders_freeze_intl_snapshot BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.orders_freeze_intl_snapshot();

-- 3. Zonas servidas por cada loja
CREATE TABLE public.store_service_areas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  country_id uuid NOT NULL REFERENCES public.countries(id),
  province_id uuid REFERENCES public.provinces(id),
  municipality_id uuid REFERENCES public.municipalities(id),
  allows_home_delivery boolean NOT NULL DEFAULT true,
  allows_pickup boolean NOT NULL DEFAULT true,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE NULLS NOT DISTINCT (store_id, country_id, province_id, municipality_id)
);
GRANT SELECT ON public.store_service_areas TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.store_service_areas TO authenticated;
GRANT ALL ON public.store_service_areas TO service_role;
ALTER TABLE public.store_service_areas ENABLE ROW LEVEL SECURITY;
CREATE POLICY ssa_public_read ON public.store_service_areas FOR SELECT
  USING (active);
CREATE POLICY ssa_owner_write ON public.store_service_areas FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.stores s WHERE s.id = store_id AND s.owner_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.stores s WHERE s.id = store_id AND s.owner_id = auth.uid()));

-- Verificação no servidor (usada por create_order_with_items na fase 1b)
CREATE OR REPLACE FUNCTION public.store_serves_area(
  _store_id uuid, _country_id uuid, _province_id uuid, _municipality_id uuid, _mode public.fulfillment_mode)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.store_service_areas a
    WHERE a.store_id = _store_id AND a.active AND a.country_id = _country_id
      AND (a.province_id IS NULL OR a.province_id = _province_id)
      AND (a.municipality_id IS NULL OR a.municipality_id = _municipality_id)
      AND CASE _mode WHEN 'home_delivery' THEN a.allows_home_delivery ELSE a.allows_pickup END)
$$;
REVOKE EXECUTE ON FUNCTION public.store_serves_area(uuid,uuid,uuid,uuid,public.fulfillment_mode) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.store_serves_area(uuid,uuid,uuid,uuid,public.fulfillment_mode) TO authenticated, service_role;

-- NÃO INCLUÍDO NA FASE 1 (fases seguintes, SQL separado):
-- 1b alteração de create_order_with_items para preencher o snapshot e validar zona;
-- 2  novos estados (aceite, em trânsito, recusa, devolução, reembolso) + histórico;
-- 3  avisos ao destinatário (email/SMS) e acompanhamento sem conta.
