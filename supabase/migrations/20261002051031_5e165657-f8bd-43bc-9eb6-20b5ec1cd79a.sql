REVOKE EXECUTE ON FUNCTION public.audit_changes() FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.guard_order_item_availability() FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.shift_cash_sales(timestamptz) FROM authenticated;