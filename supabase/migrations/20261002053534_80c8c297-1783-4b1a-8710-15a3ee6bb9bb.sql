CREATE TYPE public.expense_category AS ENUM ('rent','electricity','gas','supplies','salaries','delivery_fuel','maintenance','other');
CREATE TYPE public.expense_method AS ENUM ('cash','bank','jazzcash','easypaisa');

CREATE TABLE public.expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category public.expense_category NOT NULL,
  amount integer NOT NULL CHECK (amount > 0 AND amount <= 100000000),
  payment_method public.expense_method NOT NULL,
  expense_date date NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Karachi')::date,
  description text CHECK (description IS NULL OR length(description) <= 500),
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.expenses TO authenticated;
GRANT ALL ON public.expenses TO service_role;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "managers manage expenses" ON public.expenses FOR ALL TO authenticated
  USING (public.is_manager(auth.uid())) WITH CHECK (public.is_manager(auth.uid()));
CREATE INDEX expenses_date_idx ON public.expenses(expense_date);
CREATE TRIGGER expenses_updated_at BEFORE UPDATE ON public.expenses FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER expenses_audit AFTER INSERT OR UPDATE OR DELETE ON public.expenses FOR EACH ROW EXECUTE FUNCTION public.audit_changes();

-- Cash expenses recorded since a time (for shift drawer)
CREATE OR REPLACE FUNCTION public.shift_cash_expenses(_since timestamptz)
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(sum(amount),0)::int FROM public.expenses WHERE payment_method = 'cash' AND created_at >= _since
$$;
REVOKE ALL ON FUNCTION public.shift_cash_expenses(timestamptz) FROM PUBLIC, anon, authenticated;

-- Counter cash (non-delivery) vs rider cash (delivery), both from paid cash payments
CREATE OR REPLACE FUNCTION public.shift_cash_breakdown(_since timestamptz)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'counter', coalesce(sum(p.amount) FILTER (WHERE o.order_type <> 'delivery'),0)::int,
    'riders', coalesce(sum(p.amount) FILTER (WHERE o.order_type = 'delivery'),0)::int)
  FROM public.payments p JOIN public.orders o ON o.id = p.order_id
  WHERE p.method = 'cash' AND p.status = 'paid' AND o.status <> 'cancelled' AND p.updated_at >= _since
$$;
REVOKE ALL ON FUNCTION public.shift_cash_breakdown(timestamptz) FROM PUBLIC, anon, authenticated;

ALTER TABLE public.shifts ADD COLUMN IF NOT EXISTS rider_cash integer, ADD COLUMN IF NOT EXISTS cash_expenses integer;

CREATE OR REPLACE FUNCTION public.current_shift()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE s public.shifts%ROWTYPE; b jsonb; v_exp int;
BEGIN
  IF NOT (public.is_manager(auth.uid()) OR public.has_role(auth.uid(),'cashier')) THEN RAISE EXCEPTION 'Not allowed'; END IF;
  SELECT * INTO s FROM public.shifts WHERE closed_at IS NULL;
  IF NOT FOUND THEN RETURN NULL; END IF;
  b := public.shift_cash_breakdown(s.opened_at);
  v_exp := public.shift_cash_expenses(s.opened_at);
  RETURN jsonb_build_object('id', s.id, 'opened_at', s.opened_at, 'opening_cash', s.opening_cash,
    'cash_sales', (b->>'counter')::int, 'rider_cash', (b->>'riders')::int, 'cash_expenses', v_exp,
    'expected_cash', s.opening_cash + (b->>'counter')::int + (b->>'riders')::int - v_exp,
    'opened_by', (SELECT email FROM auth.users WHERE id = s.opened_by));
END $$;

CREATE OR REPLACE FUNCTION public.close_shift(_shift_id uuid, _counted_cash integer, _note text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s public.shifts%ROWTYPE; b jsonb; v_sales int; v_rider int; v_ce int; v_exp int;
BEGIN
  IF NOT (public.is_manager(auth.uid()) OR public.has_role(auth.uid(),'cashier')) THEN RAISE EXCEPTION 'Not allowed'; END IF;
  IF _counted_cash IS NULL OR _counted_cash < 0 OR _counted_cash > 10000000 THEN RAISE EXCEPTION 'Enter a valid counted cash amount' USING ERRCODE='P0001'; END IF;
  SELECT * INTO s FROM public.shifts WHERE id = _shift_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Shift not found' USING ERRCODE='P0001'; END IF;
  IF s.closed_at IS NOT NULL THEN RAISE EXCEPTION 'This shift is already closed' USING ERRCODE='P0001'; END IF;
  b := public.shift_cash_breakdown(s.opened_at);
  v_sales := (b->>'counter')::int; v_rider := (b->>'riders')::int; v_ce := public.shift_cash_expenses(s.opened_at);
  v_exp := s.opening_cash + v_sales + v_rider - v_ce;
  UPDATE public.shifts SET closed_at = now(), closed_by = auth.uid(), cash_sales = v_sales, rider_cash = v_rider, cash_expenses = v_ce,
    expected_cash = v_exp, counted_cash = _counted_cash, difference = _counted_cash - v_exp,
    note = nullif(btrim(left(coalesce(_note,''),300)),'')
  WHERE id = _shift_id;
  INSERT INTO public.audit_logs(actor_id, action, entity, entity_id, details) VALUES (auth.uid(),'close','shifts',_shift_id,
    jsonb_build_object('cash_sales',v_sales,'rider_cash',v_rider,'cash_expenses',v_ce,'expected_cash',v_exp,'counted_cash',_counted_cash,'difference',_counted_cash - v_exp));
  RETURN jsonb_build_object('cash_sales',v_sales,'rider_cash',v_rider,'cash_expenses',v_ce,'expected_cash',v_exp,'counted_cash',_counted_cash,'difference',_counted_cash - v_exp);
END $$;

CREATE OR REPLACE FUNCTION public.sales_report(_from timestamptz, _to timestamptz)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE r jsonb; v_df date := (_from AT TIME ZONE 'Asia/Karachi')::date; v_dt date := (_to AT TIME ZONE 'Asia/Karachi')::date;
BEGIN
  IF NOT public.is_manager(auth.uid()) THEN RAISE EXCEPTION 'Not allowed'; END IF;
  WITH o AS (SELECT * FROM public.orders WHERE created_at >= _from AND created_at < _to),
  pay AS (SELECT p.method, p.amount FROM public.payments p JOIN o ON o.id = p.order_id WHERE p.status = 'paid' AND o.status <> 'cancelled'),
  ex AS (SELECT * FROM public.expenses WHERE expense_date >= v_df AND expense_date < v_dt)
  SELECT jsonb_build_object(
    'revenue', (SELECT coalesce(sum(amount),0) FROM pay),
    'orders', (SELECT count(*) FROM o WHERE status <> 'cancelled'),
    'paid_orders', (SELECT count(DISTINCT p.order_id) FROM public.payments p JOIN o ON o.id=p.order_id WHERE p.status='paid' AND o.status<>'cancelled'),
    'unpaid_total', (SELECT coalesce(sum(o.total),0) FROM o WHERE status <> 'cancelled' AND NOT EXISTS (SELECT 1 FROM public.payments p WHERE p.order_id=o.id AND p.status='paid')),
    'delivery_fees', (SELECT coalesce(sum(o.delivery_fee),0) FROM o WHERE status <> 'cancelled' AND EXISTS (SELECT 1 FROM public.payments p WHERE p.order_id=o.id AND p.status='paid')),
    'expenses', (SELECT coalesce(sum(amount),0) FROM ex),
    'expenses_by_category', (SELECT coalesce(jsonb_object_agg(category::text, s),'{}') FROM (SELECT category, sum(amount) s FROM ex GROUP BY 1) x),
    'by_method', (SELECT coalesce(jsonb_object_agg(method, s),'{}') FROM (SELECT method::text, sum(amount) s FROM pay GROUP BY method) x),
    'by_source', (SELECT coalesce(jsonb_object_agg(src, c),'{}') FROM (SELECT CASE source WHEN 'online' THEN 'website' WHEN 'pos' THEN 'walk_in' ELSE source::text END src, count(*) c FROM o WHERE status<>'cancelled' GROUP BY 1) x),
    'by_type', (SELECT coalesce(jsonb_object_agg(order_type::text, c),'{}') FROM (SELECT order_type, count(*) c FROM o WHERE status<>'cancelled' GROUP BY 1) x),
    'by_status', (SELECT coalesce(jsonb_object_agg(status::text, c),'{}') FROM (SELECT status, count(*) c FROM o GROUP BY 1) x)
  ) INTO r;
  RETURN r || jsonb_build_object('net', (r->>'revenue')::int - (r->>'expenses')::int);
END $$;

-- Staff (phone) delivery: manual fee entered by cashier; website keeps area-based fee
CREATE OR REPLACE FUNCTION public.pos_place_order(p jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); v_source public.order_source; r jsonb; v_tender int; v_fee int; v_area public.delivery_areas%ROWTYPE;
BEGIN
  IF NOT (public.is_manager(uid) OR public.has_role(uid,'cashier')) THEN RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501'; END IF;
  IF p->>'source' = 'walk_in' THEN
    v_source := 'walk_in';
    IF p->>'order_type' <> 'walk_in' THEN RAISE EXCEPTION 'Walk-in orders must be walk-in type' USING ERRCODE = 'P0001'; END IF;
  ELSIF p->>'source' = 'phone' THEN
    v_source := 'phone';
    IF coalesce(p->>'order_type','') NOT IN ('delivery','collection') THEN RAISE EXCEPTION 'Phone orders must be delivery or collection' USING ERRCODE = 'P0001'; END IF;
  ELSE RAISE EXCEPTION 'Invalid order source' USING ERRCODE = 'P0001'; END IF;

  IF p->>'order_type' = 'delivery' THEN
    BEGIN v_fee := coalesce(nullif(p->>'delivery_fee','')::int, 0);
    EXCEPTION WHEN others THEN RAISE EXCEPTION 'Delivery charges must be a whole number' USING ERRCODE = 'P0001'; END;
    IF v_fee < 0 OR v_fee > 10000 THEN RAISE EXCEPTION 'Delivery charges must be between 0 and 10,000' USING ERRCODE = 'P0001'; END IF;
    -- _create_order requires an active area; use a chosen one if given, otherwise the internal manual area
    SELECT * INTO v_area FROM public.delivery_areas WHERE id = nullif(p->'customer'->>'area_id','')::uuid AND is_active;
    p := jsonb_set(p, '{customer,area_id}', to_jsonb(coalesce(v_area.id::text, '')));
  END IF;

  r := public._create_order(p || jsonb_build_object('_manual_fee', v_fee), v_source, 'accepted');

  IF coalesce((p->'payment'->>'paid')::boolean, false) THEN
    v_tender := nullif(p->'payment'->>'amount_tendered','')::int;
    IF v_tender IS NOT NULL AND v_tender < (r->>'total')::int THEN RAISE EXCEPTION 'Amount received is less than the total' USING ERRCODE = 'P0001'; END IF;
    UPDATE public.payments SET status = 'paid', recorded_by = uid, amount_tendered = v_tender,
      reference = nullif(btrim(coalesce(p->'payment'->>'reference','')),'')
      WHERE order_id = (r->>'order_id')::uuid AND status = 'pending';
  END IF;
  RETURN r;
END $$;
REVOKE ALL ON FUNCTION public.pos_place_order(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pos_place_order(jsonb) TO authenticated;