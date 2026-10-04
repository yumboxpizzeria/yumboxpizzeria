-- 1. Only one open shift at a time
CREATE UNIQUE INDEX IF NOT EXISTS shifts_one_open_idx ON public.shifts ((true)) WHERE closed_at IS NULL;

CREATE OR REPLACE FUNCTION public.open_shift(_opening_cash integer)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_id uuid;
BEGIN
  IF NOT (public.is_manager(auth.uid()) OR public.has_role(auth.uid(),'cashier')) THEN RAISE EXCEPTION 'Not allowed'; END IF;
  IF _opening_cash IS NULL OR _opening_cash < 0 OR _opening_cash > 10000000 THEN RAISE EXCEPTION 'Enter a valid opening cash amount' USING ERRCODE='P0001'; END IF;
  IF EXISTS (SELECT 1 FROM public.shifts WHERE closed_at IS NULL) THEN RAISE EXCEPTION 'A shift is already open' USING ERRCODE='P0001'; END IF;
  BEGIN
    INSERT INTO public.shifts(opened_by, opening_cash) VALUES (auth.uid(), _opening_cash) RETURNING id INTO v_id;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'A shift is already open' USING ERRCODE='P0001';
  END;
  INSERT INTO public.audit_logs(actor_id, action, entity, entity_id, details) VALUES (auth.uid(),'open','shifts',v_id, jsonb_build_object('opening_cash',_opening_cash));
  RETURN v_id;
END $function$;

-- 2. Light anti-abuse limit on pending website orders per phone
CREATE OR REPLACE FUNCTION public.place_order(p jsonb)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE r jsonb; v_phone text;
BEGIN
  IF coalesce(p->>'order_type','') NOT IN ('delivery','collection') THEN RAISE EXCEPTION 'Please choose delivery or collection' USING ERRCODE = 'P0001'; END IF;
  v_phone := regexp_replace(coalesce(p->'customer'->>'phone',''), '[\s-]', '', 'g');
  IF v_phone ~ '^\+92' THEN v_phone := '0' || substr(v_phone, 4); END IF;
  IF nullif(p->>'idempotency_key','') IS NULL OR NOT EXISTS (SELECT 1 FROM public.orders WHERE idempotency_key = p->>'idempotency_key') THEN
    IF (SELECT count(*) FROM public.orders WHERE customer_phone = v_phone AND source = 'website' AND status = 'pending'
          AND created_at > now() - interval '2 hours') >= 3 THEN
      RAISE EXCEPTION 'You already have orders waiting for confirmation. Please wait for the restaurant to confirm them, or call us.' USING ERRCODE = 'P0001';
    END IF;
  END IF;
  r := public._create_order(p, 'website', 'pending');
  RETURN r - 'order_id';
END; $function$;

-- 3. Cash bounds
ALTER TABLE public.payments ADD CONSTRAINT payments_amount_tendered_range CHECK (amount_tendered IS NULL OR (amount_tendered >= 0 AND amount_tendered <= 10000000));
ALTER TABLE public.shifts ADD CONSTRAINT shifts_counted_cash_range CHECK (counted_cash IS NULL OR (counted_cash >= 0 AND counted_cash <= 10000000));

-- 4. Customer name / phone validity
ALTER TABLE public.customers ADD CONSTRAINT customers_full_name_valid CHECK (length(btrim(full_name)) BETWEEN 2 AND 100);
ALTER TABLE public.customers ADD CONSTRAINT customers_phone_valid CHECK (phone ~ '^03[0-9]{9}$');

-- 7. Trigger helper not callable by API users
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;

-- 6. Kitchen least privilege: full order rows only for admin/manager/cashier
DROP POLICY IF EXISTS "staff read orders" ON public.orders;
CREATE POLICY "cashier+ read orders" ON public.orders FOR SELECT TO authenticated
  USING (public.is_manager(auth.uid()) OR public.has_role(auth.uid(),'cashier'));
DROP POLICY IF EXISTS "staff read order items" ON public.order_items;
CREATE POLICY "cashier+ read order items" ON public.order_items FOR SELECT TO authenticated
  USING (public.is_manager(auth.uid()) OR public.has_role(auth.uid(),'cashier'));
DROP POLICY IF EXISTS "staff read item mods" ON public.order_item_modifiers;
CREATE POLICY "cashier+ read item mods" ON public.order_item_modifiers FOR SELECT TO authenticated
  USING (public.is_manager(auth.uid()) OR public.has_role(auth.uid(),'cashier'));
DROP POLICY IF EXISTS "staff read history" ON public.order_status_history;
CREATE POLICY "cashier+ read history" ON public.order_status_history FOR SELECT TO authenticated
  USING (public.is_manager(auth.uid()) OR public.has_role(auth.uid(),'cashier'));

CREATE OR REPLACE FUNCTION public.kitchen_queue()
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501'; END IF;
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object(
      'id', o.id, 'order_number', o.order_number, 'source', o.source, 'order_type', o.order_type, 'status', o.status,
      'area_name', o.area_name, 'instructions', o.instructions, 'created_at', o.created_at,
      'order_items', coalesce((SELECT jsonb_agg(jsonb_build_object('item_name', i.item_name, 'variant_name', i.variant_name, 'quantity', i.quantity,
          'order_item_modifiers', (SELECT coalesce(jsonb_agg(jsonb_build_object('name', m.name)), '[]'::jsonb) FROM public.order_item_modifiers m WHERE m.order_item_id = i.id))
        ORDER BY i.created_at) FROM public.order_items i WHERE i.order_id = o.id), '[]'::jsonb)
    ) ORDER BY o.created_at DESC)
    FROM (SELECT * FROM public.orders WHERE status NOT IN ('completed','cancelled') OR created_at >= now() - interval '24 hours'
          ORDER BY created_at DESC LIMIT 200) o), '[]'::jsonb);
END $function$;
REVOKE EXECUTE ON FUNCTION public.kitchen_queue() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kitchen_queue() TO authenticated;