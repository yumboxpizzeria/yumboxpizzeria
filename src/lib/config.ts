export const DELIVERY_FEE_FROM = 100; // Rs.
export const MIN_ORDER_DELIVERY = 500; // Rs.
export const WHATSAPP_NUMBER = "923312211795";
export const OPEN_HOUR = 12; // 12:00 PM
export const CLOSE_HOUR = 4; // 4:00 AM
export const SHOP_NAME = "YUMBOX Pizzeria";
export const SHOP_ADDRESS = "near dean's complex, Afridi Market Tajabad, Peshawar, 24840";
export const SHOP_PHONE = "0331 2211795";
export const SHOP_PHONE_FORMATTED = "0331-2211795";

/** Turns ALL-CAPS parts of an address (as typed in settings) into readable Title Case; leaves mixed-case parts alone. */
export function formatAddress(address: string): string {
  const titleCase = (t: string) =>
    t
      .toLowerCase()
      .replace(/(^|[\s(/-])([a-z])/g, (_m, sep: string, ch: string) => sep + ch.toUpperCase());
  return address
    .split(",")
    .map((part) => {
      const p = part.trim();
      return p.length > 3 && p === p.toUpperCase() ? titleCase(p) : p;
    })
    .join(", ");
}

export const WHATSAPP_ORDER_URL = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent("Hi YUMBOX, I'd like to place an order.")}`;
export const GOOGLE_REVIEWS_RATING = "5.0";
export const GOOGLE_REVIEWS_COUNT = 8;
export const GOOGLE_REVIEWS_URL =
  "https://www.google.com/search?q=yumbox+pizzeria&oq=yumbox+pizz&gs_lcrp=EgZjaHJvbWUqCAgAEEUYJxg7MggIABBFGCcYOzIHCAEQLhiABDIGCAIQRRg5MgcIAxAuGIAEMgcIBBAAGIAEMgYIBRBFGDwyBggGEEUYPDIGCAcQRRg80gEIMzA5NmowajeoAgCwAgA&sourceid=chrome&source=chrome.ob&ie=UTF-8#";
export const GOOGLE_MAPS_URL =
  "https://www.google.com/maps/search/?api=1&query=YUMBOX+near+dean's+complex+Afridi+Market+Tajabad+Peshawar+24840";

/**
 * Checks whether YUMBOX is currently open based on Pakistan Standard Time (UTC+5).
 * Operating hours: 12:00 PM to 4:00 AM daily.
 */
export function isOpenNow(): boolean {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const pkt = new Date(utc + 3600000 * 5); // Pakistan Time (UTC+5)
  const hour = pkt.getHours();
  return hour >= OPEN_HOUR || hour < CLOSE_HOUR;
}
