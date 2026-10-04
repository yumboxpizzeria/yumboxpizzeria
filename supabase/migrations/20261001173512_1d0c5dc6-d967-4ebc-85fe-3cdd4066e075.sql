-- ===== Utilities =====
CREATE OR REPLACE FUNCTION public.set_updated_at() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

-- ===== Roles =====
CREATE TYPE public.app_role AS ENUM ('admin','manager','cashier','kitchen');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY,
  full_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
CREATE OR REPLACE FUNCTION public.is_staff(_user_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id)
$$;
CREATE OR REPLACE FUNCTION public.is_manager(_user_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role IN ('admin','manager'))
$$;

CREATE POLICY "own profile read" ON public.profiles FOR SELECT TO authenticated USING (id = auth.uid() OR public.is_manager(auth.uid()));
CREATE POLICY "own profile update" ON public.profiles FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());
CREATE POLICY "read own roles" ON public.user_roles FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin'));

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name) VALUES (NEW.id, NEW.raw_user_meta_data->>'full_name') ON CONFLICT DO NOTHING;
  RETURN NEW;
END; $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ===== Menu =====
CREATE TABLE public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  icon text,
  sort_order int NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.categories(id),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  description text,
  image_url text,
  base_price int CHECK (base_price IS NULL OR base_price >= 0),
  is_available boolean NOT NULL DEFAULT true,
  is_active boolean NOT NULL DEFAULT true,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_products_category ON public.products(category_id);
CREATE TABLE public.product_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  name text NOT NULL,
  price int NOT NULL CHECK (price >= 0),
  sort_order int NOT NULL DEFAULT 0,
  is_available boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, name)
);
CREATE INDEX idx_variants_product ON public.product_variants(product_id);
CREATE TABLE public.modifiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  max_select int NOT NULL DEFAULT 10 CHECK (max_select >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.modifier_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  modifier_id uuid NOT NULL REFERENCES public.modifiers(id) ON DELETE CASCADE,
  name text NOT NULL,
  price int NOT NULL DEFAULT 0 CHECK (price >= 0),
  sort_order int NOT NULL DEFAULT 0,
  is_available boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (modifier_id, name)
);
CREATE TABLE public.product_modifiers (
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  modifier_id uuid NOT NULL REFERENCES public.modifiers(id) ON DELETE CASCADE,
  PRIMARY KEY (product_id, modifier_id)
);
CREATE TABLE public.deals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  description text NOT NULL,
  price int NOT NULL CHECK (price >= 0),
  image_url text,
  is_active boolean NOT NULL DEFAULT true,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.delivery_areas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  fee int NOT NULL DEFAULT 0 CHECK (fee >= 0),
  is_active boolean NOT NULL DEFAULT true,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  is_public boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['categories','products','product_variants','modifiers','modifier_options','product_modifiers','deals','delivery_areas','settings'] LOOP
    EXECUTE format('GRANT SELECT ON public.%I TO anon, authenticated', t);
    EXECUTE format('GRANT INSERT, UPDATE, DELETE ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY "managers manage %s" ON public.%I FOR ALL TO authenticated USING (public.is_manager(auth.uid())) WITH CHECK (public.is_manager(auth.uid()))', t, t);
    IF t NOT IN ('product_modifiers','settings') THEN
      EXECUTE format('CREATE TRIGGER trg_%s_updated BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at()', t, t);
    END IF;
  END LOOP;
END $$;
CREATE TRIGGER trg_settings_updated BEFORE UPDATE ON public.settings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "public read categories" ON public.categories FOR SELECT TO anon, authenticated USING (is_active OR public.is_staff(auth.uid()));
CREATE POLICY "public read products" ON public.products FOR SELECT TO anon, authenticated USING (is_active OR public.is_staff(auth.uid()));
CREATE POLICY "public read variants" ON public.product_variants FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "public read modifiers" ON public.modifiers FOR SELECT TO anon, authenticated USING (is_active OR public.is_staff(auth.uid()));
CREATE POLICY "public read modifier options" ON public.modifier_options FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "public read product modifiers" ON public.product_modifiers FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "public read deals" ON public.deals FOR SELECT TO anon, authenticated USING (is_active OR public.is_staff(auth.uid()));
CREATE POLICY "public read areas" ON public.delivery_areas FOR SELECT TO anon, authenticated USING (is_active OR public.is_staff(auth.uid()));
CREATE POLICY "public read settings" ON public.settings FOR SELECT TO anon, authenticated USING (is_public OR public.is_staff(auth.uid()));

-- ===== Customers & Orders =====
CREATE TYPE public.order_status AS ENUM ('pending','preparing','ready','out_for_delivery','completed','cancelled');
CREATE TYPE public.order_type AS ENUM ('delivery','collection');
CREATE TYPE public.payment_method AS ENUM ('cash','jazzcash','easypaisa','card');
CREATE TYPE public.payment_status AS ENUM ('pending','paid','refunded','void');
CREATE TYPE public.order_source AS ENUM ('online','pos');

CREATE TABLE public.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  phone text NOT NULL UNIQUE,
  email text,
  address text,
  area_id uuid REFERENCES public.delivery_areas(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE SEQUENCE public.order_number_seq START 1001;
CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE DEFAULT ('YB-' || nextval('public.order_number_seq')),
  tracking_token uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  idempotency_key text UNIQUE,
  source public.order_source NOT NULL DEFAULT 'online',
  order_type public.order_type NOT NULL,
  status public.order_status NOT NULL DEFAULT 'pending',
  customer_id uuid REFERENCES public.customers(id),
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  customer_email text,
  address text,
  area_id uuid REFERENCES public.delivery_areas(id),
  area_name text,
  instructions text,
  rider_name text,
  subtotal int NOT NULL CHECK (subtotal >= 0),
  delivery_fee int NOT NULL DEFAULT 0 CHECK (delivery_fee >= 0),
  total int NOT NULL CHECK (total >= 0),
  cancel_reason text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_orders_status ON public.orders(status);
CREATE INDEX idx_orders_created ON public.orders(created_at DESC);
CREATE INDEX idx_orders_phone ON public.orders(customer_phone);
CREATE TABLE public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products(id),
  variant_id uuid REFERENCES public.product_variants(id),
  deal_id uuid REFERENCES public.deals(id),
  item_name text NOT NULL,
  variant_name text,
  unit_price int NOT NULL CHECK (unit_price >= 0),
  quantity int NOT NULL CHECK (quantity > 0 AND quantity <= 50),
  line_total int NOT NULL CHECK (line_total >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((product_id IS NOT NULL) <> (deal_id IS NOT NULL))
);
CREATE INDEX idx_order_items_order ON public.order_items(order_id);
CREATE TABLE public.order_item_modifiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_item_id uuid NOT NULL REFERENCES public.order_items(id) ON DELETE CASCADE,
  modifier_option_id uuid REFERENCES public.modifier_options(id),
  name text NOT NULL,
  price int NOT NULL CHECK (price >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_oim_item ON public.order_item_modifiers(order_item_id);
CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  method public.payment_method NOT NULL,
  amount int NOT NULL CHECK (amount >= 0),
  status public.payment_status NOT NULL DEFAULT 'pending',
  reference text,
  recorded_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_payments_order ON public.payments(order_id);
CREATE TABLE public.order_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  from_status public.order_status,
  to_status public.order_status NOT NULL,
  changed_by uuid,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_osh_order ON public.order_status_history(order_id);
CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid,
  action text NOT NULL,
  entity text NOT NULL,
  entity_id uuid,
  details jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_audit_created ON public.audit_logs(created_at DESC);

GRANT SELECT, INSERT, UPDATE ON public.customers, public.orders, public.order_items, public.order_item_modifiers, public.payments TO authenticated;
GRANT SELECT ON public.order_status_history, public.audit_logs TO authenticated;
GRANT ALL ON public.customers, public.orders, public.order_items, public.order_item_modifiers, public.payments, public.order_status_history, public.audit_logs TO service_role;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_item_modifiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "staff read customers" ON public.customers FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'manager') OR public.has_role(auth.uid(),'cashier'));
CREATE POLICY "cashier+ update customers" ON public.customers FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'manager') OR public.has_role(auth.uid(),'cashier'));
CREATE POLICY "staff read orders" ON public.orders FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "staff read order items" ON public.order_items FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "staff read item mods" ON public.order_item_modifiers FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "cashier+ read payments" ON public.payments FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'manager') OR public.has_role(auth.uid(),'cashier'));
CREATE POLICY "staff read history" ON public.order_status_history FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "admin read audit" ON public.audit_logs FOR SELECT TO authenticated USING (public.is_manager(auth.uid()));

CREATE TRIGGER trg_customers_updated BEFORE UPDATE ON public.customers FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_orders_updated BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_payments_updated BEFORE UPDATE ON public.payments FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ===== Place order (server-side pricing, single transaction) =====
CREATE OR REPLACE FUNCTION public.place_order(p jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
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
  it jsonb; v_qty int; v_unit int; v_item_id uuid; v_iname text; v_vname text;
  v_prod public.products%ROWTYPE; v_var public.product_variants%ROWTYPE; v_deal public.deals%ROWTYPE;
  v_opt record; v_opt_ids uuid[]; v_has_variants boolean; v_mods jsonb;
  v_items jsonb := '[]'::jsonb;
BEGIN
  IF v_key IS NOT NULL THEN
    SELECT * INTO v_existing FROM public.orders WHERE idempotency_key = v_key;
    IF FOUND THEN RETURN jsonb_build_object('order_number', v_existing.order_number, 'tracking_token', v_existing.tracking_token, 'total', v_existing.total); END IF;
  END IF;

  IF length(v_name) < 2 OR length(v_name) > 100 THEN RAISE EXCEPTION 'Please enter your full name' USING ERRCODE = 'P0001'; END IF;
  IF v_phone ~ '^\+92' THEN v_phone := '0' || substr(v_phone, 4); END IF;
  IF v_phone !~ '^03[0-9]{9}$' THEN RAISE EXCEPTION 'Please enter a valid mobile number (e.g. 0321-2719719)' USING ERRCODE = 'P0001'; END IF;
  IF v_email IS NOT NULL AND (length(v_email) > 255 OR v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') THEN RAISE EXCEPTION 'Please enter a valid email' USING ERRCODE = 'P0001'; END IF;
  IF length(coalesce(v_instr,'')) > 500 OR length(coalesce(v_address,'')) > 300 THEN RAISE EXCEPTION 'Text is too long' USING ERRCODE = 'P0001'; END IF;
  BEGIN
    v_type := (p->>'order_type')::public.order_type;
    v_method := (p->>'payment_method')::public.payment_method;
  EXCEPTION WHEN others THEN RAISE EXCEPTION 'Invalid order type or payment method' USING ERRCODE = 'P0001'; END;
  IF v_type IS NULL OR v_method IS NULL THEN RAISE EXCEPTION 'Invalid order type or payment method' USING ERRCODE = 'P0001'; END IF;

  IF v_type = 'delivery' THEN
    IF v_address IS NULL OR length(v_address) < 5 THEN RAISE EXCEPTION 'Please enter your delivery address' USING ERRCODE = 'P0001'; END IF;
    SELECT * INTO v_area FROM public.delivery_areas WHERE id = (p->'customer'->>'area_id')::uuid AND is_active;
    IF NOT FOUND THEN RAISE EXCEPTION 'Please choose a delivery area' USING ERRCODE = 'P0001'; END IF;
    v_fee := v_area.fee;
  END IF;

  IF jsonb_typeof(p->'items') <> 'array' OR jsonb_array_length(p->'items') = 0 THEN RAISE EXCEPTION 'Your cart is empty' USING ERRCODE = 'P0001'; END IF;
  IF jsonb_array_length(p->'items') > 50 THEN RAISE EXCEPTION 'Too many items' USING ERRCODE = 'P0001'; END IF;

  -- Validate & price every line first
  FOR it IN SELECT * FROM jsonb_array_elements(p->'items') LOOP
    v_qty := (it->>'quantity')::int;
    IF v_qty IS NULL OR v_qty < 1 OR v_qty > 50 THEN RAISE EXCEPTION 'Invalid quantity' USING ERRCODE = 'P0001'; END IF;
    v_vname := NULL; v_mods := '[]'::jsonb;
    IF it ? 'deal_id' AND nullif(it->>'deal_id','') IS NOT NULL THEN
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
      'product_id', CASE WHEN it ? 'deal_id' AND nullif(it->>'deal_id','') IS NOT NULL THEN NULL ELSE v_prod.id END,
      'variant_id', CASE WHEN v_vname IS NOT NULL THEN v_var.id END,
      'deal_id', nullif(it->>'deal_id',''),
      'name', v_iname, 'variant_name', v_vname, 'unit', v_unit, 'qty', v_qty, 'mods', v_mods);
  END LOOP;

  INSERT INTO public.customers (full_name, phone, email, address, area_id)
  VALUES (v_name, v_phone, v_email, v_address, v_area.id)
  ON CONFLICT (phone) DO UPDATE SET full_name = EXCLUDED.full_name,
    email = coalesce(EXCLUDED.email, customers.email),
    address = coalesce(EXCLUDED.address, customers.address),
    area_id = coalesce(EXCLUDED.area_id, customers.area_id)
  RETURNING id INTO v_customer_id;

  INSERT INTO public.orders (idempotency_key, source, order_type, customer_id, customer_name, customer_phone, customer_email,
    address, area_id, area_name, instructions, subtotal, delivery_fee, total, created_by)
  VALUES (v_key, CASE WHEN public.is_staff(auth.uid()) AND p->>'source' = 'pos' THEN 'pos'::public.order_source ELSE 'online' END,
    v_type, v_customer_id, v_name, v_phone, v_email,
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
  INSERT INTO public.order_status_history (order_id, from_status, to_status, changed_by, note) VALUES (v_order_id, NULL, 'pending', auth.uid(), 'Order placed');

  RETURN jsonb_build_object('order_number', v_order_number, 'tracking_token', v_token, 'total', v_subtotal + v_fee);
END; $$;
REVOKE ALL ON FUNCTION public.place_order(jsonb) FROM public;
GRANT EXECUTE ON FUNCTION public.place_order(jsonb) TO anon, authenticated;

-- ===== Tracking (guest access only with order number + phone, or private token) =====
CREATE OR REPLACE FUNCTION public.order_summary(_order_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'order_number', o.order_number, 'status', o.status, 'order_type', o.order_type,
    'customer_name', o.customer_name, 'area_name', o.area_name,
    'subtotal', o.subtotal, 'delivery_fee', o.delivery_fee, 'total', o.total,
    'created_at', o.created_at, 'updated_at', o.updated_at,
    'payment_method', (SELECT method FROM public.payments WHERE order_id = o.id ORDER BY created_at LIMIT 1),
    'items', coalesce((SELECT jsonb_agg(jsonb_build_object('name', i.item_name, 'variant', i.variant_name, 'quantity', i.quantity, 'line_total', i.line_total,
       'modifiers', (SELECT coalesce(jsonb_agg(m.name), '[]'::jsonb) FROM public.order_item_modifiers m WHERE m.order_item_id = i.id)) ORDER BY i.created_at)
       FROM public.order_items i WHERE i.order_id = o.id), '[]'::jsonb)
  ) FROM public.orders o WHERE o.id = _order_id
$$;
REVOKE ALL ON FUNCTION public.order_summary(uuid) FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_order_by_token(_token uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.order_summary(id) FROM public.orders WHERE tracking_token = _token
$$;
CREATE OR REPLACE FUNCTION public.track_order(_order_number text, _phone text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.order_summary(id) FROM public.orders
  WHERE upper(order_number) = upper(btrim(_order_number))
    AND customer_phone = (CASE WHEN regexp_replace(_phone, '[\s-]', '', 'g') ~ '^\+92' THEN '0' || substr(regexp_replace(_phone, '[\s-]', '', 'g'), 4) ELSE regexp_replace(_phone, '[\s-]', '', 'g') END)
$$;
REVOKE ALL ON FUNCTION public.get_order_by_token(uuid) FROM public;
REVOKE ALL ON FUNCTION public.track_order(text, text) FROM public;
GRANT EXECUTE ON FUNCTION public.get_order_by_token(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.track_order(text, text) TO anon, authenticated;

-- ===== Staff status changes (role + transition checked in DB) =====
CREATE OR REPLACE FUNCTION public.update_order_status(_order_id uuid, _status public.order_status, _note text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o public.orders%ROWTYPE; uid uuid := auth.uid();
BEGIN
  IF NOT public.is_staff(uid) THEN RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501'; END IF;
  SELECT * INTO o FROM public.orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF o.status IN ('completed','cancelled') THEN RAISE EXCEPTION 'Order is already closed'; END IF;
  IF _status = 'cancelled' THEN
    IF NOT (public.is_manager(uid) OR public.has_role(uid,'cashier')) THEN RAISE EXCEPTION 'Not allowed to cancel' USING ERRCODE = '42501'; END IF;
    IF coalesce(btrim(_note),'') = '' THEN RAISE EXCEPTION 'A cancellation reason is required'; END IF;
  ELSIF public.has_role(uid,'kitchen') AND NOT (public.is_manager(uid) OR public.has_role(uid,'cashier')) THEN
    IF _status NOT IN ('preparing','ready') THEN RAISE EXCEPTION 'Kitchen can only mark preparing or ready' USING ERRCODE = '42501'; END IF;
  END IF;
  IF _status = 'out_for_delivery' AND o.order_type <> 'delivery' THEN RAISE EXCEPTION 'Collection orders cannot go out for delivery'; END IF;
  UPDATE public.orders SET status = _status, cancel_reason = CASE WHEN _status='cancelled' THEN _note ELSE cancel_reason END WHERE id = _order_id;
  INSERT INTO public.order_status_history (order_id, from_status, to_status, changed_by, note) VALUES (_order_id, o.status, _status, uid, _note);
  IF _status = 'cancelled' THEN
    UPDATE public.payments SET status = 'void' WHERE order_id = _order_id AND status = 'pending';
    INSERT INTO public.audit_logs (actor_id, action, entity, entity_id, details) VALUES (uid, 'order.cancel', 'order', _order_id, jsonb_build_object('reason', _note, 'from', o.status));
  END IF;
END; $$;
REVOKE ALL ON FUNCTION public.update_order_status(uuid, public.order_status, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.update_order_status(uuid, public.order_status, text) TO authenticated;

ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;

-- ===== Seed approved menu =====
INSERT INTO public.categories (name, slug, icon, sort_order) VALUES
 ('Burgers','burgers','beef',1),('Pizzas','pizzas','pizza',2),('Wraps','wraps','sandwich',3),
 ('Chicken','chicken','drumstick',4),('Sides','sides','popcorn',5),('Drinks','drinks','cup-soda',6),('Combos','combos','package',7);

INSERT INTO public.products (category_id, name, slug, base_price, sort_order)
SELECT c.id, v.name, v.slug, v.price, v.ord FROM (VALUES
 ('burgers','Classic Beef Burger','classic-beef-burger',299,1),('burgers','Chicken Fillet Burger','chicken-fillet-burger',349,2),
 ('burgers','Zinger Burger','zinger-burger',399,3),('burgers','Cheese Burger','cheese-burger',449,4),
 ('burgers','Double Beef Burger','double-beef-burger',599,5),('burgers','Mighty Zinger','mighty-zinger',499,6),
 ('pizzas','Chicken Tikka Pizza','chicken-tikka-pizza',NULL,1),('pizzas','Zinger Pizza','zinger-pizza',NULL,2),
 ('pizzas','Fajita Pizza','fajita-pizza',NULL,3),('pizzas','Pepperoni Pizza','pepperoni-pizza',NULL,4),
 ('pizzas','Supreme Pizza','supreme-pizza',NULL,5),('pizzas','Stuffed Crust Pizza','stuffed-crust-pizza',NULL,6),
 ('wraps','Chicken Wrap','chicken-wrap',349,1),('wraps','Beef Wrap','beef-wrap',399,2),('wraps','Zinger Wrap','zinger-wrap',399,3),
 ('wraps','Tandoori Wrap','tandoori-wrap',379,4),('wraps','Chicken Shawarma','chicken-shawarma',299,5),('wraps','Beef Shawarma','beef-shawarma',349,6),
 ('chicken','Hot Wings 6 pcs','hot-wings-6',449,1),('chicken','Hot Wings 12 pcs','hot-wings-12',799,2),
 ('chicken','Chicken Chilli Dry','chicken-chilli-dry',699,3),('chicken','Chicken Nuggets 9 pcs','chicken-nuggets-9',399,4),('chicken','Chicken Strips','chicken-strips',449,5),
 ('sides','French Fries Regular','french-fries-regular',199,1),('sides','French Fries Large','french-fries-large',299,2),
 ('sides','Loaded Fries','loaded-fries',399,3),('sides','Mozzarella Sticks','mozzarella-sticks',349,4),
 ('sides','Onion Rings','onion-rings',249,5),('sides','Garlic Bread','garlic-bread',299,6),
 ('drinks','250ml Can','drink-250ml-can',120,1),('drinks','500ml Bottle','drink-500ml-bottle',180,2),
 ('drinks','1 Litre Bottle','drink-1l-bottle',280,3),('drinks','1.5 Litre Bottle','drink-1-5l-bottle',380,4),
 ('combos','Burger Combo','burger-combo',599,1),('combos','Zinger Combo','zinger-combo',649,2),('combos','Family Deal','family-deal',1499,3),
 ('combos','Loaded Fries Combo','loaded-fries-combo',499,4),('combos','Student Deal','student-deal',499,5)
) AS v(cat, name, slug, price, ord) JOIN public.categories c ON c.slug = v.cat;

INSERT INTO public.product_variants (product_id, name, price, sort_order)
SELECT p.id, v.size, v.price, v.ord FROM (VALUES
 ('chicken-tikka-pizza','Small',699,1),('chicken-tikka-pizza','Medium',1199,2),('chicken-tikka-pizza','Large',1599,3),
 ('zinger-pizza','Small',699,1),('zinger-pizza','Medium',1199,2),('zinger-pizza','Large',1599,3),
 ('fajita-pizza','Small',699,1),('fajita-pizza','Medium',1199,2),('fajita-pizza','Large',1599,3),
 ('pepperoni-pizza','Small',799,1),('pepperoni-pizza','Medium',1299,2),('pepperoni-pizza','Large',1699,3),
 ('supreme-pizza','Small',899,1),('supreme-pizza','Medium',1399,2),('supreme-pizza','Large',1799,3),
 ('stuffed-crust-pizza','Medium',1549,2),('stuffed-crust-pizza','Large',1999,3)
) AS v(slug, size, price, ord) JOIN public.products p ON p.slug = v.slug;

INSERT INTO public.modifiers (name) VALUES ('Pizza Extras');
INSERT INTO public.modifier_options (modifier_id, name, price, sort_order)
SELECT m.id, v.n, v.p, v.o FROM public.modifiers m, (VALUES ('Extra Cheese',80,1),('Extra Chicken',120,2),('Extra Sauce',40,3),('Cold Drink',120,4)) v(n,p,o)
WHERE m.name = 'Pizza Extras';
INSERT INTO public.product_modifiers (product_id, modifier_id)
SELECT p.id, m.id FROM public.products p JOIN public.categories c ON c.id = p.category_id AND c.slug = 'pizzas', public.modifiers m WHERE m.name = 'Pizza Extras';

INSERT INTO public.deals (name, slug, description, price, sort_order) VALUES
 ('Deal 1','deal-1','Small Pizza + 4pc Hot Wings + 1.5L Drink',1199,1),
 ('Deal 2','deal-2','Medium Pizza + 6pc Hot Wings + 2 Shawarma + Fries + 1L Drink',1499,2),
 ('Deal 3','deal-3','Large Pizza + 6pc Hot Wings + 2 Shawarma + Fries + 1L Drink',2199,3),
 ('Deal 4','deal-4','10" Stuffed Crust Pizza + 1.5L Drink',1549,4),
 ('Deal 5','deal-5','4 Zinger + Stuffed Crust Pizza + 1.5L Drink',2249,5),
 ('Deal 6','deal-6','4 Zinger + Stuffed Crust Pizza + 1.5L Drink + Fries',2449,6);

INSERT INTO public.settings (key, value, is_public) VALUES
 ('announcement', '{"enabled": true, "text": "🔥 YUMBOX DEAL OF THE DAY | Zinger Burger + Fries + Drink Rs. 549", "subtext": "Peshawar | 12:00 PM - 4:00 AM"}', true),
 ('shop', '{"name":"YUMBOX","address":"114 Wheel''s Avenue Near Dost Hotel, Peshawar, Pakistan","phones":["0321-2719719","0309-5442662"],"email":"info@yumbox.pk","hours":"12:00 PM - 4:00 AM Daily","whatsapp":"https://wa.me/923212719719","accepting_orders":true}', true);