/**
 * Standardized Date and Time utilities for YUMBOX Pizzeria.
 * Source of truth: Asia/Karachi (UTC+5, no daylight saving time).
 */

const PK_TIMEZONE = "Asia/Karachi";

/**
 * Format ISO timestamp into standard Date string (e.g., "23-Oct-2026").
 */
export function formatOrderDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "—";

    // Format parts in Pakistan timezone
    const formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone: PK_TIMEZONE,
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    // Converts "23 Oct 2026" to "23-Oct-2026"
    return formatter.format(d).replace(/\s+/g, "-");
  } catch {
    return "—";
  }
}

/**
 * Format ISO timestamp into standard 12-hour Time string (e.g., "04:45 PM").
 */
export function formatOrderTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "—";

    return new Intl.DateTimeFormat("en-US", {
      timeZone: PK_TIMEZONE,
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(d);
  } catch {
    return "—";
  }
}

/**
 * Standardized order date & time representation for POS/Admin lists and headers:
 * e.g., "23-Oct-2026, 04:45 PM"
 */
export function formatOrderDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = formatOrderDate(iso);
  const time = formatOrderTime(iso);
  if (date === "—" || time === "—") return "—";
  return `${date}, ${time}`;
}

/**
 * Thermal receipt format: "23-Oct-2026 • 04:45 PM"
 */
export function formatReceiptDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = formatOrderDate(iso);
  const time = formatOrderTime(iso);
  if (date === "—" || time === "—") return "—";
  return `${date} • ${time}`;
}
