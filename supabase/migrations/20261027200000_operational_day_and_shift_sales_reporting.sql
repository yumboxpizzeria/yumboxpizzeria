-- Migration: Operational Business Day & Shift-Wise Sales Reporting
-- 1. Updates sales_report to filter expenses by created_at timestamp range, eliminating the midnight boundary exclusion bug.
-- 2. Creates shift_sales_report(shift_id uuid) for authoritative shift-level sales, payment breakdown, drawer reconciliation, and item analytics.

-- Updated sales_report: ensures timezone-safe and half-open boundary compliance for both orders and expenses
CREATE OR REPLACE FUNCTION public.sales_report(_from timestamptz, _to timestamptz)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r jsonb;
BEGIN
  IF NOT public.is_manager(auth.uid()) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;

  WITH o AS (
    SELECT * FROM public.orders
    WHERE created_at >= _from AND created_at < _to
  ),
  pay AS (
    SELECT p.method, p.amount
    FROM public.payments p
    JOIN o ON o.id = p.order_id
    WHERE p.status = 'paid' AND o.status <> 'cancelled'
  ),
  ex AS (
    SELECT * FROM public.expenses
    WHERE created_at >= _from AND created_at < _to
  )
  SELECT jsonb_build_object(
    'revenue', (SELECT coalesce(sum(amount), 0) FROM pay),
    'orders', (SELECT count(*) FROM o WHERE status <> 'cancelled'),
    'paid_orders', (SELECT count(DISTINCT p.order_id) FROM public.payments p JOIN o ON o.id = p.order_id WHERE p.status = 'paid' AND o.status <> 'cancelled'),
    'unpaid_total', (SELECT coalesce(sum(o.total), 0) FROM o WHERE status <> 'cancelled' AND NOT EXISTS (SELECT 1 FROM public.payments p WHERE p.order_id = o.id AND p.status = 'paid')),
    'delivery_fees', (SELECT coalesce(sum(o.delivery_fee), 0) FROM o WHERE status <> 'cancelled' AND EXISTS (SELECT 1 FROM public.payments p WHERE p.order_id = o.id AND p.status = 'paid')),
    'discounts', (SELECT coalesce(sum(o.discount_amount), 0) FROM o WHERE status <> 'cancelled'),
    'gross_sales', (SELECT coalesce(sum(o.subtotal), 0) FROM o WHERE status <> 'cancelled'),
    'expenses', (SELECT coalesce(sum(amount), 0) FROM ex),
    'expenses_by_category', (SELECT coalesce(jsonb_object_agg(category::text, s), '{}') FROM (SELECT category, sum(amount) s FROM ex GROUP BY 1) x),
    'by_method', (SELECT coalesce(jsonb_object_agg(method::text, s), '{}') FROM (SELECT method::text, sum(amount) s FROM pay GROUP BY method) x),
    'by_source', (SELECT coalesce(jsonb_object_agg(src, c), '{}') FROM (SELECT CASE source WHEN 'online' THEN 'website' WHEN 'pos' THEN 'walk_in' ELSE source::text END src, count(*) c FROM o WHERE status <> 'cancelled' GROUP BY 1) x),
    'by_type', (SELECT coalesce(jsonb_object_agg(order_type::text, c), '{}') FROM (SELECT order_type, count(*) c FROM o WHERE status <> 'cancelled' GROUP BY 1) x),
    'by_status', (SELECT coalesce(jsonb_object_agg(status::text, c), '{}') FROM (SELECT status, count(*) c FROM o GROUP BY 1) x)
  ) INTO r;

  RETURN r || jsonb_build_object('net', (r->>'revenue')::int - (r->>'expenses')::int);
END;
$$;

REVOKE ALL ON FUNCTION public.sales_report(timestamptz, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sales_report(timestamptz, timestamptz) TO authenticated;

-- Shift-wise sales reporting RPC: retrieves complete sales, drawer reconciliation, and item breakdown for any shift
CREATE OR REPLACE FUNCTION public.shift_sales_report(_shift_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  s public.shifts%ROWTYPE;
  v_from timestamptz;
  v_to timestamptz;
  r jsonb;
  v_items jsonb;
  v_counter_cash int := 0;
  v_rider_cash int := 0;
  v_cash_exp int := 0;
  v_expected_cash int := 0;
  v_opener_email text;
  v_closer_email text;
BEGIN
  IF NOT (public.is_manager(uid) OR public.has_role(uid, 'cashier') OR public.is_staff(uid)) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO s FROM public.shifts WHERE id = _shift_id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  v_from := s.opened_at;
  v_to := coalesce(s.closed_at, now());

  BEGIN
    SELECT email INTO v_opener_email FROM auth.users WHERE id = s.opened_by;
    IF s.closed_by IS NOT NULL THEN
      SELECT email INTO v_closer_email FROM auth.users WHERE id = s.closed_by;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    v_opener_email := NULL;
    v_closer_email := NULL;
  END;

  -- Drawer cash collected during shift (payment updated_at within shift window)
  SELECT
    coalesce(sum(p.amount) FILTER (WHERE o.order_type <> 'delivery'), 0)::int,
    coalesce(sum(p.amount) FILTER (WHERE o.order_type = 'delivery'), 0)::int
  INTO v_counter_cash, v_rider_cash
  FROM public.payments p
  JOIN public.orders o ON o.id = p.order_id
  WHERE p.method = 'cash'
    AND p.status = 'paid'
    AND o.status <> 'cancelled'
    AND p.updated_at >= v_from
    AND p.updated_at < v_to;

  -- Cash expenses recorded during shift
  SELECT coalesce(sum(amount), 0)::int
  INTO v_cash_exp
  FROM public.expenses
  WHERE payment_method = 'cash'
    AND created_at >= v_from
    AND created_at < v_to;

  IF s.closed_at IS NOT NULL THEN
    v_counter_cash := coalesce(s.cash_sales, v_counter_cash);
    v_rider_cash := coalesce(s.rider_cash, v_rider_cash);
    v_cash_exp := coalesce(s.cash_expenses, v_cash_exp);
    v_expected_cash := coalesce(s.expected_cash, s.opening_cash + v_counter_cash + v_rider_cash - v_cash_exp);
  ELSE
    v_expected_cash := s.opening_cash + v_counter_cash + v_rider_cash - v_cash_exp;
  END IF;

  -- Order sales and metrics for orders placed in this shift window
  WITH o AS (
    SELECT * FROM public.orders
    WHERE created_at >= v_from AND created_at < v_to
  ),
  pay AS (
    SELECT p.method, p.amount
    FROM public.payments p
    JOIN o ON o.id = p.order_id
    WHERE p.status = 'paid' AND o.status <> 'cancelled'
  ),
  ex AS (
    SELECT * FROM public.expenses
    WHERE created_at >= v_from AND created_at < v_to
  )
  SELECT jsonb_build_object(
    'shift_id', s.id,
    'opened_at', s.opened_at,
    'closed_at', s.closed_at,
    'is_closed', (s.closed_at IS NOT NULL),
    'opened_by', v_opener_email,
    'closed_by', v_closer_email,
    'note', s.note,
    'drawer', jsonb_build_object(
      'opening_cash', s.opening_cash,
      'cash_sales_counter', v_counter_cash,
      'cash_sales_rider', v_rider_cash,
      'total_cash_sales', v_counter_cash + v_rider_cash,
      'cash_expenses', v_cash_exp,
      'expected_cash', v_expected_cash,
      'counted_cash', s.counted_cash,
      'difference', CASE WHEN s.closed_at IS NOT NULL THEN coalesce(s.difference, s.counted_cash - v_expected_cash) ELSE NULL END
    ),
    'revenue', (SELECT coalesce(sum(amount), 0) FROM pay),
    'orders', (SELECT count(*) FROM o WHERE status <> 'cancelled'),
    'paid_orders', (SELECT count(DISTINCT p.order_id) FROM public.payments p JOIN o ON o.id = p.order_id WHERE p.status = 'paid' AND o.status <> 'cancelled'),
    'unpaid_total', (SELECT coalesce(sum(o.total), 0) FROM o WHERE status <> 'cancelled' AND NOT EXISTS (SELECT 1 FROM public.payments p WHERE p.order_id = o.id AND p.status = 'paid')),
    'delivery_fees', (SELECT coalesce(sum(o.delivery_fee), 0) FROM o WHERE status <> 'cancelled' AND EXISTS (SELECT 1 FROM public.payments p WHERE p.order_id = o.id AND p.status = 'paid')),
    'discounts', (SELECT coalesce(sum(o.discount_amount), 0) FROM o WHERE status <> 'cancelled'),
    'gross_sales', (SELECT coalesce(sum(o.subtotal), 0) FROM o WHERE status <> 'cancelled'),
    'expenses', (SELECT coalesce(sum(amount), 0) FROM ex),
    'expenses_by_category', (SELECT coalesce(jsonb_object_agg(category::text, sm), '{}') FROM (SELECT category, sum(amount) sm FROM ex GROUP BY 1) x),
    'by_method', (SELECT coalesce(jsonb_object_agg(method::text, sm), '{}') FROM (SELECT method::text, sum(amount) sm FROM pay GROUP BY method) x),
    'by_source', (SELECT coalesce(jsonb_object_agg(src, c), '{}') FROM (SELECT CASE source WHEN 'online' THEN 'website' WHEN 'pos' THEN 'walk_in' ELSE source::text END src, count(*) c FROM o WHERE status <> 'cancelled' GROUP BY 1) x),
    'by_type', (SELECT coalesce(jsonb_object_agg(order_type::text, c), '{}') FROM (SELECT order_type, count(*) c FROM o WHERE status <> 'cancelled' GROUP BY 1) x),
    'by_status', (SELECT coalesce(jsonb_object_agg(status::text, c), '{}') FROM (SELECT status, count(*) c FROM o GROUP BY 1) x)
  ) INTO r;

  -- Item sales for orders in this shift
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'item_name', i.item_name,
    'variant_name', i.variant_name,
    'quantity_sold', sum(i.quantity)::int,
    'total_sales', sum(i.line_total)::int,
    'is_deal', (i.deal_id IS NOT NULL)
  ) ORDER BY sum(i.quantity) DESC, sum(i.line_total) DESC), '[]'::jsonb)
  INTO v_items
  FROM public.order_items i
  JOIN public.orders o ON o.id = i.order_id
  WHERE o.created_at >= v_from AND o.created_at < v_to
    AND o.status <> 'cancelled'
  GROUP BY i.item_name, i.variant_name, (i.deal_id IS NOT NULL);

  RETURN r || jsonb_build_object(
    'net', (r->>'revenue')::int - (r->>'expenses')::int,
    'items', v_items
  );
END;
$$;

REVOKE ALL ON FUNCTION public.shift_sales_report(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shift_sales_report(uuid) TO authenticated;

-- Item-wise sales reporting RPC: safe for manager and cashier roles
CREATE OR REPLACE FUNCTION public.item_sales_report(_from timestamptz, _to timestamptz)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT (public.is_manager(auth.uid()) OR public.has_role(auth.uid(), 'cashier') OR public.is_staff(auth.uid())) THEN
    RETURN '[]'::jsonb;
  END IF;

  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'item_name', i.item_name,
      'variant_name', i.variant_name,
      'quantity_sold', sum(i.quantity)::int,
      'total_sales', sum(i.line_total)::int,
      'is_deal', (i.deal_id IS NOT NULL)
    ) ORDER BY sum(i.quantity) DESC, sum(i.line_total) DESC)
    FROM public.order_items i
    JOIN public.orders o ON o.id = i.order_id
    WHERE o.created_at >= _from AND o.created_at < _to
      AND o.status <> 'cancelled'
    GROUP BY i.item_name, i.variant_name, (i.deal_id IS NOT NULL)
  ), '[]'::jsonb);
END;
$$;

REVOKE ALL ON FUNCTION public.item_sales_report(timestamptz, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.item_sales_report(timestamptz, timestamptz) TO authenticated;
