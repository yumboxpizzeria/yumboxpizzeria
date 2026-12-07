import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type Rider = {
  id: string;
  name: string;
  phone: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type RiderShiftSummaryRow = {
  rider_id: string | null;
  rider_name: string;
  total_deliveries: number;
  delivered_count: number;
  cod_collected: number;
  online_paid: number;
  cod_pending: number;
};

export type DeliveryState = "pending" | "out_for_delivery" | "delivered";

export const deliveryStateLabel: Record<DeliveryState, string> = {
  pending: "Pending",
  out_for_delivery: "Out for Delivery",
  delivered: "Delivered",
};

/** Derive delivery dispatch state from order timestamps without altering order/payment status. */
export function getDeliveryState(order: {
  dispatched_at?: string | null;
  delivered_at?: string | null;
}): DeliveryState {
  if (order.delivered_at) return "delivered";
  if (order.dispatched_at) return "out_for_delivery";
  return "pending";
}

export const ridersQuery = queryOptions({
  queryKey: ["riders"],
  staleTime: 30_000,
  queryFn: async () => {
    const { data, error } = await supabase
      .from("riders")
      .select("id,name,phone,is_active,created_at,updated_at")
      .order("name", { ascending: true });
    if (error) throw error;
    return (data ?? []) as Rider[];
  },
});

export const riderShiftSummaryQuery = (shiftId?: string | null, enabled = true) =>
  queryOptions({
    queryKey: ["rider-shift-summary", shiftId ?? "current"],
    enabled,
    staleTime: 10_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("rider_shift_summary", {
        _shift_id: shiftId ?? null,
      });
      if (error) throw error;
      return (Array.isArray(data) ? data : []) as RiderShiftSummaryRow[];
    },
  });
