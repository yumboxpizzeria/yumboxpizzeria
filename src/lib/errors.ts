/**
 * Turns an order-placement error into text a customer can act on. Messages the database already
 * writes for customers are kept; technical or unknown ones get a plain fallback.
 */
const CUSTOMER_SAFE = [
  /^please /i,
  /^your cart is empty/i,
  /^you already have orders waiting/i,
  /^text is too long/i,
  /^too many items/i,
  /no longer (active|available)/i,
];

export function friendlyOrderError(err: { message?: string } | null | undefined): string {
  const msg = (err?.message ?? "").trim();
  if (!msg) return "We couldn't place your order. Please try again.";
  if (/failed to fetch|network|load failed|timeout/i.test(msg)) {
    return "We couldn't reach YUMBOX. Check your internet connection and try again — your cart is saved.";
  }
  if (/no longer (active|available)/i.test(msg)) {
    return `${msg.replace(/\.$/, "")}. Please remove it from your cart and try again.`;
  }
  if (/^text is too long/i.test(msg)) {
    return "Your address or instructions are too long. Please shorten them and try again.";
  }
  if (CUSTOMER_SAFE.some((r) => r.test(msg))) return msg;
  return "We couldn't place your order. Please try again, or call us to order by phone.";
}
