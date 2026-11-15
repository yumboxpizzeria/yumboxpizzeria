import {
  CupSoda,
  Drumstick,
  Moon,
  Pizza,
  Sandwich,
  Droplet,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import type { Deal } from "@/lib/menu";
import { cardImage } from "@/lib/images";
import { cn } from "@/lib/utils";

type Item = { label: string; Icon: LucideIcon };

/** "Midnight deal (10 PM – 4 AM): …" → "10 PM – 4 AM" (the owner's own wording). */
export function dealTimeWindow(deal: Deal): string | null {
  return deal.description.match(/\(([^)]*\d[^)]*(?:AM|PM)[^)]*)\)/i)?.[1]?.trim() ?? null;
}

/** What the deal contains, read from its description, each with a matching icon. */
export function dealItems(deal: Deal): Item[] {
  return deal.description
    .replace(/^[^:]*\([^)]*\)\s*:\s*/, "") // drop "Midnight deal (10 PM – 4 AM):"
    .split(/,\s*/)
    .map((raw) =>
      raw
        .replace(/\.$/, "")
        .replace(/\bpieces?\s+/i, "")
        .trim(),
    )
    .filter(Boolean)
    .map((label) => {
      const t = label.toLowerCase();
      const Icon = /pizza|crust/.test(t)
        ? Pizza
        : /wing|chicken|fried|strip|nugget/.test(t)
          ? Drumstick
          : /burger|zinger|sandwich|roll|wrap|shawarma/.test(t)
            ? Sandwich
            : /drink|coke|liter|litre|pepsi|cola/.test(t)
              ? CupSoda
              : /sauce|dip|mayo/.test(t)
                ? Droplet
                : Utensils; // fries, sides: plain fork & knife (a crossed icon reads like "not included")
      return { label: label.charAt(0).toUpperCase() + label.slice(1), Icon };
    });
}

/**
 * Deal image. Uses the deal's own uploaded photo; otherwise a designed tile listing what's
 * inside (instead of a logo placeholder or a stock photo that shows different food).
 */
export function DealVisual({
  deal,
  className,
  eager = false,
  compact = false,
}: {
  deal: Deal;
  className?: string;
  eager?: boolean;
  /** Small thumbnails: first item only. */
  compact?: boolean;
}) {
  if (deal.image_url) {
    return (
      <img
        src={cardImage(deal.image_url)}
        alt=""
        width={640}
        height={480}
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : "low"}
        decoding="async"
        className={cn("h-full w-full object-cover", className)}
      />
    );
  }
  const items = dealItems(deal);
  const time = dealTimeWindow(deal);
  const shown = compact ? items.slice(0, 1) : items.slice(0, 4);
  return (
    <div
      className={cn(
        "relative flex h-full w-full items-center justify-center bg-[radial-gradient(120%_90%_at_85%_0%,#ffe2c7_0%,#fff3e8_45%,#fbf8f3_100%)]",
        className,
      )}
      aria-hidden
    >
      {time && !compact && (
        <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-[11px] font-bold text-secondary-foreground">
          <Moon className="h-3 w-3" /> {time}
        </span>
      )}
      <ul
        className={cn(
          "grid place-items-center",
          compact
            ? "grid-cols-1"
            : shown.length > 2
              ? "grid-cols-2 gap-x-6 gap-y-3"
              : "grid-cols-2 gap-6",
        )}
      >
        {shown.map(({ label, Icon }) => (
          <li key={label} className="flex flex-col items-center text-center">
            <span
              className={cn(
                "flex items-center justify-center rounded-full bg-white text-primary-text shadow-card",
                compact ? "h-10 w-10" : "h-12 w-12 sm:h-14 sm:w-14",
              )}
            >
              <Icon className={compact ? "h-5 w-5" : "h-6 w-6 sm:h-7 sm:w-7"} />
            </span>
            {!compact && (
              <span className="mt-1.5 max-w-[8.5rem] text-[12px] font-semibold leading-tight text-foreground sm:text-[13px]">
                {label}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
