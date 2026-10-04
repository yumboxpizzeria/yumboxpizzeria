ALTER TABLE public.orders ALTER COLUMN source SET DEFAULT 'website'::public.order_source;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS amount_tendered integer;

CREATE OR REPLACE FUNCTION public._create_order(p jsonb, _source public.order_source, _status public.order_status)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  v_name text := btrim(coalesce(p->'customer'->>'full_name',''));
  v_phone text := regexp_replace(coalesce(p->'customer'->>'phone',''), '[\s-]', '', 'g');
  v_email text := nullif(btrim(coalesce(p->'customer'->>'email','')),'');
  v_address text := nullif(btrim(coalesce(p->'customer'->>'address','')),'');
  v_instr text := nullif(btrim(coalesce(p->'customer'->>'instructions','')),'');
  v_type public.order_type; v_method public.payment_method;
  v_key text := nullif(p->>'idempotency_key','');
  v_area public.delivery_areas%ROWTYPE; v_existing public.orders%ROWTYPE;
  v_customer_id uuid; v_order_id uuid; v_order_number text; v_token uuid;
  v_subtotal int := 0; v_fee int := 0;
  it jsonb; v_qty int; v_unit int; v_item_id uuid; v_iname text; v_vname text;
  v_prod public.products%ROWTYPE; v_var public.product_variants%ROWTYPE; v_deal public.deals%ROWTYPE;
  v_opt record; v_opt_ids uuid[]; v_has_variants boolean; v_mods jsonb; v_items jsonb := '[]'::jsonb;
BEGIN
  IF v_key IS NOT NULL THEN
    SELECT * INTO v_existing FROM public.orders WHERE idempotency_key = v_key;
    IF FOUND THEN RETURN jsonb_build_object('order_id', v_existing.id, 'order_number', v_existing.order_number, 'tracking_token', v_existing.tracking_token, 'total', v_existing.total); END IF;
  END IF;
  BEGIN
    v_type := (p->>'order_type')::public.order_type;
    v_method := (p->>'payment_method')::public.payment_method;
  EXCEPTION WHEN others THEN RAISE EXCEPTION 'Invalid order type or payment method' USING ERRCODE = 'P0001'; END;
  IF v_type IS NULL OR v_method IS NULL THEN RAISE EXCEPTION 'Invalid order type or payment method' USING ERRCODE = 'P0001'; END IF;

  IF v_phone ~ '^\+92' THEN v_phone := '0' || substr(v_phone, 4); END IF;
  IF v_type = 'walk_in' THEN
    IF v_name = '' THEN v_name := 'Walk-in Customer'; END IF;
    IF v_phone <> '' AND v_phone !~ '^03[0-9]{9}$' THEN RAISE EXCEPTION 'Please enter a valid mobile number (e.g. 0321-2719719)' USING ERRCODE = 'P0001'; END IF;
  ELSE
    IF v_phone !~ '^03[0-9]{9}$' THEN RAISE EXCEPTION 'Please enter a valid mobile number (e.g. 0321-2719719)' USING ERRCODE = 'P0001'; END IF;
  END IF;
  IF length(v_name) < 2 OR length(v_name) > 100 THEN RAISE EXCEPTION 'Please enter your full name' USING ERRCODE = 'P0001'; END IF;
  IF v_email IS NOT NULL AND (length(v_email) > 255 OR v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') THEN RAISE EXCEPTION 'Please enter a valid email' USING ERRCODE = 'P0001'; END IF;
  IF length(coalesce(v_instr,'')) > 500 OR length(coalesce(v_address,'')) > 300 THEN RAISE EXCEPTION 'Text is too long' USING ERRCODE = 'P0001'; END IF;

  IF v_type = 'delivery' THEN
    IF v_address IS NULL OR length(v_address) < 5 THEN RAISE EXCEPTION 'Please enter your delivery address' USING ERRCODE = 'P0001'; END IF;
    SELECT * INTO v_area FROM public.delivery_areas WHERE id = nullif(p->'customer'->>'area_id','')::uuid AND is_active;
    IF NOT FOUND THEN RAISE EXCEPTION 'Please choose a delivery area' USING ERRCODE = 'P0001'; END IF;
    v_fee := v_area.fee;
  END IF;

  IF jsonb_typeof(p->'items') <> 'array' OR jsonb_array_length(p->'items') = 0 THEN RAISE EXCEPTION 'Your cart is empty' USING ERRCODE = 'P0001'; END IF;
  IF jsonb_array_length(p->'items') > 50 THEN RAISE EXCEPTION 'Too many items' USING ERRCODE = 'P0001'; END IF;

  FOR it IN SELECT * FROM jsonb_array_elements(p->'items') LOOP
    v_qty := (it->>'quantity')::int;
    IF v_qty IS NULL OR v_qty < 1 OR v_qty > 50 THEN RAISE EXCEPTION 'Invalid quantity' USING ERRCODE = 'P0001'; END IF;
    v_vname := NULL; v_mods := '[]'::jsonb;
    IF nullif(it->>'deal_id','') IS NOT NULL THEN
      SELECT * INTO v_deal FROM public.deals WHERE id = (it->>'deal_id')::uuid AND is_active;
      IF NOT FOUND THEN RAISE EXCEPTION 'A deal in your cart is no longer available' USING ERRCODE = 'P0001'; END IF;
      v_unit := v_deal.price; v_iname := v_deal.name;
    ELSE
      SELECT * INTO v_prod FROM public.products WHERE id = (it->>'product_id')::uuid AND is_active;
      IF NOT FOUND OR NOT v_prod.is_available THEN RAISE EXCEPTION 'An item in your cart is no longer available' USING ERRCODE = 'P0001'; END IF;
      v_iname := v_prod.name;
      SELECT EXISTS(SELECT 1 FROM public.product_variants WHERE product_id = v_prod.id) INTO v_has_variants;
      IF v_has_variants THEN
        SELECT * INTO v_var FROM public.product_variants WHERE id = nullif(it->>'variant_id','')::uuid AND product_id = v_prod.id AND is_available;
        IF NOT FOUND THEN RAISE EXCEPTION 'Please choose a valid size for %', v_prod.name USING ERRCODE = 'P0001'; END IF;
        v_unit := v_var.price; v_vname := v_var.name;
      ELSE
        IF v_prod.base_price IS NULL THEN RAISE EXCEPTION 'Item not priced' USING ERRCODE = 'P0001'; END IF;
        v_unit := v_prod.base_price;
      END IF;
      SELECT coalesce(array_agg(DISTINCT x::uuid), '{}') INTO v_opt_ids FROM jsonb_array_elements_text(coalesce(it->'modifier_option_ids','[]'::jsonb)) x;
      IF array_length(v_opt_ids,1) > 0 THEN
        IF (SELECT count(*) FROM public.modifier_options mo
             JOIN public.modifiers m ON m.id = mo.modifier_id AND m.is_active
             JOIN public.product_modifiers pm ON pm.modifier_id = m.id AND pm.product_id = v_prod.id
             WHERE mo.id = ANY(v_opt_ids) AND mo.is_available) <> array_length(v_opt_ids,1) THEN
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
      'variant_id', CASE WHEN v_vname IS NOT NULL THEN v_var.id END,
      'deal_id', nullif(it->>'deal_id',''),
      'name', v_iname, 'variant_name', v_vname, 'unit', v_unit, 'qty', v_qty, 'mods', v_mods);
  END LOOP;

  IF v_phone <> '' THEN
    INSERT INTO public.customers (full_name, phone, email, address, area_id)
    VALUES (v_name, v_phone, v_email, v_address, v_area.id)
    ON CONFLICT (phone) DO UPDATE SET full_name = EXCLUDED.full_name,
      email = coalesce(EXCLUDED.email, customers.email),
      address = coalesce(EXCLUDED.address, customers.address),
      area_id = coalesce(EXCLUDED.area_id, customers.area_id)
    RETURNING id INTO v_customer_id;
  END IF;

  INSERT INTO public.orders (idempotency_key, source, order_type, status, customer_id, customer_name, customer_phone, customer_email,
    address, area_id, area_name, instructions, subtotal, delivery_fee, total, created_by)
  VALUES (v_key, _source, v_type, _status, v_customer_id, v_name, v_phone, v_email,
    CASE WHEN v_type='delivery' THEN v_address END, v_area.id, v_area.name, v_instr, v_subtotal, v_fee, v_subtotal + v_fee, auth.uid())
  RETURNING id, order_number, tracking_token INTO v_order_id, v_order_number, v_token;

  FOR it IN SELECT * FROM jsonb_array_elements(v_items) LOOP
    INSERT INTO public.order_items (order_id, product_id, variant_id, deal_id, item_name, variant_name, unit_price, quantity, line_total)
    VALUES (v_order_id, nullif(it->>'product_id','')::uuid, nullif(it->>'variant_id','')::uuid, nullif(it->>'deal_id','')::uuid,
      it->>'name', it->>'variant_name', (it->>'unit')::int, (it->>'qty')::int, (it->>'unit')::int * (it->>'qty')::int)
    RETURNING id INTO v_item_id;
    INSERT INTO public.order_item_modifiers (order_item_id, modifier_option_id, name, price)
    SELECT v_item_id, (m->>'id')::uuid, m->>'name', (m->>'price')::int FROM jsonb_array_elements(it->'mods') m;
  END LOOP;

  INSERT INTO public.payments (order_id, method, amount, status) VALUES (v_order_id, v_method, v_subtotal + v_fee, 'pending');
  INSERT INTO public.order_status_history (order_id, from_status, to_status, changed_by, note) VALUES (v_order_id, NULL, _status, auth.uid(), 'Order placed');

  RETURN jsonb_build_object('order_id', v_order_id, 'order_number', v_order_number, 'tracking_token', v_token, 'total', v_subtotal + v_fee);
END; $function$;
REVOKE ALL ON FUNCTION public._create_order(jsonb, public.order_source, public.order_status) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.place_order(p jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE r jsonb;
BEGIN
  IF coalesce(p->>'order_type','') NOT IN ('delivery','collection') THEN RAISE EXCEPTION 'Please choose delivery or collection' USING ERRCODE = 'P0001'; END IF;
  r := public._create_order(p, 'website', 'pending');
  RETURN r - 'order_id';
END; $function$;

CREATE OR REPLACE FUNCTION public.pos_place_order(p jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE uid uuid := auth.uid(); v_source public.order_source; r jsonb; v_tender int;
BEGIN
  IF NOT (public.is_manager(uid) OR public.has_role(uid,'cashier')) THEN RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501'; END IF;
  IF p->>'source' = 'walk_in' THEN
    v_source := 'walk_in';
    IF p->>'order_type' <> 'walk_in' THEN RAISE EXCEPTION 'Walk-in orders must be walk-in type' USING ERRCODE = 'P0001'; END IF;
  ELSIF p->>'source' = 'phone' THEN
    v_source := 'phone';
    IF coalesce(p->>'order_type','') NOT IN ('delivery','collection') THEN RAISE EXCEPTION 'Phone orders must be delivery or collection' USING ERRCODE = 'P0001'; END IF;
  ELSE RAISE EXCEPTION 'Invalid order source' USING ERRCODE = 'P0001'; END IF;
  r := public._create_order(p, v_source, 'accepted');
  IF coalesce((p->'payment'->>'paid')::boolean, false) THEN
    v_tender := nullif(p->'payment'->>'amount_tendered','')::int;
    IF v_tender IS NOT NULL AND v_tender < (r->>'total')::int THEN RAISE EXCEPTION 'Amount received is less than the total' USING ERRCODE = 'P0001'; END IF;
    UPDATE public.payments SET status = 'paid', recorded_by = uid, amount_tendered = v_tender,
      reference = nullif(btrim(coalesce(p->'payment'->>'reference','')),'')
      WHERE order_id = (r->>'order_id')::uuid AND status = 'pending';
  END IF;
  RETURN r;
END; $function$;
REVOKE ALL ON FUNCTION public.pos_place_order(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pos_place_order(jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.record_payment(_order_id uuid, _method public.payment_method, _amount_tendered integer DEFAULT NULL, _reference text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE uid uuid := auth.uid(); o public.orders%ROWTYPE;
BEGIN
  IF NOT (public.is_manager(uid) OR public.has_role(uid,'cashier')) THEN RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501'; END IF;
  SELECT * INTO o FROM public.orders WHERE id = _order_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF o.status = 'cancelled' THEN RAISE EXCEPTION 'Order is cancelled'; END IF;
  IF _amount_tendered IS NOT NULL AND _amount_tendered < o.total THEN RAISE EXCEPTION 'Amount received is less than the total'; END IF;
  UPDATE public.payments SET status = 'paid', method = _method, amount = o.total, amount_tendered = _amount_tendered,
    reference = nullif(btrim(coalesce(_reference,'')),''), recorded_by = uid
    WHERE order_id = _order_id AND status = 'pending';
  IF NOT FOUND THEN RAISE EXCEPTION 'No pending payment for this order'; END IF;
  INSERT INTO public.audit_logs (actor_id, action, entity, entity_id, details)
  VALUES (uid, 'payment.record', 'order', _order_id, jsonb_build_object('method', _method, 'amount', o.total, 'tendered', _amount_tendered));
END; $function$;
REVOKE ALL ON FUNCTION public.record_payment(uuid, public.payment_method, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_payment(uuid, public.payment_method, integer, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.update_order_status(_order_id uuid, _status order_status, _note text DEFAULT NULL::text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE o public.orders%ROWTYPE; uid uuid := auth.uid(); v_next public.order_status;
BEGIN
  IF NOT public.is_staff(uid) THEN RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501'; END IF;
  SELECT * INTO o FROM public.orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF o.status IN ('completed','cancelled') THEN RAISE EXCEPTION 'Order is already closed'; END IF;
  IF _status = 'cancelled' THEN
    IF NOT (public.is_manager(uid) OR public.has_role(uid,'cashier')) THEN RAISE EXCEPTION 'Not allowed to cancel' USING ERRCODE = '42501'; END IF;
    IF coalesce(btrim(_note),'') = '' THEN RAISE EXCEPTION 'A cancellation reason is required'; END IF;
  ELSE
    v_next := CASE o.status
      WHEN 'pending' THEN 'accepted'
      WHEN 'accepted' THEN 'preparing'
      WHEN 'preparing' THEN 'ready'
      WHEN 'ready' THEN CASE WHEN o.order_type = 'delivery' THEN 'out_for_delivery' ELSE 'completed' END
      WHEN 'out_for_delivery' THEN 'completed'
    END::public.order_status;
    IF _status IS DISTINCT FROM v_next THEN RAISE EXCEPTION 'Invalid status change from % to %', o.status, _status; END IF;
    IF public.has_role(uid,'kitchen') AND NOT (public.is_manager(uid) OR public.has_role(uid,'cashier')) AND _status NOT IN ('preparing','ready') THEN
      RAISE EXCEPTION 'Kitchen can only mark preparing or ready' USING ERRCODE = '42501';
    END IF;
  END IF;
  UPDATE public.orders SET status = _status, cancel_reason = CASE WHEN _status='cancelled' THEN _note ELSE cancel_reason END WHERE id = _order_id;
  INSERT INTO public.order_status_history (order_id, from_status, to_status, changed_by, note) VALUES (_order_id, o.status, _status, uid, _note);
  IF _status = 'cancelled' THEN
    UPDATE public.payments SET status = 'void' WHERE order_id = _order_id AND status = 'pending';
    INSERT INTO public.audit_logs (actor_id, action, entity, entity_id, details) VALUES (uid, 'order.cancel', 'order', _order_id, jsonb_build_object('reason', _note, 'from', o.status));
  END IF;
END; $function$;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;