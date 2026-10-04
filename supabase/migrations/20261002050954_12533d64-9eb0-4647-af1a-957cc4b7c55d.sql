
-- Deals: sold-out flag
ALTER TABLE public.deals ADD COLUMN IF NOT EXISTS is_available boolean NOT NULL DEFAULT true;

-- Block sold-out deals/products at order time (in addition to existing checks)
CREATE OR REPLACE FUNCTION public.guard_order_item_availability()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.deal_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.deals WHERE id = NEW.deal_id AND is_active AND is_available) THEN
    RAISE EXCEPTION 'A deal in your cart is sold out' USING ERRCODE = 'P0001';
  END IF;
  IF NEW.variant_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.product_variants WHERE id = NEW.variant_id AND is_available) THEN
    RAISE EXCEPTION 'A size in your cart is sold out' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS order_items_availability ON public.order_items;
CREATE TRIGGER order_items_availability BEFORE INSERT ON public.order_items FOR EACH ROW EXECUTE FUNCTION public.guard_order_item_availability();

-- Sensible price checks
ALTER TABLE public.products ADD CONSTRAINT products_price_nonneg CHECK (base_price IS NULL OR base_price >= 0);
ALTER TABLE public.product_variants ADD CONSTRAINT variants_price_nonneg CHECK (price >= 0);
ALTER TABLE public.deals ADD CONSTRAINT deals_price_nonneg CHECK (price >= 0);
ALTER TABLE public.modifier_options ADD CONSTRAINT modopt_price_nonneg CHECK (price >= 0);
ALTER TABLE public.delivery_areas ADD CONSTRAINT areas_fee_nonneg CHECK (fee >= 0);

-- Generic audit trigger for admin-managed tables
CREATE OR REPLACE FUNCTION public.audit_changes()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid; v_old jsonb; v_new jsonb;
BEGIN
  v_old := CASE WHEN TG_OP IN ('UPDATE','DELETE') THEN to_jsonb(OLD) END;
  v_new := CASE WHEN TG_OP IN ('INSERT','UPDATE') THEN to_jsonb(NEW) END;
  IF TG_OP = 'UPDATE' AND (v_old - 'updated_at') = (v_new - 'updated_at') THEN RETURN NEW; END IF;
  BEGIN v_id := coalesce(v_new->>'id', v_old->>'id')::uuid; EXCEPTION WHEN others THEN v_id := NULL; END;
  INSERT INTO public.audit_logs(actor_id, action, entity, entity_id, details)
  VALUES (auth.uid(), lower(TG_OP), TG_TABLE_NAME, v_id, jsonb_build_object('old', v_old, 'new', v_new));
  RETURN coalesce(NEW, OLD);
END $$;
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['products','product_variants','deals','categories','delivery_areas','settings','modifier_options','user_roles'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS audit_%1$s ON public.%1$I', t);
    EXECUTE format('CREATE TRIGGER audit_%1$s AFTER INSERT OR UPDATE OR DELETE ON public.%1$I FOR EACH ROW EXECUTE FUNCTION public.audit_changes()', t);
  END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.audit_changes() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guard_order_item_availability() FROM PUBLIC, anon, authenticated;

-- Shifts
CREATE TABLE public.shifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  opened_by uuid NOT NULL,
  opened_at timestamptz NOT NULL DEFAULT now(),
  opening_cash integer NOT NULL CHECK (opening_cash >= 0),
  closed_by uuid,
  closed_at timestamptz,
  cash_sales integer,
  expected_cash integer,
  counted_cash integer,
  difference integer,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX one_open_shift ON public.shifts ((true)) WHERE closed_at IS NULL;
GRANT SELECT ON public.shifts TO authenticated;
GRANT ALL ON public.shifts TO service_role;
ALTER TABLE public.shifts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "cashier+ read shifts" ON public.shifts FOR SELECT TO authenticated
  USING (public.is_manager(auth.uid()) OR public.has_role(auth.uid(),'cashier'));

CREATE OR REPLACE FUNCTION public.shift_cash_sales(_since timestamptz)
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(sum(p.amount),0)::int FROM public.payments p JOIN public.orders o ON o.id = p.order_id
  WHERE p.method = 'cash' AND p.status = 'paid' AND o.status <> 'cancelled' AND p.updated_at >= _since
$$;
REVOKE ALL ON FUNCTION public.shift_cash_sales(timestamptz) FROM PUBLIC, anon;

CREATE OR REPLACE FUNCTION public.current_shift()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE s public.shifts%ROWTYPE; v_sales int;
BEGIN
  IF NOT (public.is_manager(auth.uid()) OR public.has_role(auth.uid(),'cashier')) THEN RAISE EXCEPTION 'Not allowed'; END IF;
  SELECT * INTO s FROM public.shifts WHERE closed_at IS NULL;
  IF NOT FOUND THEN RETURN NULL; END IF;
  v_sales := public.shift_cash_sales(s.opened_at);
  RETURN jsonb_build_object('id', s.id, 'opened_at', s.opened_at, 'opening_cash', s.opening_cash,
    'cash_sales', v_sales, 'expected_cash', s.opening_cash + v_sales,
    'opened_by', (SELECT email FROM auth.users WHERE id = s.opened_by));
END $$;

CREATE OR REPLACE FUNCTION public.open_shift(_opening_cash integer)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid;
BEGIN
  IF NOT (public.is_manager(auth.uid()) OR public.has_role(auth.uid(),'cashier')) THEN RAISE EXCEPTION 'Not allowed'; END IF;
  IF _opening_cash IS NULL OR _opening_cash < 0 OR _opening_cash > 10000000 THEN RAISE EXCEPTION 'Enter a valid opening cash amount' USING ERRCODE='P0001'; END IF;
  IF EXISTS (SELECT 1 FROM public.shifts WHERE closed_at IS NULL) THEN RAISE EXCEPTION 'A shift is already open' USING ERRCODE='P0001'; END IF;
  INSERT INTO public.shifts(opened_by, opening_cash) VALUES (auth.uid(), _opening_cash) RETURNING id INTO v_id;
  INSERT INTO public.audit_logs(actor_id, action, entity, entity_id, details) VALUES (auth.uid(),'open','shifts',v_id, jsonb_build_object('opening_cash',_opening_cash));
  RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION public.close_shift(_shift_id uuid, _counted_cash integer, _note text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s public.shifts%ROWTYPE; v_sales int; v_exp int;
BEGIN
  IF NOT (public.is_manager(auth.uid()) OR public.has_role(auth.uid(),'cashier')) THEN RAISE EXCEPTION 'Not allowed'; END IF;
  IF _counted_cash IS NULL OR _counted_cash < 0 OR _counted_cash > 10000000 THEN RAISE EXCEPTION 'Enter a valid counted cash amount' USING ERRCODE='P0001'; END IF;
  SELECT * INTO s FROM public.shifts WHERE id = _shift_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Shift not found' USING ERRCODE='P0001'; END IF;
  IF s.closed_at IS NOT NULL THEN RAISE EXCEPTION 'This shift is already closed' USING ERRCODE='P0001'; END IF;
  v_sales := public.shift_cash_sales(s.opened_at); v_exp := s.opening_cash + v_sales;
  UPDATE public.shifts SET closed_at = now(), closed_by = auth.uid(), cash_sales = v_sales, expected_cash = v_exp,
    counted_cash = _counted_cash, difference = _counted_cash - v_exp, note = nullif(btrim(left(coalesce(_note,''),300)),'')
  WHERE id = _shift_id;
  INSERT INTO public.audit_logs(actor_id, action, entity, entity_id, details) VALUES (auth.uid(),'close','shifts',_shift_id,
    jsonb_build_object('cash_sales',v_sales,'expected_cash',v_exp,'counted_cash',_counted_cash,'difference',_counted_cash - v_exp));
  RETURN jsonb_build_object('cash_sales',v_sales,'expected_cash',v_exp,'counted_cash',_counted_cash,'difference',_counted_cash - v_exp);
END $$;
REVOKE ALL ON FUNCTION public.current_shift() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.open_shift(integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.close_shift(uuid,integer,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_shift(), public.open_shift(integer), public.close_shift(uuid,integer,text) TO authenticated;

-- Staff management (admin only)
CREATE OR REPLACE FUNCTION public.admin_list_staff()
RETURNS TABLE(user_id uuid, email text, full_name text, created_at timestamptz, roles text[])
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Not allowed'; END IF;
  RETURN QUERY SELECT u.id, u.email::text, pr.full_name, u.created_at,
    coalesce(array_agg(r.role::text ORDER BY r.role) FILTER (WHERE r.role IS NOT NULL), '{}')
  FROM auth.users u LEFT JOIN public.profiles pr ON pr.id = u.id LEFT JOIN public.user_roles r ON r.user_id = u.id
  GROUP BY u.id, u.email, pr.full_name, u.created_at ORDER BY u.created_at;
END $$;

CREATE OR REPLACE FUNCTION public.admin_set_role(_user_id uuid, _role app_role, _grant boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Not allowed'; END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = _user_id) THEN RAISE EXCEPTION 'User not found' USING ERRCODE='P0001'; END IF;
  IF _grant THEN
    INSERT INTO public.user_roles(user_id, role) VALUES (_user_id, _role) ON CONFLICT DO NOTHING;
  ELSE
    IF _role = 'admin' AND _user_id = auth.uid() THEN RAISE EXCEPTION 'You cannot remove your own admin role' USING ERRCODE='P0001'; END IF;
    DELETE FROM public.user_roles WHERE user_id = _user_id AND role = _role;
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.admin_list_staff() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_set_role(uuid, app_role, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_staff(), public.admin_set_role(uuid, app_role, boolean) TO authenticated;

-- Sales report (manager+). Revenue = paid payments on non-cancelled orders placed in range.
CREATE OR REPLACE FUNCTION public.sales_report(_from timestamptz, _to timestamptz)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE r jsonb;
BEGIN
  IF NOT public.is_manager(auth.uid()) THEN RAISE EXCEPTION 'Not allowed'; END IF;
  WITH o AS (SELECT * FROM public.orders WHERE created_at >= _from AND created_at < _to),
  pay AS (SELECT p.method, p.amount FROM public.payments p JOIN o ON o.id = p.order_id WHERE p.status = 'paid' AND o.status <> 'cancelled')
  SELECT jsonb_build_object(
    'revenue', (SELECT coalesce(sum(amount),0) FROM pay),
    'orders', (SELECT count(*) FROM o WHERE status <> 'cancelled'),
    'paid_orders', (SELECT count(DISTINCT p.order_id) FROM public.payments p JOIN o ON o.id=p.order_id WHERE p.status='paid' AND o.status<>'cancelled'),
    'unpaid_total', (SELECT coalesce(sum(o.total),0) FROM o WHERE status <> 'cancelled' AND NOT EXISTS (SELECT 1 FROM public.payments p WHERE p.order_id=o.id AND p.status='paid')),
    'by_method', (SELECT coalesce(jsonb_object_agg(method, s),'{}') FROM (SELECT method::text, sum(amount) s FROM pay GROUP BY method) x),
    'by_source', (SELECT coalesce(jsonb_object_agg(src, c),'{}') FROM (SELECT CASE source WHEN 'online' THEN 'website' WHEN 'pos' THEN 'walk_in' ELSE source::text END src, count(*) c FROM o WHERE status<>'cancelled' GROUP BY 1) x),
    'by_type', (SELECT coalesce(jsonb_object_agg(order_type::text, c),'{}') FROM (SELECT order_type, count(*) c FROM o WHERE status<>'cancelled' GROUP BY 1) x),
    'by_status', (SELECT coalesce(jsonb_object_agg(status::text, c),'{}') FROM (SELECT status, count(*) c FROM o GROUP BY 1) x)
  ) INTO r;
  RETURN r;
END $$;
REVOKE ALL ON FUNCTION public.sales_report(timestamptz, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sales_report(timestamptz, timestamptz) TO authenticated;
