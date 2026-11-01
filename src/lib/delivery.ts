import { useQuery } from "@tanstack/react-query";
import { settingsQuery } from "@/lib/menu";

/**
 * True while the "Free delivery" offer is switched on in Admin > Settings.
 * Display-only: it changes what customers are told. The delivery fee actually charged is still
 * set server-side (staff confirm it with `set_delivery_fee`), so set that to 0 while the offer runs.
 */
export function useFreeDelivery(): boolean {
  const { data } = useQuery(settingsQuery);
  return data?.announcement?.free_delivery === true;
}
