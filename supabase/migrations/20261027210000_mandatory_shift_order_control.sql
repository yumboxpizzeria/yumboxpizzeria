-- Migration: Mandatory Shift-Based Order Control & 04:00 AM Operational Cutoff
-- 1. Attaches shift_id to public.orders and public.payments
-- 2. Enforces active shift requirement for new order creation via get_active_shift_id()
-- 3. Automatically enforces 04:00 AM PKT cutoff even if scheduled cron is delayed
-- 4. Never fabricates cash counts: auto-closed shifts leave counted_cash and difference pending (NULL)
-- 5. Safe under concurrency and retries: preserves existing order completion/editing

-- Step 1: Add shift_id foreign keys
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS shift_id uuid REFERENCES public.shifts(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_orders_shift_id ON public.orders(shift_id);

ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS shift_id uuid REFERENCES public.shifts(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_payments_shift_id ON public.payments(shift_id);

-- Step 2: Auto-close expired shift function
CREATE OR REPLACE FUNCTION public.auto_close_expired_shift()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_shift public.shifts%ROWTYPE;
  v_pkt_now timestamp;
  v_opened_pkt timestamp;
  v_cutoff timestamp;
  b jsonb;
  v_sales int;
  v_rider int;
  v_ce int;
  v_exp int;
BEGIN
  SELECT * INTO v_shift FROM public.shifts WHERE closed_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'no_open_shift');
  END IF;

  v_pkt_now := (now() AT TIME ZONE 'Asia/Karachi');
  v_opened_pkt := (v_shift.opened_at AT TIME ZONE 'Asia/Karachi');

  -- Operational business day cutoff is 04:00 AM PKT
  IF extract(hour from v_opened_pkt) >= 4 THEN
    v_cutoff := (date_trunc('day', v_opened_pkt) + interval '1 day 4 hours')::timestamp;
  ELSE
    v_cutoff := (date_trunc('day', v_opened_pkt) + interval '4 hours')::timestamp;
  END IF;

  IF v_pkt_now < v_cutoff THEN
    RETURN jsonb_build_object(
      'status', 'shift_active',
      'shift_id', v_shift.id,
      'cutoff_pkt', v_cutoff
    );
  END IF;

  -- Cutoff reached or exceeded: auto-close
  b := public.shift_cash_breakdown(v_shift.opened_at);
  v_sales := coalesce((b->>'counter')::int, 0);
  v_rider := coalesce((b->>'riders')::int, 0);
  v_ce := coalesce(public.shift_cash_expenses(v_shift.opened_at), 0);
  v_exp := v_shift.opening_cash + v_sales + v_rider - v_ce;

  -- CRITICAL RULE: Never fabricate counted_cash or difference. Leave NULL for reconciliation.
  UPDATE public.shifts
  SET closed_at = (v_cutoff AT TIME ZONE 'Asia/Karachi'),
      cash_sales = v_sales,
      rider_cash = v_rider,
      cash_expenses = v_ce,
      expected_cash = v_exp,
      counted_cash = NULL,
      difference = NULL,
      note = coalesce(nullif(btrim(note), '') || ' | ', '') || 'Auto-closed at 04:00 AM operational cutoff'
  WHERE id = v_shift.id;

  INSERT INTO public.audit_logs(actor_id, action, entity, entity_id, details)
  VALUES (
    auth.uid(),
    'auto_close',
    'shifts',
    v_shift.id,
    jsonb_build_object(
      'reason', 'operational_cutoff_4am',
      'cutoff_pkt', v_cutoff,
      'expected_cash', v_exp,
      'counted_cash', null
    )
  );

  RETURN jsonb_build_object(
    'status', 'auto_closed',
    'shift_id', v_shift.id,
    'expected_cash', v_exp,
    'counted_cash', null
  );
END;
$$;

REVOKE ALL ON FUNCTION public.auto_close_expired_shift() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.auto_close_expired_shift() TO authenticated, service_role;

-- Step 3: Authoritative helper to retrieve active shift or enforce cutoff
CREATE OR REPLACE FUNCTION public.get_active_shift_id()
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_shift public.shifts%ROWTYPE;
  v_pkt_now timestamp;
  v_opened_pkt timestamp;
  v_cutoff timestamp;
BEGIN
  SELECT * INTO v_shift FROM public.shifts WHERE closed_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'No active shift is open. A shift must be started before accepting new orders.' USING ERRCODE = 'P0001';
  END IF;

  v_pkt_now := (now() AT TIME ZONE 'Asia/Karachi');
  v_opened_pkt := (v_shift.opened_at AT TIME ZONE 'Asia/Karachi');

  IF extract(hour from v_opened_pkt) >= 4 THEN
    v_cutoff := (date_trunc('day', v_opened_pkt) + interval '1 day 4 hours')::timestamp;
  ELSE
    v_cutoff := (date_trunc('day', v_opened_pkt) + interval '4 hours')::timestamp;
  END IF;

  IF v_pkt_now >= v_cutoff THEN
    -- Trigger auto-close of the expired shift immediately
    PERFORM public.auto_close_expired_shift();
    RAISE EXCEPTION 'The previous shift ended at 04:00 AM and has been closed. Please start a new shift to accept orders.' USING ERRCODE = 'P0001';
  END IF;

  RETURN v_shift.id;
END;
$$;

REVOKE ALL ON FUNCTION public.get_active_shift_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_active_shift_id() TO authenticated;

-- Step 4: Update current_shift() to automatically evaluate the 04:00 AM cutoff
CREATE OR REPLACE FUNCTION public.current_shift()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  s public.shifts%ROWTYPE;
  v_sales int;
  v_rider int;
  v_ce int;
  v_exp int;
  b jsonb;
  v_pkt_now timestamp;
  v_opened_pkt timestamp;
  v_cutoff timestamp;
BEGIN
  IF NOT (public.is_manager(auth.uid()) OR public.has_role(auth.uid(),'cashier') OR public.is_staff(auth.uid())) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO s FROM public.shifts WHERE closed_at IS NULL;
  IF NOT FOUND THEN RETURN NULL; END IF;

  v_pkt_now := (now() AT TIME ZONE 'Asia/Karachi');
  v_opened_pkt := (s.opened_at AT TIME ZONE 'Asia/Karachi');

  IF extract(hour from v_opened_pkt) >= 4 THEN
    v_cutoff := (date_trunc('day', v_opened_pkt) + interval '1 day 4 hours')::timestamp;
  ELSE
    v_cutoff := (date_trunc('day', v_opened_pkt) + interval '4 hours')::timestamp;
  END IF;

  -- If past cutoff, report NULL so frontend knows no active shift is running
  IF v_pkt_now >= v_cutoff THEN
    RETURN NULL;
  END IF;

  b := public.shift_cash_breakdown(s.opened_at);
  v_sales := coalesce((b->>'counter')::int, 0);
  v_rider := coalesce((b->>'riders')::int, 0);
  v_ce := coalesce(public.shift_cash_expenses(s.opened_at), 0);
  v_exp := s.opening_cash + v_sales + v_rider - v_ce;

  RETURN jsonb_build_object(
    'id', s.id,
    'opened_at', s.opened_at,
    'opening_cash', s.opening_cash,
    'cash_sales', v_sales,
    'rider_cash', v_rider,
    'cash_expenses', v_ce,
    'expected_cash', v_exp,
    'opened_by', (SELECT email FROM auth.users WHERE id = s.opened_by)
  );
END $$;

REVOKE ALL ON FUNCTION public.current_shift() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_shift() TO authenticated;

-- Step 5: Update open_shift to auto-close any expired lingering shift
CREATE OR REPLACE FUNCTION public.open_shift(_opening_cash integer)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid;
  v_existing public.shifts%ROWTYPE;
  v_pkt_now timestamp;
  v_opened_pkt timestamp;
  v_cutoff timestamp;
BEGIN
  IF NOT (public.is_manager(auth.uid()) OR public.has_role(auth.uid(),'cashier')) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;

  IF _opening_cash IS NULL OR _opening_cash < 0 OR _opening_cash > 10000000 THEN
    RAISE EXCEPTION 'Enter a valid opening cash amount' USING ERRCODE='P0001';
  END IF;

  -- Lock and inspect open shift
  SELECT * INTO v_existing FROM public.shifts WHERE closed_at IS NULL FOR UPDATE;
  IF FOUND THEN
    v_pkt_now := (now() AT TIME ZONE 'Asia/Karachi');
    v_opened_pkt := (v_existing.opened_at AT TIME ZONE 'Asia/Karachi');

    IF extract(hour from v_opened_pkt) >= 4 THEN
      v_cutoff := (date_trunc('day', v_opened_pkt) + interval '1 day 4 hours')::timestamp;
    ELSE
      v_cutoff := (date_trunc('day', v_opened_pkt) + interval '4 hours')::timestamp;
    END IF;

    IF v_pkt_now >= v_cutoff THEN
      -- Auto-close previous expired shift before opening new one
      PERFORM public.auto_close_expired_shift();
    ELSE
      RAISE EXCEPTION 'A shift is already open' USING ERRCODE='P0001';
    END IF;
  END IF;

  BEGIN
    INSERT INTO public.shifts(opened_by, opening_cash)
    VALUES (auth.uid(), _opening_cash)
    RETURNING id INTO v_id;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'A shift is already open' USING ERRCODE='P0001';
  END;

  INSERT INTO public.audit_logs(actor_id, action, entity, entity_id, details)
  VALUES (auth.uid(), 'open', 'shifts', v_id, jsonb_build_object('opening_cash', _opening_cash));

  RETURN v_id;
END $$;

REVOKE ALL ON FUNCTION public.open_shift(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.open_shift(integer) TO authenticated;

-- Step 6: Update close_shift: supports active shifts AND reconciling auto-closed shifts
CREATE OR REPLACE FUNCTION public.close_shift(_shift_id uuid, _counted_cash integer, _note text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  s public.shifts%ROWTYPE;
  b jsonb;
  v_sales int;
  v_rider int;
  v_ce int;
  v_exp int;
BEGIN
  IF NOT (public.is_manager(auth.uid()) OR public.has_role(auth.uid(),'cashier')) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;

  IF _counted_cash IS NULL OR _counted_cash < 0 OR _counted_cash > 10000000 THEN
    RAISE EXCEPTION 'Enter a valid counted cash amount' USING ERRCODE='P0001';
  END IF;

  SELECT * INTO s FROM public.shifts WHERE id = _shift_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Shift not found' USING ERRCODE='P0001';
  END IF;

  -- Reconciling an auto-closed shift whose counted_cash is missing
  IF s.closed_at IS NOT NULL THEN
    IF s.counted_cash IS NOT NULL THEN
      RAISE EXCEPTION 'This shift is already closed and reconciled' USING ERRCODE='P0001';
    END IF;

    v_exp := s.expected_cash;
    UPDATE public.shifts
    SET closed_by = coalesce(closed_by, auth.uid()),
        counted_cash = _counted_cash,
        difference = _counted_cash - v_exp,
        note = coalesce(nullif(btrim(note), '') || ' | ', '') || 'Reconciled: ' || nullif(btrim(left(coalesce(_note,''),300)),'')
    WHERE id = _shift_id;

    INSERT INTO public.audit_logs(actor_id, action, entity, entity_id, details)
    VALUES (
      auth.uid(),
      'reconcile',
      'shifts',
      _shift_id,
      jsonb_build_object('expected_cash', v_exp, 'counted_cash', _counted_cash, 'difference', _counted_cash - v_exp)
    );

    RETURN jsonb_build_object(
      'cash_sales', s.cash_sales,
      'rider_cash', s.rider_cash,
      'cash_expenses', s.cash_expenses,
      'expected_cash', v_exp,
      'counted_cash', _counted_cash,
      'difference', _counted_cash - v_exp
    );
  END IF;

  -- Standard closure of active shift
  b := public.shift_cash_breakdown(s.opened_at);
  v_sales := coalesce((b->>'counter')::int, 0);
  v_rider := coalesce((b->>'riders')::int, 0);
  v_ce := coalesce(public.shift_cash_expenses(s.opened_at), 0);
  v_exp := s.opening_cash + v_sales + v_rider - v_ce;

  UPDATE public.shifts
  SET closed_at = now(),
      closed_by = auth.uid(),
      cash_sales = v_sales,
      rider_cash = v_rider,
      cash_expenses = v_ce,
      expected_cash = v_exp,
      counted_cash = _counted_cash,
      difference = _counted_cash - v_exp,
      note = nullif(btrim(left(coalesce(_note,''),300)),'')
  WHERE id = _shift_id;

  INSERT INTO public.audit_logs(actor_id, action, entity, entity_id, details)
  VALUES (
    auth.uid(),
    'close',
    'shifts',
    _shift_id,
    jsonb_build_object('cash_sales', v_sales, 'rider_cash', v_rider, 'cash_expenses', v_ce, 'expected_cash', v_exp, 'counted_cash', _counted_cash, 'difference', _counted_cash - v_exp)
  );

  RETURN jsonb_build_object(
    'cash_sales', v_sales,
    'rider_cash', v_rider,
    'cash_expenses', v_ce,
    'expected_cash', v_exp,
    'counted_cash', _counted_cash,
    'difference', _counted_cash - v_exp
  );
END $$;

REVOKE ALL ON FUNCTION public.close_shift(uuid,integer,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.close_shift(uuid,integer,text) TO authenticated;

-- Step 7: Update _create_order to enforce shift-based order control & snapshot shift_id
CREATE OR REPLACE FUNCTION public._create_order(p jsonb, _source public.order_source, _status public.order_status)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_shift_id uuid;
  v_name text := btrim(coalesce(p->'customer'->>'full_name',''));
  v_phone text := regexp_replace(coalesce(p->'customer'->>'phone',''), '[\s-]', '', 'g');
  v_email text := nullif(btrim(coalesce(p->'customer'->>'email','')),'');
  v_address text := nullif(btrim(coalesce(p->'customer'->>'address','')),'');
  v_instr text := nullif(btrim(coalesce(p->'customer'->>'instructions','')),'');
  v_type public.order_type;
  v_method public.payment_method;
  v_key text := nullif(p->>'idempotency_key','');
  v_area public.delivery_areas%ROWTYPE;
  v_existing public.orders%ROWTYPE;
  v_customer_id uuid;
  v_order_id uuid;
  v_order_number text;
  v_token uuid;
  v_subtotal int := 0;
  v_fee int := 0;
  v_confirmed boolean := true;
  v_discount int := 0;
  v_discount_reason text := nullif(btrim(coalesce(p->>'discount_reason','')),'');
  v_table_no text := nullif(btrim(coalesce(p->>'table_number','')),'');
  v_rider_name text := nullif(btrim(coalesce(p->>'rider_name','')),'');
  v_final_total int := 0;
  it jsonb;
  v_qty int;
  v_unit int;
  v_item_id uuid;
  v_iname text;
  v_vname text;
  v_prod public.products%ROWTYPE;
  v_var public.product_variants%ROWTYPE;
  v_deal public.deals%ROWTYPE;
  v_opt record;
  v_opt_ids uuid[];
  v_has_variants boolean;
  v_mods jsonb;
  v_items jsonb := '[]'::jsonb;
BEGIN
  -- 1. Idempotency replay check
  IF v_key IS NOT NULL THEN
    SELECT * INTO v_existing FROM public.orders WHERE idempotency_key = v_key;
    IF FOUND THEN
      RETURN jsonb_build_object(
        'order_id', v_existing.id,
        'order_number', v_existing.order_number,
        'tracking_token', v_existing.tracking_token,
        'total', v_existing.total
      );
    END IF;
  END IF;

  -- 2. Authoritative Active Shift check (enforced at database engine layer)
  v_shift_id := public.get_active_shift_id();

  -- 3. Order type & payment method validation
  BEGIN
    v_type := (p->>'order_type')::public.order_type;
    v_method := (p->>'payment_method')::public.payment_method;
  EXCEPTION WHEN others THEN
    RAISE EXCEPTION 'Invalid order type or payment method' USING ERRCODE = 'P0001';
  END;
  IF v_type IS NULL OR v_method IS NULL THEN
    RAISE EXCEPTION 'Invalid order type or payment method' USING ERRCODE = 'P0001';
  END IF;

  -- 4. Customer validation
  IF v_phone ~ '^\+92' THEN v_phone := '0' || substr(v_phone, 4); END IF;
  IF v_type = 'walk_in' THEN
    IF v_name = '' THEN v_name := 'Walk-in Customer'; END IF;
    IF v_phone <> '' AND v_phone !~ '^03[0-9]{9}$' THEN
      RAISE EXCEPTION 'Please enter a valid mobile number (e.g. 0321-2719719)' USING ERRCODE = 'P0001';
    END IF;
  ELSE
    IF v_phone !~ '^03[0-9]{9}$' THEN
      RAISE EXCEPTION 'Please enter a valid Pakistani mobile number (e.g. 0321-2719719)' USING ERRCODE = 'P0001';
    END IF;
    IF v_name = '' THEN RAISE EXCEPTION 'Please enter customer name' USING ERRCODE = 'P0001'; END IF;
  END IF;

  IF v_type = 'delivery' THEN
    IF v_address IS NULL THEN RAISE EXCEPTION 'Please enter delivery address' USING ERRCODE = 'P0001'; END IF;
    IF p ? '_manual_fee' THEN
      v_fee := coalesce((p->>'_manual_fee')::int, 0);
      v_confirmed := true;
      IF nullif(p->'customer'->>'area_id','') IS NOT NULL THEN
        SELECT * INTO v_area FROM public.delivery_areas WHERE id = (p->'customer'->>'area_id')::uuid AND is_active;
      END IF;
    ELSIF nullif(p->'customer'->>'area_id','') IS NOT NULL THEN
      SELECT * INTO v_area FROM public.delivery_areas WHERE id = (p->'customer'->>'area_id')::uuid AND is_active;
      IF NOT FOUND THEN RAISE EXCEPTION 'Please select a valid delivery area' USING ERRCODE = 'P0001'; END IF;
      v_fee := v_area.fee;
      v_confirmed := true;
    ELSE
      v_fee := 0;
      v_confirmed := false;
    END IF;
  ELSE
    v_fee := 0;
    v_confirmed := true;
  END IF;

  IF jsonb_array_length(coalesce(p->'items','[]'::jsonb)) = 0 THEN
    RAISE EXCEPTION 'Order must contain at least one item' USING ERRCODE = 'P0001';
  END IF;

  -- 5. Items Pricing & Validation
  FOR it IN SELECT * FROM jsonb_array_elements(p->'items') LOOP
    v_qty := (it->>'quantity')::int;
    IF v_qty IS NULL OR v_qty <= 0 OR v_qty > 99 THEN
      RAISE EXCEPTION 'Invalid item quantity' USING ERRCODE = 'P0001';
    END IF;

    IF nullif(it->>'deal_id','') IS NOT NULL THEN
      SELECT * INTO v_deal FROM public.deals WHERE id = (it->>'deal_id')::uuid AND is_active;
      IF NOT FOUND THEN RAISE EXCEPTION 'Deal is no longer available' USING ERRCODE = 'P0001'; END IF;
      v_iname := v_deal.name;
      v_vname := nullif(btrim(coalesce(it->>'variant_name','')),'');
      v_unit := v_deal.price;
      v_mods := '[]'::jsonb;

      v_items := v_items || jsonb_build_array(jsonb_build_object(
        'deal_id', v_deal.id, 'name', v_iname, 'variant_name', v_vname,
        'unit', v_unit, 'qty', v_qty, 'mods', v_mods
      ));
      v_subtotal := v_subtotal + (v_unit * v_qty);
    ELSE
      SELECT * INTO v_prod FROM public.products WHERE id = (it->>'product_id')::uuid AND is_active;
      IF NOT FOUND THEN RAISE EXCEPTION 'Product is no longer available' USING ERRCODE = 'P0001'; END IF;
      v_iname := v_prod.name;

      SELECT EXISTS (SELECT 1 FROM public.product_variants WHERE product_id = v_prod.id) INTO v_has_variants;
      IF v_has_variants THEN
        IF nullif(it->>'variant_id','') IS NULL THEN
          RAISE EXCEPTION 'Please select a size for %', v_iname USING ERRCODE = 'P0001';
        END IF;
        SELECT * INTO v_var FROM public.product_variants WHERE id = (it->>'variant_id')::uuid AND product_id = v_prod.id;
        IF NOT FOUND THEN RAISE EXCEPTION 'Selected size for % is no longer available', v_iname USING ERRCODE = 'P0001'; END IF;
        v_vname := v_var.name;
        v_unit := v_var.price;
      ELSE
        v_vname := NULL;
        v_unit := v_prod.base_price;
      END IF;

      v_mods := '[]'::jsonb;
      IF jsonb_array_length(coalesce(it->'modifier_option_ids','[]'::jsonb)) > 0 THEN
        SELECT coalesce(array_agg(value::text::uuid), '{}') INTO v_opt_ids FROM jsonb_array_elements_text(it->'modifier_option_ids');
        FOR v_opt IN
          SELECT mo.id, mo.name, mo.price
          FROM public.modifier_options mo
          JOIN public.product_modifiers pm ON pm.modifier_group_id = mo.group_id
          WHERE pm.product_id = v_prod.id AND mo.id = ANY(v_opt_ids)
        LOOP
          v_mods := v_mods || jsonb_build_array(jsonb_build_object('id', v_opt.id, 'name', v_opt.name, 'price', v_opt.price));
          v_unit := v_unit + v_opt.price;
        END LOOP;
      END IF;

      v_items := v_items || jsonb_build_array(jsonb_build_object(
        'product_id', v_prod.id, 'variant_id', v_var.id, 'name', v_iname, 'variant_name', v_vname,
        'unit', v_unit, 'qty', v_qty, 'mods', v_mods
      ));
      v_subtotal := v_subtotal + (v_unit * v_qty);
    END IF;
  END LOOP;

  -- 6. Discounts
  IF (p ? 'discount') AND (p->>'discount' IS NOT NULL) THEN
    BEGIN v_discount := (p->>'discount')::int;
    EXCEPTION WHEN others THEN RAISE EXCEPTION 'Discount must be a valid number' USING ERRCODE = 'P0001'; END;
    IF v_discount < 0 THEN RAISE EXCEPTION 'Discount cannot be negative' USING ERRCODE = 'P0001'; END IF;
    IF v_discount > v_subtotal THEN RAISE EXCEPTION 'Discount cannot exceed order subtotal' USING ERRCODE = 'P0001'; END IF;
  END IF;

  v_final_total := (v_subtotal - v_discount) + v_fee;

  -- 7. Customer upsert
  IF v_phone <> '' THEN
    INSERT INTO public.customers (full_name, phone, email, address, area_id)
    VALUES (v_name, v_phone, v_email, v_address, v_area.id)
    ON CONFLICT (phone) DO UPDATE SET
      full_name = EXCLUDED.full_name,
      email = coalesce(EXCLUDED.email, customers.email),
      address = coalesce(EXCLUDED.address, customers.address),
      area_id = coalesce(EXCLUDED.area_id, customers.area_id)
    RETURNING id INTO v_customer_id;
  END IF;

  -- 8. Orders insert with shift_id snapshot
  INSERT INTO public.orders (
    idempotency_key, shift_id, source, order_type, status, customer_id, customer_name, customer_phone, customer_email,
    address, area_id, area_name, instructions, subtotal, delivery_fee, delivery_fee_confirmed,
    discount_amount, discount_reason, table_number, rider_name, total, created_by
  ) VALUES (
    v_key, v_shift_id, _source, v_type, _status, v_customer_id, v_name, v_phone, v_email,
    CASE WHEN v_type='delivery' THEN v_address END, v_area.id, v_area.name, v_instr,
    v_subtotal, v_fee, v_confirmed, v_discount, v_discount_reason, v_table_no, v_rider_name, v_final_total, auth.uid()
  )
  RETURNING id, order_number, tracking_token INTO v_order_id, v_order_number, v_token;

  FOR it IN SELECT * FROM jsonb_array_elements(v_items) LOOP
    INSERT INTO public.order_items (
      order_id, product_id, variant_id, deal_id, item_name, variant_name, unit_price, quantity, line_total, kot_printed, batch_no
    ) VALUES (
      v_order_id, nullif(it->>'product_id','')::uuid, nullif(it->>'variant_id','')::uuid, nullif(it->>'deal_id','')::uuid,
      it->>'name', it->>'variant_name', (it->>'unit')::int, (it->>'qty')::int, (it->>'unit')::int * (it->>'qty')::int, false, 1
    )
    RETURNING id INTO v_item_id;

    INSERT INTO public.order_item_modifiers (order_item_id, modifier_option_id, name, price)
    SELECT v_item_id, nullif(m->>'id','')::uuid, m->>'name', (m->>'price')::int FROM jsonb_array_elements(it->'mods') m;
  END LOOP;

  -- 9. Payments record with shift_id snapshot
  INSERT INTO public.payments (order_id, shift_id, method, amount, status)
  VALUES (v_order_id, v_shift_id, v_method, v_final_total, 'pending');

  INSERT INTO public.order_status_history (order_id, from_status, to_status, changed_by, note)
  VALUES (v_order_id, NULL, _status, auth.uid(), 'Order placed');

  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'order_number', v_order_number,
    'tracking_token', v_token,
    'subtotal', v_subtotal,
    'discount', v_discount,
    'total', v_final_total
  );
END;
$$;

REVOKE ALL ON FUNCTION public._create_order(jsonb, public.order_source, public.order_status) FROM PUBLIC, anon, authenticated;
