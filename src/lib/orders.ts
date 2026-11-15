import { publicDb } from "@/integrations/supabase/public";
import { normalizePkMobile } from "@/lib/phone";

export type OrderStatus =
  "pending" | "accepted" | "preparing" | "ready" | "out_for_delivery" | "completed" | "cancelled";
export type OrderSummary = {
  order_number: string;
  status: OrderStatus;
  order_type: "delivery" | "collection" | "walk_in";
  customer_name: string;
  area_name: string | null;
  subtotal: number;
  delivery_fee: number;
  delivery_fee_confirmed?: boolean;
  discount_amount?: number;
  table_number?: string | null;
  total: number;
  created_at: string;
  updated_at: string;
  payment_method: string | null;
  items: {
    name: string;
    variant: string | null;
    quantity: number;
    line_total: number;
    modifiers: string[];
  }[];
};

/** Legacy statuses (preparing/ready/out_for_delivery) display as "Confirmed". */
export const statusLabel: Record<OrderStatus, string> = {
  pending: "Order Received",
  accepted: "Confirmed",
  preparing: "Confirmed",
  ready: "Confirmed",
  out_for_delivery: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
};
export const paymentLabel: Record<string, string> = {
  cash: "Cash",
  jazzcash: "JazzCash",
  easypaisa: "EasyPaisa",
  card: "Card",
};

export function statusSteps(_type?: OrderSummary["order_type"]): OrderStatus[] {
  return ["pending", "accepted", "completed"];
}
/** Index of a status in the 3-step flow (legacy in-between statuses count as Confirmed). */
export function stepIndex(s: OrderStatus): number {
  return s === "pending" ? 0 : s === "completed" ? 2 : 1;
}

export async function getOrderByToken(token: string) {
  const { data, error } = await publicDb().rpc("get_order_by_token", { _token: token });
  if (error) throw error;
  return data as unknown as OrderSummary | null;
}
export async function trackOrder(orderNumber: string, phone: string) {
  const { data, error } = await publicDb().rpc("track_order", {
    _order_number: orderNumber,
    // Same normalisation as checkout, so "3001234567" or "+92 300…" find the order too.
    _phone: normalizePkMobile(phone),
  });
  if (error) throw error;
  return data as unknown as OrderSummary | null;
}
