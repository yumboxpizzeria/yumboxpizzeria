import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "@tanstack/react-router";
import { X, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { dealsQuery, formatRs } from "@/lib/menu";
import { dealImage } from "@/lib/images";
import { useCart } from "@/lib/cart";
import { getDealConfigurableSlots } from "@/lib/dealsConfig";
import { cn } from "@/lib/utils";

const SEEN_KEY = "yumbox-deal-seen";
const SNOOZE_MS = 24 * 60 * 60 * 1000; // once per day
const SHOW_AFTER_MS = 8000;
// Pages where a promo must never appear (customer is mid-task).
const QUIET_PATHS = ["/checkout", "/order-confirmation", "/track-order", "/deals"];

function alreadySeen(): boolean {
  try {
    if (sessionStorage.getItem(SEEN_KEY)) return true;
    const ts = Number(localStorage.getItem(SEEN_KEY));
    return !!ts && Date.now() - ts < SNOOZE_MS;
  } catch {
    return false;
  }
}

/**
 * "Today's deal" promo. Non-blocking: a small dismissible card in the corner that
 * never locks scrolling, never dims the page and never traps focus. Shown once
 * per day, after the visitor has had time to browse, and never on task pages.
 */
export function DealPopup() {
  const { data: deals = [] } = useQuery(dealsQuery);
  const cart = useCart();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const deal = deals[0];
  const quiet = QUIET_PATHS.some((p) => pathname.startsWith(p));

  useEffect(() => {
    if (!deal || quiet || alreadySeen()) return undefined;
    const t = setTimeout(() => setOpen(true), SHOW_AFTER_MS);
    return () => clearTimeout(t);
  }, [deal, quiet]);

  // Esc closes it (it is not a modal, so this only applies while focus is inside the card).
  const dismiss = () => {
    try {
      sessionStorage.setItem(SEEN_KEY, "1");
      localStorage.setItem(SEEN_KEY, String(Date.now()));
    } catch {
      /* storage unavailable: dismissal only lasts for this page view */
    }
    setOpen(false);
  };

  if (!open || !deal || quiet) return null;

  const img = dealImage(deal.image_url, deal.name, deal.description);
  // Deals with flavour/drink choices must go through the deals page, never straight into the cart.
  const needsChoices = getDealConfigurableSlots(deal).length > 0;

  const addToCart = () => {
    cart.add({
      kind: "deal",
      id: deal.id,
      optionIds: [],
      name: deal.name,
      optionNames: [],
      unitPrice: deal.price,
      image: img,
    });
    toast.success(`${deal.name} added to cart`, {
      action: { label: "View Cart", onClick: () => cart.setOpen(true) },
    });
    dismiss();
  };

  return (
    <aside
      aria-label="Today's deal"
      onKeyDown={(e) => e.key === "Escape" && dismiss()}
      className={cn(
        "fixed z-40 animate-enter motion-reduce:animate-none",
        // Mobile: above the sticky cart bar when it is showing. Desktop: bottom-left corner.
        "inset-x-3 sm:inset-x-auto sm:left-6 sm:w-[22rem]",
        cart.count > 0 ? "bottom-24 lg:bottom-6" : "bottom-3 sm:bottom-6",
      )}
    >
      <div className="relative flex items-center gap-3 rounded-2xl border border-border bg-card p-3 pr-11 shadow-lift">
        <button
          type="button"
          aria-label="Dismiss today's deal"
          onClick={dismiss}
          className="absolute right-1 top-1 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-surface hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
        <img
          src={img}
          alt=""
          width={64}
          height={64}
          className="h-16 w-16 shrink-0 rounded-xl bg-white object-contain mix-blend-multiply"
        />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary-text">
            Today's deal
          </p>
          <p className="truncate font-heading text-base font-bold uppercase leading-tight text-foreground">
            {deal.name}
          </p>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="font-price text-sm font-bold text-foreground">
              {formatRs(deal.price)}
            </span>
            {needsChoices ? (
              <Link
                to="/deals"
                onClick={dismiss}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-primary-cta px-3 text-xs font-bold text-white transition-colors hover:bg-primary-cta-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
              >
                View deal
              </Link>
            ) : (
              <button
                type="button"
                onClick={addToCart}
                className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full bg-primary-cta px-3 text-xs font-bold text-white transition-colors hover:bg-primary-cta-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
              >
                <ShoppingCart className="h-3.5 w-3.5" aria-hidden /> Add
              </button>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
}
