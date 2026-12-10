-- LIVE TEKÁ — COMPRAS INTERNACIONAIS — FASE 1 (REVISÃO 3, NÃO APLICADA)
-- Proposta para revisão humana. Não executar sem autorização expressa.
-- Apenas adições: preserva encomendas, saldos, Ledger, comissões, levantamentos,
-- pagamentos, RLS e os 12 triggers existentes em public.orders.
-- Compatibilidade verificada por leitura em 2026-12-09: PostgreSQL 17.6;
-- orders=0; store_service_areas e os objetos novos abaixo ainda não existem.
-- Aplicar como UMA migração transacional, sem dividir este ficheiro.

-- 1. Modalidade de entrega: criação idempotente.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'fulfillment_mode'
  ) THEN
    CREATE TYPE public.fulfillment_mode AS ENUM ('home_delivery', 'store_pickup');
  END IF;
END $$;

-- 2. Snapshot internacional na encomenda. Nenhuma coluna antiga é alterada.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS fulfillment_mode public.fulfillment_mode NOT NULL DEFAULT 'home_delivery',
  ADD COLUMN IF NOT EXISTS buyer_country text,
  ADD COLUMN IF NOT EXISTS store_country text,
  ADD COLUMN IF NOT EXISTS recipient_country text,
  ADD COLUMN IF NOT EXISTS store_currency text,
  ADD COLUMN IF NOT EXISTS display_currency text,
  ADD COLUMN IF NOT EXISTS settlement_currency text,
  ADD COLUMN IF NOT EXISTS fx_rate numeric(20,8),
  ADD COLUMN IF NOT EXISTS fx_rate_source text,
  ADD COLUMN IF NOT EXISTS fx_rate_at timestamptz,
  ADD COLUMN IF NOT EXISTS is_gift boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS recipient_snapshot jsonb,
  ADD COLUMN IF NOT EXISTS delivery_instructions text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.orders'::regclass AND conname = 'orders_intl_country_format'
  ) THEN
    ALTER TABLE public.orders ADD CONSTRAINT orders_intl_country_format CHECK (
      (buyer_country IS NULL OR buyer_country ~ '^[A-Z]{2}$') AND
      (store_country IS NULL OR store_country ~ '^[A-Z]{2}$') AND
      (recipient_country IS NULL OR recipient_country ~ '^[A-Z]{2}$')
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.orders'::regclass AND conname = 'orders_intl_currency_format'
  ) THEN
    ALTER TABLE public.orders ADD CONSTRAINT orders_intl_currency_format CHECK (
      (store_currency IS NULL OR store_currency ~ '^[A-Z]{3}$') AND
      (display_currency IS NULL OR display_currency ~ '^[A-Z]{3}$') AND
      (settlement_currency IS NULL OR settlement_currency ~ '^[A-Z]{3}$')
    );
  END IF;

  -- Os três valores são todos nulos ou todos válidos. IS TRUE impede que NULL
  -- transforme uma combinação incompleta num resultado desconhecido aceite.
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.orders'::regclass AND conname = 'orders_fx_complete'
  ) THEN
    ALTER TABLE public.orders ADD CONSTRAINT orders_fx_complete CHECK (
      (fx_rate IS NULL AND fx_rate_source IS NULL AND fx_rate_at IS NULL)
      OR (
        fx_rate IS NOT NULL
        AND fx_rate > 0
        AND fx_rate < 'Infinity'::numeric
        AND fx_rate_source IS NOT NULL
        AND length(btrim(fx_rate_source)) BETWEEN 2 AND 100
        AND fx_rate_at IS NOT NULL
      ) IS TRUE
    );
  END IF;

  -- Se for oferta, nome e telefone são obrigatórios. Se um snapshot for dado
  -- numa compra não-oferta, também tem de ser válido. NULL, vazio, tipos JSON
  -- errados, nomes sem caracteres alfanuméricos e telefones inválidos falham.
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.orders'::regclass AND conname = 'orders_recipient_valid'
  ) THEN
    ALTER TABLE public.orders ADD CONSTRAINT orders_recipient_valid CHECK (
      CASE
        WHEN NOT is_gift AND recipient_snapshot IS NULL THEN true
        ELSE (
          jsonb_typeof(recipient_snapshot) = 'object'
          AND jsonb_typeof(recipient_snapshot->'name') = 'string'
          AND jsonb_typeof(recipient_snapshot->'phone') = 'string'
          AND length(btrim(recipient_snapshot->>'name')) BETWEEN 2 AND 120
          AND btrim(recipient_snapshot->>'name') ~ '[[:alnum:]]'
          AND btrim(recipient_snapshot->>'name') !~ '[[:cntrl:]]'
          AND length(btrim(recipient_snapshot->>'phone')) BETWEEN 7 AND 32
          AND regexp_replace(
            btrim(recipient_snapshot->>'phone'), '[[:space:].()/-]', '', 'g'
          ) ~ '^\+?[0-9]{7,15}$'
        ) IS TRUE
      END
    );
  END IF;
END $$;

-- 3. Imutabilidade sem bypass genérico de postgres/service_role.
-- Inserções atuais com todos os novos campos nos seus DEFAULT/NULL continuam
-- a funcionar. Uma futura criação internacional terá de validar os dados e
-- definir explicitamente liveteka.order_snapshot_insert='orders_v1'.
-- Nenhuma função existente é modificada nesta fase para obter esse privilégio.
CREATE OR REPLACE FUNCTION public.orders_guard_intl_snapshot()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.fulfillment_mode <> 'home_delivery'
       OR NEW.buyer_country IS NOT NULL OR NEW.store_country IS NOT NULL
       OR NEW.recipient_country IS NOT NULL OR NEW.store_currency IS NOT NULL
       OR NEW.display_currency IS NOT NULL OR NEW.settlement_currency IS NOT NULL
       OR NEW.fx_rate IS NOT NULL OR NEW.fx_rate_source IS NOT NULL
       OR NEW.fx_rate_at IS NOT NULL OR NEW.is_gift
       OR NEW.recipient_snapshot IS NOT NULL OR NEW.delivery_instructions IS NOT NULL THEN
      IF current_setting('liveteka.order_snapshot_insert', true) IS DISTINCT FROM 'orders_v1'
         OR current_user <> 'postgres'
         OR auth.uid() IS NULL THEN
        RAISE EXCEPTION 'order_international_snapshot_controlled_writer_required';
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  -- Estes campos nunca mudam depois da inserção, nem mesmo por postgres,
  -- service_role ou uma função SECURITY DEFINER.
  IF ROW(
       NEW.fulfillment_mode, NEW.buyer_country, NEW.store_country,
       NEW.recipient_country, NEW.store_currency, NEW.display_currency,
       NEW.settlement_currency, NEW.fx_rate, NEW.fx_rate_source,
       NEW.fx_rate_at, NEW.is_gift
     ) IS DISTINCT FROM ROW(
       OLD.fulfillment_mode, OLD.buyer_country, OLD.store_country,
       OLD.recipient_country, OLD.store_currency, OLD.display_currency,
       OLD.settlement_currency, OLD.fx_rate, OLD.fx_rate_source,
       OLD.fx_rate_at, OLD.is_gift
     ) THEN
    RAISE EXCEPTION 'order_international_snapshot_immutable';
  END IF;

  -- Só a correção administrativa autenticada pode alterar estes dois campos.
  IF ROW(NEW.recipient_snapshot, NEW.delivery_instructions)
     IS DISTINCT FROM ROW(OLD.recipient_snapshot, OLD.delivery_instructions) THEN
    IF current_setting('liveteka.order_snapshot_correction', true) IS DISTINCT FROM 'on'
       OR current_user <> 'postgres'
       OR NOT public.has_role(auth.uid(), 'admin') THEN
      RAISE EXCEPTION 'order_recipient_controlled_admin_correction_required';
    END IF;
  END IF;

  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION public.orders_guard_intl_snapshot()
  FROM PUBLIC, anon, authenticated, service_role;
CREATE OR REPLACE TRIGGER orders_guard_intl_snapshot
  BEFORE INSERT OR UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.orders_guard_intl_snapshot();

-- 4. Evidência administrativa minimizada: máscaras e comprimentos, nunca o
-- nome, telefone ou instruções completos. Não usa hashes enumeráveis de dados.
CREATE OR REPLACE FUNCTION public.order_recipient_audit_evidence(_snapshot jsonb)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT CASE
    WHEN _snapshot IS NULL THEN jsonb_build_object('present', false)
    WHEN jsonb_typeof(_snapshot) IS DISTINCT FROM 'object' THEN
      jsonb_build_object('present', true, 'valid_object', false)
    ELSE jsonb_build_object(
      'present', true,
      'valid_object', true,
      'name', jsonb_build_object(
        'present', jsonb_typeof(_snapshot->'name') = 'string'
                   AND btrim(_snapshot->>'name') <> '',
        'length', COALESCE(length(_snapshot->>'name'), 0),
        'masked', CASE
          WHEN length(btrim(_snapshot->>'name')) > 0
          THEN left(btrim(_snapshot->>'name'), 1) || '…'
        END
      ),
      'phone', jsonb_build_object(
        'present', jsonb_typeof(_snapshot->'phone') = 'string'
                   AND btrim(_snapshot->>'phone') <> '',
        'length', length(regexp_replace(
          COALESCE(_snapshot->>'phone', ''), '[[:space:].()/-]', '', 'g'
        )),
        'masked', CASE
          WHEN length(regexp_replace(
            COALESCE(_snapshot->>'phone', ''), '[[:space:].()/-]', '', 'g'
          )) >= 7 THEN left(regexp_replace(
            COALESCE(_snapshot->>'phone', ''), '[[:space:].()/-]', '', 'g'
          ), 2) || '…' || right(regexp_replace(
            COALESCE(_snapshot->>'phone', ''), '[[:space:].()/-]', '', 'g'
          ), 2)
        END
      )
    )
  END
$$;

REVOKE ALL ON FUNCTION public.order_recipient_audit_evidence(jsonb)
  FROM PUBLIC, anon, authenticated, service_role;

-- 5. Correção administrativa auditada. Não altera câmbio, moedas, totais,
-- estado, pagamento, comissões, entrega ou qualquer campo financeiro.
CREATE OR REPLACE FUNCTION public.admin_correct_order_recipient(
  _order_id uuid,
  _recipient_snapshot jsonb,
  _delivery_instructions text,
  _reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _old public.orders%ROWTYPE;
  _operation_id text := gen_random_uuid()::text;
  _previous_evidence jsonb;
  _new_evidence jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'forbidden');
  END IF;
  IF _reason IS NULL OR length(btrim(_reason)) NOT BETWEEN 10 AND 500 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid_reason');
  END IF;
  IF _delivery_instructions IS NOT NULL AND length(_delivery_instructions) > 2000 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid_delivery_instructions');
  END IF;

  SELECT * INTO _old FROM public.orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'not_found');
  END IF;
  IF _old.status IN ('delivered', 'cancelled') THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'order_closed');
  END IF;

  -- A mesma regra da constraint é verificada antes de abrir a autorização.
  -- IS NOT TRUE faz NULL, vazio e tipos inválidos serem rejeitados.
  IF (_old.is_gift OR _recipient_snapshot IS NOT NULL)
     AND (
       jsonb_typeof(_recipient_snapshot) = 'object'
       AND jsonb_typeof(_recipient_snapshot->'name') = 'string'
       AND jsonb_typeof(_recipient_snapshot->'phone') = 'string'
       AND length(btrim(_recipient_snapshot->>'name')) BETWEEN 2 AND 120
       AND btrim(_recipient_snapshot->>'name') ~ '[[:alnum:]]'
       AND btrim(_recipient_snapshot->>'name') !~ '[[:cntrl:]]'
       AND length(btrim(_recipient_snapshot->>'phone')) BETWEEN 7 AND 32
       AND regexp_replace(
         btrim(_recipient_snapshot->>'phone'), '[[:space:].()/-]', '', 'g'
       ) ~ '^\+?[0-9]{7,15}$'
     ) IS NOT TRUE THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'recipient_invalid');
  END IF;

  _previous_evidence := jsonb_build_object(
    'recipient', public.order_recipient_audit_evidence(_old.recipient_snapshot),
    'delivery_instructions', jsonb_build_object(
      'present', _old.delivery_instructions IS NOT NULL,
      'length', COALESCE(length(_old.delivery_instructions), 0)
    )
  );
  _new_evidence := jsonb_build_object(
    'recipient', public.order_recipient_audit_evidence(_recipient_snapshot),
    'delivery_instructions', jsonb_build_object(
      'present', _delivery_instructions IS NOT NULL,
      'length', COALESCE(length(_delivery_instructions), 0)
    )
  );

  PERFORM set_config('liveteka.order_snapshot_correction', 'on', true);
  UPDATE public.orders
  SET recipient_snapshot = _recipient_snapshot,
      delivery_instructions = _delivery_instructions
  WHERE id = _order_id;
  PERFORM set_config('liveteka.order_snapshot_correction', 'off', true);

  -- fin_audit preserva o formato existente e o trigger append-only. Se esta
  -- escrita falhar, toda a correção falha e faz rollback com a transação.
  PERFORM public.fin_audit(
    'order.recipient.corrected',
    'orders',
    _order_id::text,
    _previous_evidence::text,
    _new_evidence::text,
    'success',
    _operation_id,
    jsonb_build_object(
      'reason', btrim(_reason),
      'recipient_snapshot_changed',
        _old.recipient_snapshot IS DISTINCT FROM _recipient_snapshot,
      'delivery_instructions_changed',
        _old.delivery_instructions IS DISTINCT FROM _delivery_instructions,
      'evidence', 'masked_values_and_lengths_only'
    )
  );

  RETURN jsonb_build_object('ok', true, 'operation_id', _operation_id);
END $$;

REVOKE ALL ON FUNCTION public.admin_correct_order_recipient(uuid, jsonb, text, text)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.admin_correct_order_recipient(uuid, jsonb, text, text)
  TO authenticated;

-- 6. Zonas servidas por cada loja.
CREATE TABLE IF NOT EXISTS public.store_service_areas (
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
  CONSTRAINT ssa_municipality_needs_province CHECK (
    municipality_id IS NULL OR province_id IS NOT NULL
  ),
  CONSTRAINT store_service_areas_unique
    UNIQUE NULLS NOT DISTINCT (store_id, country_id, province_id, municipality_id)
);

GRANT SELECT ON public.store_service_areas TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.store_service_areas TO authenticated;
GRANT ALL ON public.store_service_areas TO service_role;
ALTER TABLE public.store_service_areas ENABLE ROW LEVEL SECURITY;

-- Políticas criadas apenas se ausentes: repetição não duplica nem enfraquece.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'store_service_areas'
      AND policyname = 'ssa_public_read'
  ) THEN
    CREATE POLICY ssa_public_read ON public.store_service_areas
      FOR SELECT TO anon
      USING (
        active AND EXISTS (
          SELECT 1 FROM public.stores s
          WHERE s.id = store_id AND s.status = 'active' AND NOT s.is_suspended
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'store_service_areas'
      AND policyname = 'ssa_authenticated_read'
  ) THEN
    CREATE POLICY ssa_authenticated_read ON public.store_service_areas
      FOR SELECT TO authenticated
      USING (
        (
          active AND EXISTS (
            SELECT 1 FROM public.stores s
            WHERE s.id = store_id AND s.status = 'active' AND NOT s.is_suspended
          )
        )
        OR EXISTS (
          SELECT 1 FROM public.stores s
          WHERE s.id = store_id AND s.owner_id = auth.uid()
        )
        OR public.has_role(auth.uid(), 'admin')
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'store_service_areas'
      AND policyname = 'ssa_owner_or_admin_insert'
  ) THEN
    CREATE POLICY ssa_owner_or_admin_insert ON public.store_service_areas
      FOR INSERT TO authenticated
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.stores s
          WHERE s.id = store_id AND s.owner_id = auth.uid()
        ) OR public.has_role(auth.uid(), 'admin')
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'store_service_areas'
      AND policyname = 'ssa_owner_or_admin_update'
  ) THEN
    CREATE POLICY ssa_owner_or_admin_update ON public.store_service_areas
      FOR UPDATE TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.stores s
          WHERE s.id = store_id AND s.owner_id = auth.uid()
        ) OR public.has_role(auth.uid(), 'admin')
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.stores s
          WHERE s.id = store_id AND s.owner_id = auth.uid()
        ) OR public.has_role(auth.uid(), 'admin')
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'store_service_areas'
      AND policyname = 'ssa_owner_or_admin_delete'
  ) THEN
    CREATE POLICY ssa_owner_or_admin_delete ON public.store_service_areas
      FOR DELETE TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.stores s
          WHERE s.id = store_id AND s.owner_id = auth.uid()
        ) OR public.has_role(auth.uid(), 'admin')
      );
  END IF;
END $$;

-- Garante constraints também numa repetição após instalação prévia compatível.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.store_service_areas'::regclass AND conname = 'ssa_some_mode'
  ) THEN
    ALTER TABLE public.store_service_areas ADD CONSTRAINT ssa_some_mode
      CHECK (allows_home_delivery OR allows_pickup);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.store_service_areas'::regclass
      AND conname = 'ssa_municipality_needs_province'
  ) THEN
    ALTER TABLE public.store_service_areas ADD CONSTRAINT ssa_municipality_needs_province
      CHECK (municipality_id IS NULL OR province_id IS NOT NULL);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.store_service_areas'::regclass
      AND conname = 'store_service_areas_unique'
  ) THEN
    ALTER TABLE public.store_service_areas ADD CONSTRAINT store_service_areas_unique
      UNIQUE NULLS NOT DISTINCT (store_id, country_id, province_id, municipality_id);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS store_service_areas_store_idx
  ON public.store_service_areas (store_id) WHERE active;
CREATE INDEX IF NOT EXISTS store_service_areas_country_idx
  ON public.store_service_areas (country_id, province_id, municipality_id) WHERE active;

-- Coerência geográfica: província pertence ao país e município à província.
CREATE OR REPLACE FUNCTION public.ssa_validate_geography()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF NEW.province_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.provinces p
    WHERE p.id = NEW.province_id AND p.country_id = NEW.country_id
  ) THEN
    RAISE EXCEPTION 'service_area_province_country_mismatch';
  END IF;
  IF NEW.municipality_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.municipalities m
    WHERE m.id = NEW.municipality_id AND m.province_id = NEW.province_id
  ) THEN
    RAISE EXCEPTION 'service_area_municipality_province_mismatch';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION public.ssa_validate_geography()
  FROM PUBLIC, anon, authenticated, service_role;
CREATE OR REPLACE TRIGGER ssa_validate_geography
  BEFORE INSERT OR UPDATE ON public.store_service_areas
  FOR EACH ROW EXECUTE FUNCTION public.ssa_validate_geography();

-- 7. Consulta no servidor. A integração com create_order_with_items fica para
-- uma fase posterior; a função existente não é substituída nesta proposta.
CREATE OR REPLACE FUNCTION public.store_serves_area(
  _store_id uuid,
  _country_id uuid,
  _province_id uuid,
  _municipality_id uuid,
  _mode public.fulfillment_mode
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.store_service_areas a
    JOIN public.countries c ON c.id = a.country_id AND c.active
    JOIN public.stores s ON s.id = a.store_id
      AND s.status = 'active' AND NOT s.is_suspended
    WHERE a.store_id = _store_id
      AND a.active
      AND a.country_id = _country_id
      AND (a.province_id IS NULL OR a.province_id = _province_id)
      AND (a.municipality_id IS NULL OR a.municipality_id = _municipality_id)
      AND CASE _mode
        WHEN 'home_delivery' THEN a.allows_home_delivery
        WHEN 'store_pickup' THEN a.allows_pickup
        ELSE false
      END
  )
$$;

REVOKE ALL ON FUNCTION public.store_serves_area(
  uuid, uuid, uuid, uuid, public.fulfillment_mode
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.store_serves_area(
  uuid, uuid, uuid, uuid, public.fulfillment_mode
) TO authenticated, service_role;

-- ============================================================================
-- REVERSÃO SEGURA, NÃO DESTRUTIVA (requer autorização separada):
-- 1) revogar EXECUTE de admin_correct_order_recipient e store_serves_area;
-- 2) revogar INSERT/UPDATE/DELETE de store_service_areas;
-- 3) marcar os objetos novos como DEPRECATED e retirar as chamadas futuras;
-- 4) preservar colunas, constraints, trigger, tabela e evidências de auditoria.
-- Não há DROP de colunas/tabelas nem perda de dados. Uma remoção física exige
-- proposta própria, prova de ausência de dependências e aprovação expressa.
-- ============================================================================
