import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { OrderStatus } from "@/lib/orders";

export type PosLine = {
  key: string;
  kind: "product" | "deal";
  id: string;
  variantId?: string | undefined;
  optionIds: string[];
  name: string;
  detail: string;
  unit: number; // display only — the server re-prices everything
  qty: number;
  originalItemId?: string | undefined;
  kotPrinted?: boolean | undefined;
};

export type QueueOrder = {
  id: string;
  order_number: string;
  source: string;
  order_type: "delivery" | "collection" | "walk_in";
  status: OrderStatus;
  customer_name: string;
  customer_phone: string;
  address: string | null;
  area_name: string | null;
  instructions: string | null;
  subtotal: number;
  delivery_fee: number;
  delivery_fee_confirmed?: boolean;
  discount_amount?: number;
  discount_reason?: string | null;
  table_number?: string | null;
  rider_id?: string | null;
  rider_name?: string | null;
  dispatched_at?: string | null;
  delivered_at?: string | null;
  total: number;
  created_at: string;
  order_items: {
    id?: string;
    product_id?: string | null;
    variant_id?: string | null;
    deal_id?: string | null;
    unit_price?: number;
    item_name: string;
    variant_name: string | null;
    quantity: number;
    line_total: number;
    kot_printed?: boolean;
    batch_no?: number;
    order_item_modifiers: { modifier_option_id?: string | null; name: string }[];
  }[];
  payments: { method: string; status: string; amount: number; amount_tendered: number | null }[];
};

export const queueQuery = queryOptions({
  queryKey: ["pos-queue"],
  refetchOnWindowFocus: true, // Always refresh orders when staff returns to browser tab
  refetchInterval: 20_000, // Safety background poll if WebSocket drops or device wakes from sleep
  staleTime: 5_000,
  queryFn: async () => {
    const since = new Date(Date.now() - 24 * 3600_000).toISOString();
    const { data, error } = await supabase
      .from("orders")
      .select(
        "id,order_number,source,order_type,status,customer_name,customer_phone,address,area_name,instructions,rider_id,rider_name,dispatched_at,delivered_at,subtotal,discount_amount,discount_reason,table_number,delivery_fee,delivery_fee_confirmed,total,created_at,order_items(id,product_id,variant_id,deal_id,unit_price,item_name,variant_name,quantity,line_total,kot_printed,batch_no,order_item_modifiers(modifier_option_id,name)),payments(method,status,amount,amount_tendered)",
      )
      .or(`status.not.in.(completed,cancelled),created_at.gte.${since}`)
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw error;
    return data as unknown as QueueOrder[];
  },
});

/** Kitchen-only queue: no customer contact or payment data (enforced in the database). */
export const kitchenQueueQuery = queryOptions({
  queryKey: ["pos-queue", "kitchen"],
  refetchOnWindowFocus: true, // Always refresh kitchen queue on tab focus
  refetchInterval: 15_000, // Regular polling for kitchen stations
  staleTime: 5_000,
  queryFn: async () => {
    const { data, error } = await supabase.rpc("kitchen_queue");
    if (error) throw error;
    type Row = Pick<
      QueueOrder,
      | "id"
      | "order_number"
      | "source"
      | "order_type"
      | "status"
      | "area_name"
      | "instructions"
      | "created_at"
    > & {
      order_items: {
        item_name: string;
        variant_name: string | null;
        quantity: number;
        order_item_modifiers: { name: string }[];
      }[];
    };
    return ((data ?? []) as unknown as Row[]).map((o): QueueOrder => ({
      ...o,
      customer_name: "",
      customer_phone: "",
      address: null,
      subtotal: 0,
      delivery_fee: 0,
      total: 0,
      payments: [],
      order_items: o.order_items.map((i) => ({ ...i, line_total: 0 })),
    }));
  },
});

export const queueQueryFor = (canCash: boolean) => (canCash ? queueQuery : kitchenQueueQuery);

/** Mirrors the database's allowed next step (the database enforces it). */
export function nextStatus(o: Pick<QueueOrder, "status" | "order_type">): OrderStatus | null {
  if (o.status === "completed" || o.status === "cancelled") return null;
  return o.status === "pending" ? "accepted" : "completed";
}

export const nextLabel: Partial<Record<OrderStatus, string>> = {
  accepted: "Confirm Order",
  completed: "Complete Order",
};

export const sourceLabel: Record<string, string> = {
  walk_in: "Walk-in",
  phone: "Phone",
  website: "Website",
  online: "Website",
  pos: "Walk-in",
};
export const typeLabel: Record<string, string> = {
  walk_in: "Walk-in",
  collection: "Collection",
  delivery: "Delivery",
};
