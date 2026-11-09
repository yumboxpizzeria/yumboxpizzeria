import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { settingsQuery } from "@/lib/menu";
import {
  CLOSE_HOUR,
  OPEN_HOUR,
  SHOP_ADDRESS,
  SHOP_PHONE,
  WHATSAPP_NUMBER,
  formatAddress,
} from "@/lib/config";

/** Shown only until the shop settings have loaded (or if they are missing). */
const FALLBACK_HOURS = "12:00 PM – 4:00 AM Daily";
const FALLBACK_EMAIL = "info@yumboxpizzeria.com";
const ORDER_TEXT = "Hi YUMBOX, I'd like to place an order.";

export type ShopDetails = {
  hours: string;
  /** Hour of day (0–23, Pakistan time) the kitchen opens and closes, parsed from `hours`. */
  openHour: number;
  closeHour: number;
  /** "4:00 AM" style closing time for short labels. */
  closesLabel: string;
  opensLabel: string;
  phones: string[];
  phone: string;
  email: string;
  address: string;
  whatsappUrl: string;
  whatsappOrderUrl: string;
  acceptingOrders: boolean;
};

function to24(h: number, ampm: string) {
  const pm = ampm.toUpperCase() === "PM";
  if (h === 12) return pm ? 12 : 0;
  return pm ? h + 12 : h;
}

/** Reads "12:00 PM - 4:00 AM Daily" style text. Falls back to the configured hours. */
export function parseHours(hours: string | undefined) {
  const m = hours?.match(
    /(\d{1,2})(?::(\d{2}))?\s*(AM|PM)\s*[-–—to]+\s*(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/i,
  );
  if (!m) {
    return {
      openHour: OPEN_HOUR,
      closeHour: CLOSE_HOUR,
      opensLabel: "12:00 PM",
      closesLabel: "4:00 AM",
    };
  }
  const [, oh, om, oap, ch, cm, cap] = m;
  return {
    openHour: to24(Number(oh), oap!),
    closeHour: to24(Number(ch), cap!),
    opensLabel: `${oh}:${om ?? "00"} ${oap!.toUpperCase()}`,
    closesLabel: `${ch}:${cm ?? "00"} ${cap!.toUpperCase()}`,
  };
}

/** Whether `now` falls inside the opening window, in Pakistan time (UTC+5). */
export function isOpenAt(now: Date, openHour: number, closeHour: number): boolean {
  const pkt = new Date(now.getTime() + now.getTimezoneOffset() * 60000 + 5 * 3600000);
  const h = pkt.getHours();
  return openHour <= closeHour ? h >= openHour && h < closeHour : h >= openHour || h < closeHour;
}

function waLink(raw: string | undefined): string {
  if (raw && /^https?:\/\//.test(raw)) return raw;
  const digits = (raw ?? "").replace(/\D/g, "");
  return `https://wa.me/${digits || WHATSAPP_NUMBER}`;
}

/** Shop contact details and hours from Admin > Settings, with safe fallbacks while loading. */
export function useShop(): ShopDetails {
  const { data } = useQuery(settingsQuery);
  const s = data?.shop;
  const hours = s?.hours?.trim() || FALLBACK_HOURS;
  const parsed = parseHours(hours);
  const phones = s?.phones?.length ? s.phones : [SHOP_PHONE];
  const whatsappUrl = waLink(s?.whatsapp);
  return {
    hours: hours.replace(/\s-\s/, " – "),
    ...parsed,
    phones,
    phone: phones[0] ?? SHOP_PHONE,
    email: s?.email || FALLBACK_EMAIL,
    address: formatAddress(s?.address || SHOP_ADDRESS),
    whatsappUrl,
    whatsappOrderUrl: `${whatsappUrl}${whatsappUrl.includes("?") ? "&" : "?"}text=${encodeURIComponent(ORDER_TEXT)}`,
    acceptingOrders: s?.accepting_orders !== false,
  };
}

/**
 * Open/closed right now. Returns null during the server render and the hydration pass, so the
 * server's clock (UTC) can never disagree with the visitor's page.
 */
export function useOpenNow(): boolean | null {
  const { openHour, closeHour } = useShop();
  const [open, setOpen] = useState<boolean | null>(null);
  useEffect(() => {
    const tick = () => setOpen(isOpenAt(new Date(), openHour, closeHour));
    tick();
    const t = setInterval(tick, 60_000);
    return () => clearInterval(t);
  }, [openHour, closeHour]);
  return open;
}

export const telHref = (phone: string) => `tel:${phone.replace(/[\s-]/g, "")}`;
