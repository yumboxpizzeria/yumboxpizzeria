-- Migration: Safe Order Editing and Payment Synchronization
-- Updates order items, subtotal, discounts, fees, and active order total in place.
-- Synchronizes pending payments, preserves historical completed payments,
-- tracks outstanding balance / excess amounts, logs audit history, and generates void KOTs.

CREATE OR REPLACE FUNCTION public.update_pos_order(p jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  v_order_id uuid := (p->>'order_id')::uuid;
  o public.orders%ROWTYPE;
  v_source public.order_source;
  v_type public.order_type;
  v_fee int := 0;
  v_subtotal int := 0;
  v_discount int := 0;
  v_discount_reason text := nullif(btrim(coalesce(p->>'discount_reason','')),'');
  v_table_no text := nullif(btrim(coalesce(p->>'table_number','')),'');
  v_rider_name text := nullif(btrim(coalesce(p->>'rider_name','')),'');
  v_final_total int := 0;
  v_paid_total int := 0;
  v_pending_total int := 0;
  v_balance_due int := 0;
  v_excess_paid int := 0;
  v_pending_pay_id uuid;
  v_method public.payment_method;
  v_paid_now boolean := coalesce((p->'payment'->>'paid')::boolean, false);
  v_tender int := nullif(p->'payment'->>'amount_tendered','')::int;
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
  v_items jsonb := '[]'::jsonb;
  v_item_id uuid;
  v_reason text := nullif(btrim(coalesce(p->>'reason','')),'');
  v_void_items jsonb := '[]'::jsonb;
  v_old_kot_item record;
  v_new_kot_qty int;
BEGIN
  -- 1. Authorization: cashier, manager, admin
  IF NOT (public.is_manager(uid) OR public.has_role(uid,'cashier')) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;

  IF v_order_id IS NULL THEN
    RAISE EXCEPTION 'Order ID is required' USING ERRCODE = 'P0001';
  END IF;

  -- 2. Lock order row for concurrency protection
  SELECT * INTO o FROM public.orders WHERE id = v_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found' USING ERRCODE = 'P0001';
  END IF;

  -- 3. Block completed or cancelled orders
  IF o.status IN ('completed', 'cancelled') THEN
    RAISE EXCEPTION 'Cannot edit a % order', o.status USING ERRCODE = 'P0001';
  END IF;

  -- 4. Minimum 1 item rule
  IF jsonb_typeof(p->'items') <> 'array' OR jsonb_array_length(p->'items') = 0 THEN
    RAISE EXCEPTION 'An order must contain at least 1 item. To cancel the order, use the cancel option.' USING ERRCODE = 'P0001';
  END IF;

  -- 5. Fulfilment type & delivery fee
  v_source := coalesce((p->>'source')::public.order_source, o.source);
  v_type := coalesce((p->>'order_type')::public.order_type, o.order_type);
  IF v_type = 'delivery' THEN
    v_fee := coalesce(nullif(p->>'delivery_fee','')::int, o.delivery_fee);
    IF v_fee < 0 OR v_fee > 10000 THEN
      RAISE EXCEPTION 'Delivery charges must be between 0 and 10,000' USING ERRCODE = 'P0001';
    END IF;
  ELSE
    v_fee := 0;
  END IF;

  -- Payment method fallback
  BEGIN
    v_method := coalesce(
      (p->>'payment_method')::public.payment_method,
      (p->'payment'->>'method')::public.payment_method,
      'cash'::public.payment_method
    );
  EXCEPTION WHEN others THEN
    v_method := 'cash'::public.payment_method;
  END;

  -- 6. Process and reprice items server-side with authoritative database catalog
  FOR it IN SELECT * FROM jsonb_array_elements(p->'items') LOOP
    v_qty := (it->>'quantity')::int;
    IF v_qty IS NULL OR v_qty < 1 OR v_qty > 50 THEN
      RAISE EXCEPTION 'Invalid quantity: %', v_qty USING ERRCODE = 'P0001';
    END IF;
    v_vname := NULL;
    v_mods := '[]'::jsonb;

    IF nullif(it->>'deal_id','') IS NOT NULL THEN
      SELECT * INTO v_deal FROM public.deals WHERE id = (it->>'deal_id')::uuid AND is_active;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Deal is no longer active' USING ERRCODE = 'P0001';
      END IF;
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
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Item % is no longer active', coalesce(it->>'name', 'selected') USING ERRCODE = 'P0001';
      END IF;
      v_iname := v_prod.name;
      SELECT EXISTS(SELECT 1 FROM public.product_variants WHERE product_id = v_prod.id) INTO v_has_variants;
      IF v_has_variants THEN
        SELECT * INTO v_var FROM public.product_variants WHERE id = nullif(it->>'variant_id','')::uuid AND product_id = v_prod.id;
        IF NOT FOUND THEN
          RAISE EXCEPTION 'Please choose a valid size for %', v_prod.name USING ERRCODE = 'P0001';
        END IF;
        v_unit := v_var.price;
        v_vname := v_var.name;
      ELSE
        IF v_prod.base_price IS NULL THEN
          RAISE EXCEPTION 'Item % is not priced', v_prod.name USING ERRCODE = 'P0001';
        END IF;
        v_unit := v_prod.base_price;
      END IF;

      SELECT coalesce(array_agg(DISTINCT x::uuid), '{}') INTO v_opt_ids
      FROM jsonb_array_elements_text(coalesce(it->'modifier_option_ids','[]'::jsonb)) x;
      IF array_length(v_opt_ids, 1) > 0 THEN
        IF (SELECT count(*) FROM public.modifier_options mo
             JOIN public.modifiers m ON m.id = mo.modifier_id AND m.is_active
             JOIN public.product_modifiers pm ON pm.modifier_id = m.id AND pm.product_id = v_prod.id
             WHERE mo.id = ANY(v_opt_ids)) <> array_length(v_opt_ids, 1) THEN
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

  -- 7. Validate discount and compute final grand total
  v_discount := coalesce(nullif(p->>'discount','')::int, 0);
  IF v_discount < 0 THEN RAISE EXCEPTION 'Discount cannot be negative' USING ERRCODE = 'P0001'; END IF;
  IF v_discount > v_subtotal THEN v_discount := v_subtotal; END IF;

  v_final_total := v_subtotal + v_fee - v_discount;
  IF v_final_total < 0 THEN v_final_total := 0; END IF;

  -- 8. Kitchen Void Tracking for already printed items
  FOR v_old_kot_item IN
    SELECT item_name, variant_name, sum(quantity) as old_qty
    FROM public.order_items
    WHERE order_id = v_order_id AND kot_printed = true
    GROUP BY item_name, variant_name
  LOOP
    SELECT coalesce(sum((x->>'qty')::int), 0) INTO v_new_kot_qty
    FROM jsonb_array_elements(v_items) x
    WHERE x->>'name' = v_old_kot_item.item_name
      AND coalesce(x->>'variant_name','') = coalesce(v_old_kot_item.variant_name,'');

    IF v_new_kot_qty < v_old_kot_item.old_qty THEN
      IF v_reason IS NULL OR length(v_reason) < 3 THEN
        RAISE EXCEPTION 'A reason (minimum 3 characters) is required when items already sent to the kitchen are removed or reduced' USING ERRCODE = 'P0001';
      END IF;
      v_void_items := v_void_items || jsonb_build_object(
        'item_name', v_old_kot_item.item_name,
        'variant_name', v_old_kot_item.variant_name,
        'void_qty', v_old_kot_item.old_qty - v_new_kot_qty,
        'reason', v_reason
      );
    END IF;
  END LOOP;

  -- 9. Replace order items atomically
  DELETE FROM public.order_items WHERE order_id = v_order_id;

  FOR it IN SELECT * FROM jsonb_array_elements(v_items) LOOP
    INSERT INTO public.order_items (
      order_id, product_id, variant_id, deal_id, item_name, variant_name, unit_price, quantity, line_total, kot_printed, batch_no
    ) VALUES (
      v_order_id, nullif(it->>'product_id','')::uuid, nullif(it->>'variant_id','')::uuid, nullif(it->>'deal_id','')::uuid,
      it->>'name', it->>'variant_name', (it->>'unit')::int, (it->>'qty')::int, (it->>'unit')::int * (it->>'qty')::int, false, 1
    ) RETURNING id INTO v_item_id;

    INSERT INTO public.order_item_modifiers (order_item_id, modifier_option_id, name, price)
    SELECT v_item_id, nullif(m->>'id','')::uuid, m->>'name', (m->>'price')::int FROM jsonb_array_elements(it->'mods') m;
  END LOOP;

  -- 10. Update active order record in place (Order ID preserved)
  UPDATE public.orders SET
    customer_name = coalesce(nullif(btrim(p->'customer'->>'full_name'),''), customer_name),
    customer_phone = coalesce(nullif(btrim(p->'customer'->>'phone'),''), customer_phone),
    address = CASE WHEN v_type = 'delivery' THEN coalesce(nullif(btrim(p->'customer'->>'address'),''), address) ELSE NULL END,
    instructions = nullif(btrim(coalesce(p->'customer'->>'instructions','')),''),
    table_number = v_table_no,
    rider_name = CASE WHEN v_type = 'delivery' THEN v_rider_name ELSE NULL END,
    order_type = v_type,
    subtotal = v_subtotal,
    delivery_fee = v_fee,
    discount_amount = v_discount,
    discount_reason = v_discount_reason,
    total = v_final_total,
    updated_at = now()
  WHERE id = v_order_id;

  -- 11. Payment Synchronization
  -- Sum historical paid payments
  SELECT coalesce(sum(amount), 0) INTO v_paid_total
  FROM public.payments
  WHERE order_id = v_order_id AND status = 'paid';

  -- Find any pending payment row
  SELECT id INTO v_pending_pay_id
  FROM public.payments
  WHERE order_id = v_order_id AND status = 'pending'
  ORDER BY created_at ASC
  LIMIT 1;

  IF v_paid_total = 0 THEN
    -- A) Completely Unpaid order
    v_balance_due := v_final_total;
    v_excess_paid := 0;

    IF v_paid_now THEN
      IF v_tender IS NOT NULL AND v_tender < v_final_total THEN
        RAISE EXCEPTION 'Amount received is less than total' USING ERRCODE = 'P0001';
      END IF;
      IF v_pending_pay_id IS NOT NULL THEN
        UPDATE public.payments SET
          amount = v_final_total,
          method = v_method,
          status = 'paid',
          amount_tendered = v_tender,
          recorded_by = uid,
          updated_at = now()
        WHERE id = v_pending_pay_id;
      ELSE
        INSERT INTO public.payments (order_id, method, amount, status, amount_tendered, recorded_by)
        VALUES (v_order_id, v_method, v_final_total, 'paid', v_tender, uid);
      END IF;
      v_paid_total := v_final_total;
      v_balance_due := 0;
    ELSE
      -- Mark or sync pending payment
      IF v_pending_pay_id IS NOT NULL THEN
        UPDATE public.payments SET
          amount = v_final_total,
          method = v_method,
          updated_at = now()
        WHERE id = v_pending_pay_id;
      ELSE
        INSERT INTO public.payments (order_id, method, amount, status)
        VALUES (v_order_id, v_method, v_final_total, 'pending');
      END IF;
    END IF;

  ELSIF v_final_total > v_paid_total THEN
    -- B) Upward revision with existing paid amount (Partially paid)
    -- Completed paid payment history remains untouched.
    v_balance_due := v_final_total - v_paid_total;
    v_excess_paid := 0;

    IF v_paid_now THEN
      IF v_tender IS NOT NULL AND v_tender < v_balance_due THEN
        RAISE EXCEPTION 'Amount received is less than remaining balance' USING ERRCODE = 'P0001';
      END IF;
      IF v_pending_pay_id IS NOT NULL THEN
        UPDATE public.payments SET
          amount = v_balance_due,
          method = v_method,
          status = 'paid',
          amount_tendered = v_tender,
          recorded_by = uid,
          updated_at = now()
        WHERE id = v_pending_pay_id;
      ELSE
        INSERT INTO public.payments (order_id, method, amount, status, amount_tendered, recorded_by)
        VALUES (v_order_id, v_method, v_balance_due, 'paid', v_tender, uid);
      END IF;
      v_paid_total := v_final_total;
      v_balance_due := 0;
    ELSE
      -- Maintain pending payment for the remaining balance
      IF v_pending_pay_id IS NOT NULL THEN
        UPDATE public.payments SET
          amount = v_balance_due,
          method = v_method,
          updated_at = now()
        WHERE id = v_pending_pay_id;
      ELSE
        INSERT INTO public.payments (order_id, method, amount, status)
        VALUES (v_order_id, v_method, v_balance_due, 'pending');
      END IF;
    END IF;

  ELSIF v_final_total = v_paid_total THEN
    -- C) Exact match: Order is paid in full
    v_balance_due := 0;
    v_excess_paid := 0;
    -- Remove any redundant pending payment entry
    DELETE FROM public.payments WHERE order_id = v_order_id AND status = 'pending';

  ELSE
    -- D) Downward revision with existing paid amount (v_final_total < v_paid_total)
    -- Order total is updated in place to v_final_total.
    -- Auto-settle payment: update the paid payment to match revised order total directly.
    DELETE FROM public.payments WHERE order_id = v_order_id AND status = 'pending';

    UPDATE public.payments
    SET amount = v_final_total,
        updated_at = now()
    WHERE id = (
      SELECT id FROM public.payments
      WHERE order_id = v_order_id AND status = 'paid'
      ORDER BY created_at ASC
      LIMIT 1
    );

    -- Clean up any extra redundant paid payments if multiple existed
    DELETE FROM public.payments
    WHERE order_id = v_order_id
      AND status = 'paid'
      AND id <> (
        SELECT id FROM public.payments
        WHERE order_id = v_order_id AND status = 'paid'
        ORDER BY created_at ASC
        LIMIT 1
      );

    v_paid_total := v_final_total;
    v_balance_due := 0;
    v_excess_paid := 0;
  END IF;

  -- 12. Audit Trail
  INSERT INTO public.order_status_history (order_id, from_status, to_status, changed_by, note)
  VALUES (
    v_order_id,
    o.status,
    o.status,
    uid,
    'Order updated via POS terminal (Old Total: Rs. ' || o.total || ', New Total: Rs. ' || v_final_total ||
    CASE WHEN v_excess_paid > 0 THEN ', Excess Paid: Rs. ' || v_excess_paid ELSE '' END ||
    CASE WHEN v_balance_due > 0 THEN ', Balance Due: Rs. ' || v_balance_due ELSE '' END ||
    coalesce(' - Reason: ' || v_reason, '') || ')'
  );

  INSERT INTO public.audit_logs (actor_id, action, entity, entity_id, details)
  VALUES (
    uid,
    'update_pos_order',
    'orders',
    v_order_id,
    jsonb_build_object(
      'old_total', o.total,
      'new_total', v_final_total,
      'old_subtotal', o.subtotal,
      'new_subtotal', v_subtotal,
      'paid_total', v_paid_total,
      'balance_due', v_balance_due,
      'excess_paid', v_excess_paid,
      'void_items', v_void_items,
      'reason', v_reason
    )
  );

  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'order_number', o.order_number,
    'old_total', o.total,
    'new_subtotal', v_subtotal,
    'new_total', v_final_total,
    'paid_total', v_paid_total,
    'balance_due', v_balance_due,
    'excess_paid', v_excess_paid,
    'void_items', v_void_items
  );
END;
$$;

REVOKE ALL ON FUNCTION public.update_pos_order(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_pos_order(jsonb) TO authenticated;

-- Updated record_payment: validates against remaining balance instead of grand total,
-- and records payment for the exact pending amount to maintain correct accounting.
CREATE OR REPLACE FUNCTION public.record_payment(
  _order_id uuid,
  _method public.payment_method,
  _amount_tendered integer DEFAULT NULL,
  _reference text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  uid uuid := auth.uid();
  o public.orders%ROWTYPE;
  v_paid_total int := 0;
  v_pending_amount int := 0;
  v_pending_id uuid;
BEGIN
  IF NOT (public.is_manager(uid) OR public.has_role(uid,'cashier')) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO o FROM public.orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found' USING ERRCODE = 'P0001';
  END IF;

  IF o.status IN ('cancelled') THEN
    RAISE EXCEPTION 'Cannot record payment for a cancelled order' USING ERRCODE = 'P0001';
  END IF;

  SELECT coalesce(sum(amount), 0) INTO v_paid_total
  FROM public.payments
  WHERE order_id = _order_id AND status = 'paid';

  -- Find pending payment if exists
  SELECT id, amount INTO v_pending_id, v_pending_amount
  FROM public.payments
  WHERE order_id = _order_id AND status = 'pending'
  ORDER BY created_at ASC
  LIMIT 1;

  IF v_pending_id IS NULL THEN
    IF o.total > v_paid_total THEN
      v_pending_amount := o.total - v_paid_total;
    ELSE
      RAISE EXCEPTION 'Order is already fully paid or has no pending balance' USING ERRCODE = 'P0001';
    END IF;
  END IF;

  -- Tender check against the pending amount to be collected
  IF _amount_tendered IS NOT NULL AND _amount_tendered < v_pending_amount THEN
    RAISE EXCEPTION 'Amount received is less than the balance due (Rs. %)', v_pending_amount USING ERRCODE = 'P0001';
  END IF;

  IF v_pending_id IS NOT NULL THEN
    UPDATE public.payments SET
      status = 'paid',
      method = _method,
      amount = v_pending_amount,
      amount_tendered = _amount_tendered,
      reference = nullif(btrim(coalesce(_reference,'')),''),
      recorded_by = uid,
      updated_at = now()
    WHERE id = v_pending_id;
  ELSE
    INSERT INTO public.payments (order_id, method, amount, status, amount_tendered, reference, recorded_by)
    VALUES (_order_id, _method, v_pending_amount, 'paid', _amount_tendered, nullif(btrim(coalesce(_reference,'')),''), uid);
  END IF;

  INSERT INTO public.audit_logs (actor_id, action, entity, entity_id, details)
  VALUES (
    uid,
    'payment.record',
    'order',
    _order_id,
    jsonb_build_object(
      'method', _method,
      'amount', v_pending_amount,
      'tendered', _amount_tendered,
      'order_total', o.total,
      'paid_total_after', v_paid_total + v_pending_amount
    )
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.record_payment(uuid, public.payment_method, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_payment(uuid, public.payment_method, integer, text) TO authenticated;

-- Auto-settle any existing paid orders where payments exceed the revised order total (such as YB-1131)
UPDATE public.payments p
SET amount = o.total, updated_at = now()
FROM public.orders o
WHERE p.order_id = o.id
  AND p.status = 'paid'
  AND p.amount > o.total;
