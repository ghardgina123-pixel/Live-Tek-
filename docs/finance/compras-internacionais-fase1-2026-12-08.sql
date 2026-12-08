-- LIVE TEKÁ — COMPRAS INTERNACIONAIS — FASE 1 (REVISÃO 2, NÃO APLICADA)
-- Apenas adições. Não altera saldos, Ledger, comissões, levantamentos, pagamentos
-- nem os 12 triggers existentes em public.orders.

-- 1. Modalidade de entrega
CREATE TYPE public.fulfillment_mode AS ENUM ('home_delivery', 'store_pickup');

-- 2. Snapshot internacional na encomenda (colunas opcionais ou com DEFAULT)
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
  ADD CONSTRAINT orders_intl_country_format CHECK (
    (buyer_country IS NULL OR buyer_country ~ '^[A-Z]{2}$') AND
    (store_country IS NULL OR store_country ~ '^[A-Z]{2}$') AND
    (recipient_country IS NULL OR recipient_country ~ '^[A-Z]{2}$')),
  ADD CONSTRAINT orders_intl_currency_format CHECK (
    (store_currency IS NULL OR store_currency ~ '^[A-Z]{3}$') AND
    (display_currency IS NULL OR display_currency ~ '^[A-Z]{3}$') AND
    (settlement_currency IS NULL OR settlement_currency ~ '^[A-Z]{3}$')),
  ADD CONSTRAINT orders_fx_complete CHECK (
    (fx_rate IS NULL AND fx_rate_source IS NULL AND fx_rate_at IS NULL) OR
    (fx_rate > 0 AND fx_rate_source IS NOT NULL AND fx_rate_at IS NOT NULL)),
  ADD CONSTRAINT orders_recipient_required_for_gift CHECK (
    NOT is_gift OR (recipient_snapshot ? 'name' AND recipient_snapshot ? 'phone'));

-- 3. Proteção: o browser não define nem altera o snapshot; só funções do servidor
--    (SECURITY DEFINER, executadas como postgres) ou service_role.
CREATE OR REPLACE FUNCTION public.orders_guard_intl_snapshot()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user IN ('postgres', 'service_role', 'supabase_admin') THEN
    IF TG_OP = 'UPDATE'
       AND current_setting('liveteka.order_snapshot_correction', true) IS DISTINCT FROM 'on'
       AND (NEW.buyer_country, NEW.store_country, NEW.recipient_country, NEW.store_currency,
            NEW.display_currency, NEW.settlement_currency, NEW.fx_rate, NEW.fx_rate_source,
            NEW.fx_rate_at, NEW.is_gift, NEW.recipient_snapshot, NEW.fulfillment_mode,
            NEW.delivery_instructions)
           IS DISTINCT FROM
           (OLD.buyer_country, OLD.store_country, OLD.recipient_country, OLD.store_currency,
            OLD.display_currency, OLD.settlement_currency, OLD.fx_rate, OLD.fx_rate_source,
            OLD.fx_rate_at, OLD.is_gift, OLD.recipient_snapshot, OLD.fulfillment_mode,
            OLD.delivery_instructions) THEN
      RAISE EXCEPTION 'order_international_snapshot_immutable';
    END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.buyer_country IS NOT NULL OR NEW.store_country IS NOT NULL OR NEW.recipient_country IS NOT NULL
       OR NEW.store_currency IS NOT NULL OR NEW.display_currency IS NOT NULL OR NEW.settlement_currency IS NOT NULL
       OR NEW.fx_rate IS NOT NULL OR NEW.recipient_snapshot IS NOT NULL OR NEW.is_gift
       OR NEW.fulfillment_mode <> 'home_delivery' OR NEW.delivery_instructions IS NOT NULL THEN
      RAISE EXCEPTION 'order_international_snapshot_server_only';
    END IF;
  ELSIF (NEW.buyer_country, NEW.store_country, NEW.recipient_country, NEW.store_currency,
         NEW.display_currency, NEW.settlement_currency, NEW.fx_rate, NEW.fx_rate_source,
         NEW.fx_rate_at, NEW.is_gift, NEW.recipient_snapshot, NEW.fulfillment_mode,
         NEW.delivery_instructions)
        IS DISTINCT FROM
        (OLD.buyer_country, OLD.store_country, OLD.recipient_country, OLD.store_currency,
         OLD.display_currency, OLD.settlement_currency, OLD.fx_rate, OLD.fx_rate_source,
         OLD.fx_rate_at, OLD.is_gift, OLD.recipient_snapshot, OLD.fulfillment_mode,
         OLD.delivery_instructions) THEN
    RAISE EXCEPTION 'order_international_snapshot_immutable';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER orders_guard_intl_snapshot BEFORE INSERT OR UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.orders_guard_intl_snapshot();

-- 4. Correção administrativa auditada (só destinatário/instruções; nunca câmbio ou moedas)
CREATE OR REPLACE FUNCTION public.admin_correct_order_recipient(
  _order_id uuid, _recipient_snapshot jsonb, _delivery_instructions text, _reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _old public.orders;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'forbidden');
  END IF;
  IF _reason IS NULL OR length(btrim(_reason)) NOT BETWEEN 10 AND 500 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid_reason');
  END IF;
  SELECT * INTO _old FROM public.orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'reason', 'not_found'); END IF;
  IF _old.status IN ('delivered', 'cancelled') THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'order_closed');
  END IF;
  IF _old.is_gift AND NOT (_recipient_snapshot ? 'name' AND _recipient_snapshot ? 'phone') THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'recipient_incomplete');
  END IF;
  PERFORM set_config('liveteka.order_snapshot_correction', 'on', true);
  UPDATE public.orders
     SET recipient_snapshot = _recipient_snapshot, delivery_instructions = _delivery_instructions
   WHERE id = _order_id;
  PERFORM set_config('liveteka.order_snapshot_correction', 'off', true);
  INSERT INTO public.financial_audit_log
    (actor_id, action, resource, resource_id, previous_state, new_state, result, metadata)
  VALUES (auth.uid(), 'order.recipient.corrected', 'orders', _order_id::text,
    jsonb_build_object('recipient_country', _old.recipient_country,
                       'had_recipient', _old.recipient_snapshot IS NOT NULL),
    jsonb_build_object('recipient_fields', (SELECT array_agg(k) FROM jsonb_object_keys(_recipient_snapshot) k)),
    'success', jsonb_build_object('reason', btrim(_reason)));
  RETURN jsonb_build_object('ok', true);
END $$;
REVOKE EXECUTE ON FUNCTION public.admin_correct_order_recipient(uuid, jsonb, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_correct_order_recipient(uuid, jsonb, text, text) TO authenticated;

-- 5. Zonas servidas por cada loja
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
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ssa_some_mode CHECK (allows_home_delivery OR allows_pickup),
  CONSTRAINT ssa_municipality_needs_province CHECK (municipality_id IS NULL OR province_id IS NOT NULL),
  UNIQUE NULLS NOT DISTINCT (store_id, country_id, province_id, municipality_id)
);
CREATE INDEX store_service_areas_store_idx ON public.store_service_areas (store_id) WHERE active;

-- Coerência geográfica: província pertence ao país, município à província
CREATE OR REPLACE FUNCTION public.ssa_validate_geography()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.province_id IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM public.provinces p WHERE p.id = NEW.province_id AND p.country_id = NEW.country_id) THEN
    RAISE EXCEPTION 'service_area_province_country_mismatch';
  END IF;
  IF NEW.municipality_id IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM public.municipalities m WHERE m.id = NEW.municipality_id AND m.province_id = NEW.province_id) THEN
    RAISE EXCEPTION 'service_area_municipality_province_mismatch';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER ssa_validate_geography BEFORE INSERT OR UPDATE ON public.store_service_areas
  FOR EACH ROW EXECUTE FUNCTION public.ssa_validate_geography();

GRANT SELECT ON public.store_service_areas TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.store_service_areas TO authenticated;
GRANT ALL ON public.store_service_areas TO service_role;
ALTER TABLE public.store_service_areas ENABLE ROW LEVEL SECURITY;

CREATE POLICY ssa_public_read ON public.store_service_areas FOR SELECT TO anon, authenticated
  USING (active);
CREATE POLICY ssa_owner_read_all ON public.store_service_areas FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.stores s WHERE s.id = store_id AND s.owner_id = auth.uid()));
CREATE POLICY ssa_owner_insert ON public.store_service_areas FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.stores s WHERE s.id = store_id AND s.owner_id = auth.uid()));
CREATE POLICY ssa_owner_update ON public.store_service_areas FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.stores s WHERE s.id = store_id AND s.owner_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.stores s WHERE s.id = store_id AND s.owner_id = auth.uid()));
CREATE POLICY ssa_owner_delete ON public.store_service_areas FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.stores s WHERE s.id = store_id AND s.owner_id = auth.uid()));
CREATE POLICY ssa_admin_all ON public.store_service_areas FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 6. Verificação no servidor (ligada a create_order_with_items só na fase 1b)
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

-- ============================================================================
-- REVERSÃO (executar só se aprovada; não apaga encomendas nem dados financeiros)
-- DROP FUNCTION public.store_serves_area(uuid,uuid,uuid,uuid,public.fulfillment_mode);
-- DROP TABLE public.store_service_areas;            -- perde apenas zonas configuradas
-- DROP FUNCTION public.ssa_validate_geography();
-- DROP FUNCTION public.admin_correct_order_recipient(uuid, jsonb, text, text);
-- DROP TRIGGER orders_guard_intl_snapshot ON public.orders;
-- DROP FUNCTION public.orders_guard_intl_snapshot();
-- Colunas novas de orders: NÃO apagar; marcar
--   COMMENT ON COLUMN public.orders.<coluna> IS 'DEPRECATED: fase 1 revertida';
-- O tipo fulfillment_mode fica enquanto a coluna existir.
-- ============================================================================
