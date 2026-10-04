CREATE OR REPLACE FUNCTION public.update_order_status(_order_id uuid, _status order_status, _note text DEFAULT NULL::text)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE o public.orders%ROWTYPE; uid uuid := auth.uid(); v_next public.order_status;
BEGIN
  IF NOT (public.is_manager(uid) OR public.has_role(uid,'cashier')) THEN RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501'; END IF;
  SELECT * INTO o FROM public.orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF o.status IN ('completed','cancelled') THEN RAISE EXCEPTION 'Order is already closed'; END IF;
  IF _status = 'cancelled' THEN
    IF coalesce(btrim(_note),'') = '' THEN RAISE EXCEPTION 'A cancellation reason is required'; END IF;
  ELSE
    v_next := CASE WHEN o.status = 'pending' THEN 'accepted' ELSE 'completed' END::public.order_status;
    IF _status IS DISTINCT FROM v_next THEN RAISE EXCEPTION 'Invalid status change from % to %', o.status, _status; END IF;
  END IF;
  UPDATE public.orders SET status = _status, cancel_reason = CASE WHEN _status='cancelled' THEN _note ELSE cancel_reason END WHERE id = _order_id;
  INSERT INTO public.order_status_history (order_id, from_status, to_status, changed_by, note) VALUES (_order_id, o.status, _status, uid, _note);
  IF _status = 'cancelled' THEN
    UPDATE public.payments SET status = 'void' WHERE order_id = _order_id AND status = 'pending';
    INSERT INTO public.audit_logs (actor_id, action, entity, entity_id, details) VALUES (uid, 'order.cancel', 'order', _order_id, jsonb_build_object('reason', _note, 'from', o.status));
  END IF;
END; $function$;