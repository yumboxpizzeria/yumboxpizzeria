import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { X, ShoppingBag } from "lucide-react";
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
    } catch { /* storage unavailable — still show once */ }
    const t = setTimeout(() => setOpen(true), 900);
    return () => clearTimeout(t);
  }, [deal]);

  if (!open || !deal) return null;

  const dismiss = () => {
    try { sessionStorage.setItem(SEEN_KEY, "1"); } catch { /* ignore */ }
    setOpen(false);
  };

  const addToCart = () => {
    cart.add({ kind: "deal", id: deal.id, optionIds: [], name: deal.name, optionNames: [], unitPrice: deal.price, image: dealImage(deal.image_url) });
    toast.success(`${deal.name} added to cart`);
    dismiss();
    cart.setOpen(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="Today's deal">
      <button type="button" aria-label="Close" onClick={dismiss} className="absolute inset-0 bg-black/50 animate-fade-in" />
      <div className={cn(
        "relative w-full overflow-hidden bg-card shadow-lift animate-enter",
        "rounded-t-3xl sm:mx-4 sm:max-w-md sm:rounded-3xl",
      )}>
        <button type="button" aria-label="Close deal banner" onClick={dismiss}
          className="absolute right-3 top-3 z-10 rounded-full bg-black/45 p-2 text-white transition-colors hover:bg-black/65">
          <X className="h-4 w-4" />
        </button>
        <div className="relative h-44 sm:h-52">
          <img src={dealImage(deal.image_url)} alt={deal.name} className="h-full w-full object-cover" />
          <span className="absolute left-4 top-4 rounded-full bg-primary px-3 py-1 font-heading text-xs uppercase tracking-wide text-primary-foreground shadow-md">
            Today's Deal
          </span>
        </div>
        <div className="p-5 sm:p-6">
          <h3 className="font-heading text-2xl uppercase leading-tight">{deal.name}</h3>
          {deal.description && <p className="mt-1.5 line-clamp-2 text-sm text-muted-foreground">{deal.description}</p>}
          <div className="mt-4 flex items-center justify-between gap-3">
            <span className="font-price text-2xl font-bold text-primary">{formatRs(deal.price)}</span>
            <Button variant="pill" size="lg" onClick={addToCart} className="active:scale-95">
              <ShoppingBag /> Order Now
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
