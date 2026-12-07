-- =====================================================================
-- Migration: 20261206000000_rider_management.sql
-- Description: Simple Rider Management for YUMBOX
--   1. public.riders directory (name, phone, is_active) with RLS & audit trigger
--   2. orders.rider_id, dispatched_at, delivered_at (preserving rider_name snapshot)
--   3. assign_rider(_order_id, _rider_id, _rider_name) & set_delivery_status(_order_id, _state)
--   4. pos_place_order & update_pos_order rider_id support
--   5. rider_shift_summary(_shift_id) reconciling 1:1 with shifts.rider_cash
-- =====================================================================

-- 1. Riders directory
CREATE TABLE IF NOT EXISTS public.riders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  phone text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT riders_name_len CHECK (char_length(btrim(name)) BETWEEN 2 AND 60),
  CONSTRAINT riders_phone_len CHECK (char_length(btrim(phone)) BETWEEN 7 AND 20)
);

ALTER TABLE public.riders ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.riders FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.riders TO authenticated;
GRANT ALL ON public.riders TO service_role;

DROP POLICY IF EXISTS "Staff can read riders" ON public.riders;
CREATE POLICY "Staff can read riders"
  ON public.riders FOR SELECT
  TO authenticated
  USING (public.is_staff(auth.uid()) OR public.is_manager(auth.uid()) OR public.has_role(auth.uid(), 'cashier'));

DROP POLICY IF EXISTS "Managers can manage riders" ON public.riders;
CREATE POLICY "Managers can manage riders"
  ON public.riders FOR ALL
  TO authenticated
  USING (public.is_manager(auth.uid()))
  WITH CHECK (public.is_manager(auth.uid()));

DROP TRIGGER IF EXISTS audit_riders ON public.riders;
CREATE TRIGGER audit_riders
  AFTER INSERT OR UPDATE OR DELETE ON public.riders
  FOR EACH ROW EXECUTE FUNCTION public.audit_changes();

-- 2. Order rider & delivery dispatch columns (keep rider_name snapshot intact)
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS rider_id uuid NULL REFERENCES public.riders(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS dispatched_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS delivered_at timestamptz NULL;

CREATE INDEX IF NOT EXISTS orders_rider_created_idx
  ON public.orders (rider_id, created_at DESC);

-- 3. Assign or change rider on a delivery order
DROP FUNCTION IF EXISTS public.assign_rider(uuid, text);

CREATE OR REPLACE FUNCTION public.assign_rider(
  _order_id uuid,
  _rider_id uuid DEFAULT NULL,
  _rider_name text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn_assign_rider$
DECLARE
  v_name text;
  v_rider_id uuid := _rider_id;
BEGIN
  IF NOT (public.is_manager(auth.uid()) OR public.has_role(auth.uid(), 'cashier') OR public.is_staff(auth.uid())) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;

  IF v_rider_id IS NOT NULL THEN
    SELECT name INTO v_name FROM public.riders WHERE id = v_rider_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Rider not found' USING ERRCODE = 'P0001';
    END IF;
  ELSE
    v_name := nullif(btrim(coalesce(_rider_name, '')), '');
  END IF;

  IF v_name IS NULL THEN
    UPDATE public.orders
    SET rider_id = NULL,
        rider_name = NULL,
        dispatched_at = NULL,
        delivered_at = NULL,
        updated_at = now()
    WHERE id = _order_id;
  ELSE
    UPDATE public.orders
    SET rider_id = v_rider_id,
        rider_name = v_name,
        dispatched_at = coalesce(dispatched_at, now()),
        updated_at = now()
    WHERE id = _order_id;
  END IF;
END;
$fn_assign_rider$;

REVOKE ALL ON FUNCTION public.assign_rider(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assign_rider(uuid, uuid, text) TO authenticated;

-- 4. Delivery status transitions (does NOT interfere with payment or kitchen order status)
CREATE OR REPLACE FUNCTION public.set_delivery_status(
  _order_id uuid,
  _state text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn_delivery_status$
DECLARE
  v_order public.orders%ROWTYPE;
BEGIN
  IF NOT (public.is_manager(auth.uid()) OR public.has_role(auth.uid(), 'cashier') OR public.is_staff(auth.uid())) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;

  IF _state NOT IN ('pending', 'out_for_delivery', 'delivered') THEN
    RAISE EXCEPTION 'Invalid delivery status' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found' USING ERRCODE = 'P0001';
  END IF;
  IF v_order.order_type <> 'delivery' THEN
    RAISE EXCEPTION 'Delivery status applies to delivery orders only' USING ERRCODE = 'P0001';
  END IF;

  IF _state = 'pending' THEN
    UPDATE public.orders
    SET dispatched_at = NULL,
        delivered_at = NULL,
        updated_at = now()
    WHERE id = _order_id;
  ELSIF _state = 'out_for_delivery' THEN
    UPDATE public.orders
    SET dispatched_at = coalesce(dispatched_at, now()),
        delivered_at = NULL,
        updated_at = now()
    WHERE id = _order_id;
  ELSE
    UPDATE public.orders
    SET dispatched_at = coalesce(dispatched_at, now()),
        delivered_at = now(),
        updated_at = now()
    WHERE id = _order_id;
  END IF;
END;
$fn_delivery_status$;

REVOKE ALL ON FUNCTION public.set_delivery_status(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_delivery_status(uuid, text) TO authenticated;

-- 5. Update pos_place_order to snapshot rider_id + dispatched_at when rider is selected
CREATE OR REPLACE FUNCTION public.pos_place_order(p jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn_pos_place_order$
DECLARE
  uid uuid := auth.uid();
  v_source public.order_source;
  r jsonb;
  v_tender int;
  v_fee int;
  v_area public.delivery_areas%ROWTYPE;
  v_rider_id uuid;
  v_rider_name text;
BEGIN
  IF NOT (public.is_manager(uid) OR public.has_role(uid,'cashier')) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;

  IF p->>'source' = 'walk_in' THEN
    v_source := 'walk_in';
    IF p->>'order_type' <> 'walk_in' THEN
      RAISE EXCEPTION 'Walk-in orders must be walk-in type' USING ERRCODE = 'P0001';
    END IF;
  ELSIF p->>'source' = 'phone' THEN
    v_source := 'phone';
    IF coalesce(p->>'order_type','') NOT IN ('delivery','collection') THEN
      RAISE EXCEPTION 'Phone orders must be delivery or collection' USING ERRCODE = 'P0001';
    END IF;
  ELSE
    RAISE EXCEPTION 'Invalid order source' USING ERRCODE = 'P0001';
  END IF;

  IF p->>'order_type' = 'delivery' THEN
    BEGIN v_fee := coalesce(nullif(p->>'delivery_fee','')::int, 0);
    EXCEPTION WHEN others THEN RAISE EXCEPTION 'Delivery charges must be a whole number' USING ERRCODE = 'P0001'; END;
    IF v_fee < 0 OR v_fee > 10000 THEN RAISE EXCEPTION 'Delivery charges must be between 0 and 10,000' USING ERRCODE = 'P0001'; END IF;
    SELECT * INTO v_area FROM public.delivery_areas WHERE id = nullif(p->'customer'->>'area_id','')::uuid AND is_active;
    p := jsonb_set(p, '{customer,area_id}', to_jsonb(coalesce(v_area.id::text, '')));

    v_rider_id := nullif(p->>'rider_id', '')::uuid;
    IF v_rider_id IS NOT NULL THEN
      SELECT name INTO v_rider_name FROM public.riders WHERE id = v_rider_id;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Selected rider not found' USING ERRCODE = 'P0001';
      END IF;
    ELSE
      v_rider_name := nullif(btrim(coalesce(p->>'rider_name', '')), '');
    END IF;
  END IF;

  r := public._create_order(p || jsonb_build_object('_manual_fee', v_fee), v_source, 'accepted');

  IF p->>'order_type' = 'delivery' AND (v_rider_id IS NOT NULL OR v_rider_name IS NOT NULL) THEN
    UPDATE public.orders
    SET rider_id = v_rider_id,
        rider_name = v_rider_name,
        dispatched_at = now(),
        updated_at = now()
    WHERE id = (r->>'order_id')::uuid;
  END IF;

  IF coalesce((p->'payment'->>'paid')::boolean, false) THEN
    v_tender := nullif(p->'payment'->>'amount_tendered','')::int;
    IF v_tender IS NOT NULL AND v_tender < (r->>'total')::int THEN
      RAISE EXCEPTION 'Amount received is less than the total' USING ERRCODE = 'P0001';
    END IF;
    UPDATE public.payments SET
      status = 'paid',
      recorded_by = uid,
      amount_tendered = v_tender,
      reference = nullif(btrim(coalesce(p->'payment'->>'reference','')),'')
    WHERE order_id = (r->>'order_id')::uuid AND status = 'pending';
  END IF;

  RETURN r;
END;
$fn_pos_place_order$;

REVOKE ALL ON FUNCTION public.pos_place_order(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pos_place_order(jsonb) TO authenticated;

-- 6. Rider cash summary per shift (reconciles 1:1 with shifts.rider_cash / shift_cash_breakdown)
CREATE OR REPLACE FUNCTION public.rider_shift_summary(_shift_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $fn_rider_summary$
DECLARE
  s public.shifts%ROWTYPE;
  v_since timestamptz;
  v_until timestamptz;
  v_rows jsonb;
BEGIN
  IF NOT (public.is_manager(auth.uid()) OR public.has_role(auth.uid(), 'cashier') OR public.is_staff(auth.uid())) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;

  IF _shift_id IS NOT NULL THEN
    SELECT * INTO s FROM public.shifts WHERE id = _shift_id;
  ELSE
    SELECT * INTO s FROM public.shifts WHERE closed_at IS NULL;
  END IF;

  IF NOT FOUND THEN
    RETURN '[]'::jsonb;
  END IF;

  v_since := s.opened_at;
  v_until := coalesce(s.closed_at, now());

  WITH paid_cash AS (
    SELECT
      o.rider_id,
      coalesce(nullif(btrim(o.rider_name), ''), 'Unassigned') AS rider_name,
      count(DISTINCT o.id)::int AS paid_deliveries,
      coalesce(sum(CASE WHEN p.method = 'cash' THEN p.amount ELSE 0 END), 0)::int AS cod_collected,
      coalesce(sum(CASE WHEN p.method <> 'cash' THEN p.amount ELSE 0 END), 0)::int AS online_paid
    FROM public.payments p
    JOIN public.orders o ON o.id = p.order_id
    WHERE o.order_type = 'delivery'
      AND o.status <> 'cancelled'
      AND p.status = 'paid'
      AND p.updated_at >= v_since
      AND p.updated_at <= v_until
    GROUP BY o.rider_id, coalesce(nullif(btrim(o.rider_name), ''), 'Unassigned')
  ),
  shift_deliveries AS (
    SELECT
      o.rider_id,
      coalesce(nullif(btrim(o.rider_name), ''), 'Unassigned') AS rider_name,
      count(*)::int AS total_deliveries,
      coalesce(sum(CASE WHEN o.delivered_at IS NOT NULL THEN 1 ELSE 0 END), 0)::int AS delivered_count,
      coalesce(sum(
        CASE WHEN NOT EXISTS (
          SELECT 1 FROM public.payments p
          WHERE p.order_id = o.id AND p.status = 'paid'
        ) THEN o.total ELSE 0 END
      ), 0)::int AS cod_pending
    FROM public.orders o
    WHERE o.order_type = 'delivery'
      AND o.status <> 'cancelled'
      AND (o.shift_id = s.id OR (o.shift_id IS NULL AND o.created_at >= v_since AND o.created_at <= v_until))
    GROUP BY o.rider_id, coalesce(nullif(btrim(o.rider_name), ''), 'Unassigned')
  ),
  merged AS (
    SELECT
      coalesce(pc.rider_id, sd.rider_id) AS rider_id,
      coalesce(pc.rider_name, sd.rider_name) AS rider_name,
      coalesce(sd.total_deliveries, pc.paid_deliveries, 0)::int AS total_deliveries,
      coalesce(sd.delivered_count, 0)::int AS delivered_count,
      coalesce(pc.cod_collected, 0)::int AS cod_collected,
      coalesce(pc.online_paid, 0)::int AS online_paid,
      coalesce(sd.cod_pending, 0)::int AS cod_pending
    FROM paid_cash pc
    FULL OUTER JOIN shift_deliveries sd
      ON pc.rider_name = sd.rider_name
     AND pc.rider_id IS NOT DISTINCT FROM sd.rider_id
  )
  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'rider_id', m.rider_id,
        'rider_name', m.rider_name,
        'total_deliveries', m.total_deliveries,
        'delivered_count', m.delivered_count,
        'cod_collected', m.cod_collected,
        'online_paid', m.online_paid,
        'cod_pending', m.cod_pending
      )
      ORDER BY m.cod_collected DESC, m.total_deliveries DESC, m.rider_name ASC
    ),
    '[]'::jsonb
  ) INTO v_rows
  FROM merged m;

  RETURN v_rows;
END;
$fn_rider_summary$;

REVOKE ALL ON FUNCTION public.rider_shift_summary(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rider_shift_summary(uuid) TO authenticated;
