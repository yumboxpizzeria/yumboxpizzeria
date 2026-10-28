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

/**
 * Helper to get current Date string (YYYY-MM-DD) in Pakistan Standard Time (Asia/Karachi).
 */
export function getPktDateString(d: Date = new Date()): string {
  const f = new Intl.DateTimeFormat("en-CA", {
    timeZone: PK_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return f.format(d);
}

/**
 * Helper to get current hour (0-23) in Pakistan Standard Time (Asia/Karachi).
 */
export function getPktHour(d: Date = new Date()): number {
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone: PK_TIMEZONE,
    hour: "numeric",
    hour12: false,
  });
  return Number(f.format(d)) % 24;
}

/**
 * Add or subtract days from an ISO date string (YYYY-MM-DD).
 */
export function addPktDays(isoDateStr: string, days: number): string {
  const parts = isoDateStr.split("-").map(Number);
  const y = parts[0] ?? 2026;
  const m = parts[1] ?? 1;
  const d = parts[2] ?? 1;
  const dt = new Date(Date.UTC(y, m - 1, d + days, 12, 0, 0));
  return dt.toISOString().slice(0, 10);
}

/**
 * Computes the operational shift anchor date string (YYYY-MM-DD).
 *
 * Rules:
 * - Restaurant operational day rollover: 04:00 AM (Asia/Karachi).
 * - Orders between 00:00 and 03:59 AM belong to yesterday's operational business date.
 * - Orders from 04:00 AM onwards belong to the current operational business date.
 */
export function getOperationalAnchorDate(now: Date = new Date()): string {
  const todayStr = getPktDateString(now);
  const hour = getPktHour(now);
  if (hour < 4) {
    // Post-midnight hours (00:00 - 03:59 AM) belong to yesterday's shift
    return addPktDays(todayStr, -1);
  }
  return todayStr;
}

/**
 * Maps any timestamp to its operational business date (YYYY-MM-DD) in Asia/Karachi,
 * where the business date rolls over strictly at 04:00 AM PKT.
 * E.g., 28-Oct 03:59:59 AM -> 2026-10-27
 *       28-Oct 04:00:00 AM -> 2026-10-28
 */
export function getOperationalDateForTimestamp(dateOrIso: Date | string): string {
  const d = typeof dateOrIso === "string" ? new Date(dateOrIso) : dateOrIso;
  // Shift backward by 4 hours in PKT (UTC+5) so [04:00, 04:00) maps directly to the anchor date
  const shifted = new Date(d.getTime() - 4 * 3600_000);
  return getPktDateString(shifted);
}

/**
 * Computes the boundary timestamps for an operational shift starting on anchorDate (12:00 PM to 04:00 AM next day).
 */
export function getShiftBoundaries(anchorDateStr: string): { from: Date; to: Date } {
  const nextDayStr = addPktDays(anchorDateStr, 1);
  return {
    from: new Date(`${anchorDateStr}T12:00:00+05:00`),
    to: new Date(`${nextDayStr}T04:00:00+05:00`),
  };
}

/**
 * Formats a clean, readable badge for the active shift window, e.g.:
 * "23 Oct 12:00 PM — 24 Oct 04:00 AM (PKT)"
 */
export function formatShiftBadge(from: Date, to: Date): string {
  const fDate = new Intl.DateTimeFormat("en-GB", {
    timeZone: PK_TIMEZONE,
    day: "2-digit",
    month: "short",
  });
  const fTime = new Intl.DateTimeFormat("en-US", {
    timeZone: PK_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
  return `${fDate.format(from)} ${fTime.format(from)} — ${fDate.format(to)} ${fTime.format(to)} (PKT)`;
}

export interface ShiftRangeResult {
  from: Date;
  to: Date;
  badge: string;
}

/**
 * Centralized Operational Shift Range Generator for Reports & Dashboards.
 */
export function getShiftRange(
  preset: "today" | "yesterday" | "7" | "month" | "custom",
  customFrom?: string,
  customTo?: string,
  customFromTime: string = "12:00",
  customToTime: string = "04:00",
  now: Date = new Date(),
): ShiftRangeResult {
  const anchor = getOperationalAnchorDate(now);

  if (preset === "yesterday") {
    const yAnchor = addPktDays(anchor, -1);
    const { from, to } = getShiftBoundaries(yAnchor);
    return { from, to, badge: formatShiftBadge(from, to) };
  }

  if (preset === "7") {
    const startAnchor = addPktDays(anchor, -6);
    const from = new Date(`${startAnchor}T12:00:00+05:00`);
    const { to } = getShiftBoundaries(anchor);
    return { from, to, badge: formatShiftBadge(from, to) };
  }

  if (preset === "month") {
    const startAnchor = `${anchor.slice(0, 8)}01`;
    const from = new Date(`${startAnchor}T12:00:00+05:00`);
    const { to } = getShiftBoundaries(anchor);
    return { from, to, badge: formatShiftBadge(from, to) };
  }

  if (preset === "custom") {
    const fDate = customFrom || anchor;
    const tDate = customTo || addPktDays(fDate, 1);
    const fTime = customFromTime || "12:00";
    const tTime = customToTime || "04:00";

    const from = new Date(`${fDate}T${fTime}:00+05:00`);
    const to = new Date(`${tDate}T${tTime}:00+05:00`);

    const validTo = to > from ? to : new Date(from.getTime() + 3600_000);
    return { from, to: validTo, badge: formatShiftBadge(from, validTo) };
  }

  // Default: Today's Shift
  const { from, to } = getShiftBoundaries(anchor);
  return { from, to, badge: formatShiftBadge(from, to) };
}

