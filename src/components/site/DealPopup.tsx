import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "@tanstack/react-router";
import { X, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { dealsQuery, formatRs, menuQuery } from "@/lib/menu";
import { dealImage, cardImage } from "@/lib/images";
import { useCart } from "@/lib/cart";
import { getDealConfigurableSlots } from "@/lib/dealsConfig";
import { cn } from "@/lib/utils";
import { DealOptionsDialog } from "./DealOptionsDialog";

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
  const { data: menu } = useQuery(menuQuery);
  const [choosing, setChoosing] = useState(false);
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

  if (!deal || quiet) return null;
  if (!open && !choosing) return null;

  const img = dealImage(deal.image_url, deal.name, deal.description);
  // Deals with flavour/drink choices open the same options dialog as the deal card.
  const needsChoices = getDealConfigurableSlots(deal, menu?.products, menu?.categories).length > 0;

  const addToCart = (summary?: string, options: string[] = []) => {
    cart.add({
      kind: "deal",
      id: deal.id,
      optionIds: [],
      name: deal.name,
      optionNames: options,
      variantName: summary || deal.description,
      unitPrice: deal.price,
      image: img,
    });
    toast.success(`${deal.name} added to cart`, {
      action: { label: "View Cart", onClick: () => cart.setOpen(true) },
    });
    dismiss();
  };

  const dialog = (
    <DealOptionsDialog
      deal={deal}
      open={choosing}
      onOpenChange={(v) => {
        setChoosing(v);
        if (!v) dismiss();
      }}
      products={menu?.products}
      categories={menu?.categories}
      onConfirm={(_c, summary, options) => addToCart(summary, options)}
    />
  );

  if (!open) return dialog;

  return (
    <>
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
            src={cardImage(img)}
            alt=""
            width={64}
            height={64}
            className={cn(
              "h-16 w-16 shrink-0 rounded-xl bg-white",
              deal.image_url ? "object-cover" : "object-contain p-1 mix-blend-multiply",
            )}
          />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary-text">
              Today's deal
            </p>
            <p className="truncate font-heading text-base uppercase leading-tight text-foreground">
              {deal.name}
            </p>
            <div className="mt-1.5 flex items-center gap-2">
              <span className="font-price text-sm text-foreground">{formatRs(deal.price)}</span>
              <button
                type="button"
                onClick={() => {
                  if (needsChoices) {
                    setChoosing(true);
                    setOpen(false);
                  } else addToCart();
                }}
                className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full bg-primary-cta px-4 text-xs font-bold text-white transition-colors hover:bg-primary-cta-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
              >
                <ShoppingCart className="h-3.5 w-3.5" aria-hidden />{" "}
                {needsChoices ? "Choose & add" : "Add"}
              </button>
            </div>
          </div>
        </div>
      </aside>
      {dialog}
    </>
  );
}
