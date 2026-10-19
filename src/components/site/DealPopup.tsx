import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { X, ShoppingBag, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { dealsQuery, formatRs } from "@/lib/menu";
import { dealImage } from "@/lib/images";
import { useCart } from "@/lib/cart";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const SEEN_KEY = "yumbox-deal-seen";

/** One-time-per-session opening deal banner: bottom sheet on mobile, centered card on desktop. */
export function DealPopup() {
  const { data: deals = [] } = useQuery(dealsQuery);
  const cart = useCart();
  const [open, setOpen] = useState(false);
  const deal = deals[0];

  useEffect(() => {
    if (!deal) return;
    try {
      if (sessionStorage.getItem(SEEN_KEY)) return;
    } catch {
      /* storage unavailable — still show once */
    }
    const t = setTimeout(() => setOpen(true), 4000);
    return () => clearTimeout(t);
  }, [deal]);

  useEffect(() => {
    if (open) {
      const orig = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = orig;
      };
    }
    return undefined;
  }, [open]);

  if (!open || !deal) return null;

  const dismiss = () => {
    try {
      sessionStorage.setItem(SEEN_KEY, "1");
    } catch {
      /* ignore */
    }
    setOpen(false);
  };

  const addToCart = () => {
    cart.add({
      kind: "deal",
      id: deal.id,
      optionIds: [],
      name: deal.name,
      optionNames: [],
      unitPrice: deal.price,
      image: dealImage(deal.image_url, deal.name, deal.description),
    });
    toast.success(`${deal.name} added to cart`, {
      action: {
        label: "View Cart",
        onClick: () => cart.setOpen(true),
      },
    });
    dismiss();
    cart.setOpen(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-label="Today's deal"
    >
      <button
        type="button"
        aria-label="Close"
        onClick={dismiss}
        className="absolute inset-0 bg-black/50 animate-fade-in"
      />
      <div
        className={cn(
          "relative w-full max-h-[90dvh] overflow-y-auto overflow-x-hidden bg-card shadow-lift animate-enter overscroll-contain",
          "rounded-t-3xl sm:mx-4 sm:max-w-md sm:rounded-3xl",
        )}
      >
        <button
          type="button"
          aria-label="Close deal banner"
          onClick={dismiss}
          className="absolute right-3.5 top-3.5 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/80"
        >
          <X className="h-5 w-5" />
        </button>
        <div className="relative h-44 sm:h-52 bg-surface">
          <img
            src={dealImage(deal.image_url, deal.name, deal.description)}
            alt={deal.name}
            className="h-full w-full object-contain p-4"
          />
          <span className="absolute left-4 top-4 rounded-full bg-primary px-3 py-1 font-heading text-xs uppercase tracking-wide text-primary-foreground shadow-md">
            Today's Deal
          </span>
        </div>
        <div className="p-5 sm:p-6">
          <h3 className="font-heading text-2xl uppercase leading-tight text-foreground">
            {deal.name}
          </h3>
          {deal.description && (
            <p className="mt-1.5 line-clamp-2 text-sm text-muted-foreground">{deal.description}</p>
          )}
          <div className="mt-4 flex items-center justify-between gap-3">
            <span className="font-price text-2xl font-bold text-primary-text">
              {formatRs(deal.price)}
            </span>
            <Button
              variant="pill"
              size="lg"
              onClick={addToCart}
              className="min-h-12 font-bold px-6 active:scale-95"
            >
              <ShoppingCart className="h-4 w-4" /> Add to Cart
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
