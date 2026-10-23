-- =====================================================================
-- Migration: 20261023170000_pos_ordering_enhancements.sql
-- Description: Additive schema enhancements for:
--   1. Discount support with financial integrity
--   2. Running bills / open tables (table_number, kot_printed, batch_no)
--   3. Configurable deal options & flavours snapshotting
--   4. Item-wise sales reporting RPC
--   5. Incremental KOT dispatch and bill addition RPC
-- =====================================================================

-- 1. Additive columns on public.orders
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS discount_amount integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS discount_reason text NULL,
  ADD COLUMN IF NOT EXISTS table_number text NULL;

ALTER TABLE public.orders
  DROP CONSTRAINT IF EXISTS orders_discount_non_negative,
  ADD CONSTRAINT orders_discount_non_negative CHECK (discount_amount >= 0);

-- 2. Additive columns on public.order_items for running bills & KOT dispatch
ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS kot_printed boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS batch_no integer NOT NULL DEFAULT 1;

-- 3. Replace _create_order to support discounts, table numbers, and deal options
CREATE OR REPLACE FUNCTION public._create_order(p jsonb, _source public.order_source, _status public.order_status)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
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

  BEGIN
    v_type := (p->>'order_type')::public.order_type;
    v_method := (p->>'payment_method')::public.payment_method;
  EXCEPTION WHEN others THEN
    RAISE EXCEPTION 'Invalid order type or payment method' USING ERRCODE = 'P0001';
  END;
  IF v_type IS NULL OR v_method IS NULL THEN
    RAISE EXCEPTION 'Invalid order type or payment method' USING ERRCODE = 'P0001';
  END IF;

  IF v_phone ~ '^\+92' THEN v_phone := '0' || substr(v_phone, 4); END IF;
  IF v_type = 'walk_in' THEN
    IF v_name = '' THEN v_name := 'Walk-in Customer'; END IF;
    IF v_phone <> '' AND v_phone !~ '^03[0-9]{9}$' THEN
      RAISE EXCEPTION 'Please enter a valid mobile number (e.g. 0321-2719719)' USING ERRCODE = 'P0001';
    END IF;
  ELSE
    IF v_phone !~ '^03[0-9]{9}$' THEN
      RAISE EXCEPTION 'Please enter a valid mobile number (e.g. 0321-2719719)' USING ERRCODE = 'P0001';
    END IF;
  END IF;
  IF length(v_name) < 2 OR length(v_name) > 100 THEN RAISE EXCEPTION 'Please enter your full name' USING ERRCODE = 'P0001'; END IF;
  IF v_email IS NOT NULL AND (length(v_email) > 255 OR v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') THEN RAISE EXCEPTION 'Please enter a valid email' USING ERRCODE = 'P0001'; END IF;
  IF length(coalesce(v_instr,'')) > 500 OR length(coalesce(v_address,'')) > 300 THEN RAISE EXCEPTION 'Text is too long' USING ERRCODE = 'P0001'; END IF;

  IF v_type = 'delivery' THEN
    IF v_address IS NULL OR length(v_address) < 5 THEN RAISE EXCEPTION 'Please enter your delivery address' USING ERRCODE = 'P0001'; END IF;
    SELECT * INTO v_area FROM public.delivery_areas WHERE id = nullif(p->'customer'->>'area_id','')::uuid AND is_active;
    IF _source = 'website' THEN
      IF FOUND THEN v_fee := v_area.fee; ELSE v_fee := 0; v_confirmed := false; END IF;
    ELSE
      v_fee := coalesce(nullif(p->>'_manual_fee','')::int, 0);
      IF v_fee < 0 OR v_fee > 10000 THEN RAISE EXCEPTION 'Invalid delivery charges' USING ERRCODE = 'P0001'; END IF;
    END IF;
  END IF;

  IF jsonb_typeof(p->'items') <> 'array' OR jsonb_array_length(p->'items') = 0 THEN RAISE EXCEPTION 'Your cart is empty' USING ERRCODE = 'P0001'; END IF;
  IF jsonb_array_length(p->'items') > 50 THEN RAISE EXCEPTION 'Too many items' USING ERRCODE = 'P0001'; END IF;

  FOR it IN SELECT * FROM jsonb_array_elements(p->'items') LOOP
    v_qty := (it->>'quantity')::int;
    IF v_qty IS NULL OR v_qty < 1 OR v_qty > 50 THEN RAISE EXCEPTION 'Invalid quantity' USING ERRCODE = 'P0001'; END IF;
    v_vname := NULL;
    v_mods := '[]'::jsonb;

    IF nullif(it->>'deal_id','') IS NOT NULL THEN
      SELECT * INTO v_deal FROM public.deals WHERE id = (it->>'deal_id')::uuid AND is_active;
      IF NOT FOUND THEN RAISE EXCEPTION 'A deal in your cart is no longer active' USING ERRCODE = 'P0001'; END IF;
      v_unit := v_deal.price;
      v_iname := v_deal.name;
      v_vname := nullif(btrim(coalesce(it->>'variant_name','')),'');

      -- Support custom deal options (e.g. flavours, included drinks)
      IF it->'deal_options' IS NOT NULL AND jsonb_typeof(it->'deal_options') = 'array' THEN
        FOR v_opt IN SELECT * FROM jsonb_to_recordset(it->'deal_options') AS x(name text, price int) LOOP
          IF coalesce(v_opt.name, '') <> '' THEN
            v_mods := v_mods || jsonb_build_object('id', NULL, 'name', v_opt.name, 'price', coalesce(v_opt.price, 0));
          END IF;
        END LOOP;
      END IF;
    ELSE
      SELECT * INTO v_prod FROM public.products WHERE id = (it->>'product_id')::uuid AND is_active;
      IF NOT FOUND THEN RAISE EXCEPTION 'An item in your cart is no longer active' USING ERRCODE = 'P0001'; END IF;
      v_iname := v_prod.name;
      SELECT EXISTS(SELECT 1 FROM public.product_variants WHERE product_id = v_prod.id) INTO v_has_variants;
      IF v_has_variants THEN
        SELECT * INTO v_var FROM public.product_variants WHERE id = nullif(it->>'variant_id','')::uuid AND product_id = v_prod.id;
        IF NOT FOUND THEN RAISE EXCEPTION 'Please choose a valid size for %', v_prod.name USING ERRCODE = 'P0001'; END IF;
        v_unit := v_var.price;
        v_vname := v_var.name;
      ELSE
        IF v_prod.base_price IS NULL THEN RAISE EXCEPTION 'Item not priced' USING ERRCODE = 'P0001'; END IF;
        v_unit := v_prod.base_price;
      END IF;

      SELECT coalesce(array_agg(DISTINCT x::uuid), '{}') INTO v_opt_ids
      FROM jsonb_array_elements_text(coalesce(it->'modifier_option_ids','[]'::jsonb)) x;
      IF array_length(v_opt_ids,1) > 0 THEN
        IF (SELECT count(*) FROM public.modifier_options mo
             JOIN public.modifiers m ON m.id = mo.modifier_id AND m.is_active
             JOIN public.product_modifiers pm ON pm.modifier_id = m.id AND pm.product_id = v_prod.id
             WHERE mo.id = ANY(v_opt_ids)) <> array_length(v_opt_ids,1) THEN
          RAISE EXCEPTION 'Invalid extras selected for %', v_prod.name USING ERRCODE = 'P0001';
        END IF;
        FOR v_opt IN SELECT id, name, price FROM public.modifier_options WHERE id = ANY(v_opt_ids) LOOP
          v_unit := v_unit + v_opt.price;
          v_mods := v_mods || jsonb_build_object('id', v_opt.id, 'name', v_opt.name, 'price', v_opt.price);
        END LOOP;
      END IF;
    END IF;

    v_subtotal := v_subtotal + v_unit * v_qty;
    v_items := v_items || jsonb_build_object(
      'product_id', CASE WHEN nullif(it->>'deal_id','') IS NOT NULL THEN NULL ELSE v_prod.id END,
      'variant_id', CASE WHEN v_vname IS NOT NULL AND nullif(it->>'deal_id','') IS NULL THEN v_var.id ELSE NULL END,
      'deal_id', nullif(it->>'deal_id',''),
      'name', v_iname,
      'variant_name', v_vname,
      'unit', v_unit,
      'qty', v_qty,
      'mods', v_mods
    );
  END LOOP;

  -- Validate and calculate discount
  v_discount := coalesce(nullif(p->>'discount','')::int, 0);
  IF v_discount < 0 THEN
    RAISE EXCEPTION 'Discount cannot be negative' USING ERRCODE = 'P0001';
  END IF;
  IF v_discount > v_subtotal THEN
    RAISE EXCEPTION 'Discount cannot exceed food subtotal' USING ERRCODE = 'P0001';
  END IF;

  v_final_total := v_subtotal + v_fee - v_discount;
  IF v_final_total < 0 THEN
    v_final_total := 0;
  END IF;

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

  INSERT INTO public.orders (
    idempotency_key, source, order_type, status, customer_id, customer_name, customer_phone, customer_email,
    address, area_id, area_name, instructions, subtotal, delivery_fee, delivery_fee_confirmed,
    discount_amount, discount_reason, table_number, rider_name, total, created_by
  ) VALUES (
    v_key, _source, v_type, _status, v_customer_id, v_name, v_phone, v_email,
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

  INSERT INTO public.payments (order_id, method, amount, status) VALUES (v_order_id, v_method, v_final_total, 'pending');
  INSERT INTO public.order_status_history (order_id, from_status, to_status, changed_by, note) VALUES (v_order_id, NULL, _status, auth.uid(), 'Order placed');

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

-- 4. Update pos_place_order
CREATE OR REPLACE FUNCTION public.pos_place_order(p jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  v_source public.order_source;
  r jsonb;
  v_tender int;
  v_fee int;
  v_area public.delivery_areas%ROWTYPE;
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
  END IF;

  r := public._create_order(p || jsonb_build_object('_manual_fee', v_fee), v_source, 'accepted');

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
END $$;
REVOKE ALL ON FUNCTION public.pos_place_order(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pos_place_order(jsonb) TO authenticated;

-- 5. RPC to add running items to an existing open bill
CREATE OR REPLACE FUNCTION public.add_items_to_order(p jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  v_order_id uuid := (p->>'order_id')::uuid;
  o public.orders%ROWTYPE;
  v_batch int;
  it jsonb;
  v_qty int;
  v_unit int;
  v_iname text;
  v_vname text;
  v_prod public.products%ROWTYPE;
  v_var public.product_variants%ROWTYPE;
  v_deal public.deals%ROWTYPE;
  v_opt record;
  v_opt_ids uuid[];
  v_has_variants boolean;
  v_mods jsonb;
  v_added_subtotal int := 0;
  v_item_id uuid;
  v_new_items jsonb := '[]'::jsonb;
BEGIN
  IF NOT (public.is_manager(uid) OR public.has_role(uid,'cashier')) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO o FROM public.orders WHERE id = v_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found' USING ERRCODE = 'P0001'; END IF;
  IF o.status IN ('completed', 'cancelled') THEN
    RAISE EXCEPTION 'Cannot add items to a % order', o.status USING ERRCODE = 'P0001';
  END IF;

  IF jsonb_typeof(p->'items') <> 'array' OR jsonb_array_length(p->'items') = 0 THEN
    RAISE EXCEPTION 'No items provided' USING ERRCODE = 'P0001';
  END IF;

  SELECT coalesce(max(batch_no), 1) + 1 INTO v_batch FROM public.order_items WHERE order_id = v_order_id;

  FOR it IN SELECT * FROM jsonb_array_elements(p->'items') LOOP
    v_qty := (it->>'quantity')::int;
    IF v_qty IS NULL OR v_qty < 1 OR v_qty > 50 THEN RAISE EXCEPTION 'Invalid quantity' USING ERRCODE = 'P0001'; END IF;
    v_vname := NULL;
    v_mods := '[]'::jsonb;

    IF nullif(it->>'deal_id','') IS NOT NULL THEN
      SELECT * INTO v_deal FROM public.deals WHERE id = (it->>'deal_id')::uuid AND is_active;
      IF NOT FOUND THEN RAISE EXCEPTION 'Deal no longer active' USING ERRCODE = 'P0001'; END IF;
      v_unit := v_deal.price;
      v_iname := v_deal.name;
      v_vname := nullif(btrim(coalesce(it->>'variant_name','')),'');

      IF it->'deal_options' IS NOT NULL AND jsonb_typeof(it->'deal_options') = 'array' THEN
        FOR v_opt IN SELECT * FROM jsonb_to_recordset(it->'deal_options') AS x(name text, price int) LOOP
          IF coalesce(v_opt.name, '') <> '' THEN
            v_mods := v_mods || jsonb_build_object('id', NULL, 'name', v_opt.name, 'price', coalesce(v_opt.price, 0));
          END IF;
        END LOOP;
      END IF;
    ELSE
      SELECT * INTO v_prod FROM public.products WHERE id = (it->>'product_id')::uuid AND is_active;
      IF NOT FOUND THEN RAISE EXCEPTION 'Item no longer active' USING ERRCODE = 'P0001'; END IF;
      v_iname := v_prod.name;
      SELECT EXISTS(SELECT 1 FROM public.product_variants WHERE product_id = v_prod.id) INTO v_has_variants;
      IF v_has_variants THEN
        SELECT * INTO v_var FROM public.product_variants WHERE id = nullif(it->>'variant_id','')::uuid AND product_id = v_prod.id;
        IF NOT FOUND THEN RAISE EXCEPTION 'Please choose a valid size for %', v_prod.name USING ERRCODE = 'P0001'; END IF;
        v_unit := v_var.price;
        v_vname := v_var.name;
      ELSE
        IF v_prod.base_price IS NULL THEN RAISE EXCEPTION 'Item not priced' USING ERRCODE = 'P0001'; END IF;
        v_unit := v_prod.base_price;
      END IF;

      SELECT coalesce(array_agg(DISTINCT x::uuid), '{}') INTO v_opt_ids
      FROM jsonb_array_elements_text(coalesce(it->'modifier_option_ids','[]'::jsonb)) x;
      IF array_length(v_opt_ids,1) > 0 THEN
        IF (SELECT count(*) FROM public.modifier_options mo
             JOIN public.modifiers m ON m.id = mo.modifier_id AND m.is_active
             JOIN public.product_modifiers pm ON pm.modifier_id = m.id AND pm.product_id = v_prod.id
             WHERE mo.id = ANY(v_opt_ids)) <> array_length(v_opt_ids,1) THEN
          RAISE EXCEPTION 'Invalid extras selected for %', v_prod.name USING ERRCODE = 'P0001';
        END IF;
        FOR v_opt IN SELECT id, name, price FROM public.modifier_options WHERE id = ANY(v_opt_ids) LOOP
          v_unit := v_unit + v_opt.price;
          v_mods := v_mods || jsonb_build_object('id', v_opt.id, 'name', v_opt.name, 'price', v_opt.price);
        END LOOP;
      END IF;
    END IF;

    v_added_subtotal := v_added_subtotal + v_unit * v_qty;

    INSERT INTO public.order_items (
      order_id, product_id, variant_id, deal_id, item_name, variant_name, unit_price, quantity, line_total, kot_printed, batch_no
    ) VALUES (
      v_order_id, nullif(it->>'product_id','')::uuid, nullif(it->>'variant_id','')::uuid, nullif(it->>'deal_id','')::uuid,
      v_iname, v_vname, v_unit, v_qty, v_unit * v_qty, false, v_batch
    )
    RETURNING id INTO v_item_id;

    INSERT INTO public.order_item_modifiers (order_item_id, modifier_option_id, name, price)
    SELECT v_item_id, nullif(m->>'id','')::uuid, m->>'name', (m->>'price')::int FROM jsonb_array_elements(v_mods) m;

    v_new_items := v_new_items || jsonb_build_object(
      'id', v_item_id,
      'name', v_iname,
      'variant_name', v_vname,
      'quantity', v_qty,
      'line_total', v_unit * v_qty,
      'batch_no', v_batch
    );
  END LOOP;

  UPDATE public.orders SET
    subtotal = subtotal + v_added_subtotal,
    total = total + v_added_subtotal,
    updated_at = now()
  WHERE id = v_order_id;

  UPDATE public.payments SET
    amount = amount + v_added_subtotal,
    updated_at = now()
  WHERE order_id = v_order_id AND status = 'pending';

  INSERT INTO public.order_status_history (order_id, from_status, to_status, changed_by, note)
  VALUES (v_order_id, o.status, o.status, uid, 'Added running items in batch #' || v_batch);

  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'batch_no', v_batch,
    'added_subtotal', v_added_subtotal,
    'new_total', o.total + v_added_subtotal,
    'items', v_new_items
  );
END;
$$;
REVOKE ALL ON FUNCTION public.add_items_to_order(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_items_to_order(jsonb) TO authenticated;

-- 6. Mark KOT dispatched items as printed
CREATE OR REPLACE FUNCTION public.mark_kot_printed(_order_id uuid, _batch_no integer DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (public.is_manager(auth.uid()) OR public.has_role(auth.uid(),'cashier') OR public.is_staff(auth.uid())) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;

  UPDATE public.order_items SET kot_printed = true
  WHERE order_id = _order_id AND (_batch_no IS NULL OR batch_no = _batch_no);
END;
$$;
REVOKE ALL ON FUNCTION public.mark_kot_printed(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_kot_printed(uuid, integer) TO authenticated;

-- 7. Update sales_report with discount sum & gross sales
CREATE OR REPLACE FUNCTION public.sales_report(_from timestamptz, _to timestamptz)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  r jsonb;
  v_df date := (_from AT TIME ZONE 'Asia/Karachi')::date;
  v_dt date := (_to AT TIME ZONE 'Asia/Karachi')::date;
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
    'discounts', (SELECT coalesce(sum(o.discount_amount),0) FROM o WHERE status <> 'cancelled'),
    'gross_sales', (SELECT coalesce(sum(o.subtotal),0) FROM o WHERE status <> 'cancelled'),
    'expenses', (SELECT coalesce(sum(amount),0) FROM ex),
    'expenses_by_category', (SELECT coalesce(jsonb_object_agg(category::text, s),'{}') FROM (SELECT category, sum(amount) s FROM ex GROUP BY 1) x),
    'by_method', (SELECT coalesce(jsonb_object_agg(method, s),'{}') FROM (SELECT method::text, sum(amount) s FROM pay GROUP BY method) x),
    'by_source', (SELECT coalesce(jsonb_object_agg(src, c),'{}') FROM (SELECT CASE source WHEN 'online' THEN 'website' WHEN 'pos' THEN 'walk_in' ELSE source::text END src, count(*) c FROM o WHERE status<>'cancelled' GROUP BY 1) x),
    'by_type', (SELECT coalesce(jsonb_object_agg(order_type::text, c),'{}') FROM (SELECT order_type, count(*) c FROM o WHERE status<>'cancelled' GROUP BY 1) x),
    'by_status', (SELECT coalesce(jsonb_object_agg(status::text, c),'{}') FROM (SELECT status, count(*) c FROM o GROUP BY 1) x)
  ) INTO r;
  RETURN r || jsonb_build_object('net', (r->>'revenue')::int - (r->>'expenses')::int);
END $$;

-- 8. Item-wise sales reporting RPC
CREATE OR REPLACE FUNCTION public.item_sales_report(_from timestamptz, _to timestamptz)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_manager(auth.uid()) THEN RAISE EXCEPTION 'Not allowed'; END IF;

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
END $$;
REVOKE ALL ON FUNCTION public.item_sales_report(timestamptz, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.item_sales_report(timestamptz, timestamptz) TO authenticated;

-- 9. Assign or update rider on an order
CREATE OR REPLACE FUNCTION public.assign_rider(_order_id uuid, _rider_name text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (public.is_manager(auth.uid()) OR public.has_role(auth.uid(),'cashier') OR public.is_staff(auth.uid())) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;

  UPDATE public.orders
  SET rider_name = nullif(btrim(_rider_name), ''),
      updated_at = now()
  WHERE id = _order_id;
END;
$$;
REVOKE ALL ON FUNCTION public.assign_rider(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assign_rider(uuid, text) TO authenticated;

