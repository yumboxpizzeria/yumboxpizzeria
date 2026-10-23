import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { useCart } from "@/lib/cart";
import { formatRs, type Deal } from "@/lib/menu";
import { dealImage } from "@/lib/images";
import { trackEvent } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { useCartFly } from "@/components/motion/useCartFly";
import { DealOptionsDialog } from "./DealOptionsDialog";
import { getDealConfigurableSlots } from "@/lib/dealsConfig";

/** Simple, clean food-catalogue deal card matching reference aesthetic */
export function DealCard({ deal, feature = false }: { deal: Deal; feature?: boolean }) {
  const cart = useCart();
  const { triggerFly, FlyingParticles } = useCartFly();
  const [dialogOpen, setDialogOpen] = useState(false);
  const img = dealImage(deal.image_url, deal.name, deal.description);
  const configurableSlots = getDealConfigurableSlots(deal);

  const performAdd = (variantSummary?: string, options: string[] = [], targetEl?: HTMLElement | null) => {
    if (targetEl) {
      triggerFly(targetEl, img);
    }

    cart.add({
      kind: "deal",
      id: deal.id,
      optionIds: [],
      optionNames: options,
      name: deal.name,
      variantName: variantSummary || deal.description,
      unitPrice: deal.price,
      image: img,
    });
    trackEvent("add_to_cart", {
      item_name: deal.name,
      id: deal.id,
      value: deal.price,
    });
    toast.success(`${deal.name} added to cart`, {
      action: {
        label: "View Cart",
        onClick: () => cart.setOpen(true),
      },
    });
  };

  const add = (targetEl?: HTMLElement | null) => {
    if (configurableSlots.length > 0) {
      setDialogOpen(true);
    } else {
      performAdd(deal.description, [], targetEl);
    }
  };

  return (
    <article
      className={cn(
        "group flex flex-col justify-between rounded-t-full rounded-b-[28px] sm:rounded-b-[32px] bg-white p-3.5 sm:p-4 pt-3.5 sm:pt-4.5 shadow-xs transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-xl h-full relative",
        feature ? "md:grid md:grid-cols-[1.1fr_1fr] md:gap-5 md:rounded-3xl" : "flex flex-col",
      )}
    >
      <div>
        {/* Arch-Top Food Image Vessel: Smooth semicircular arch at the top and straight vertical sides extending downward */}
        <div
          className={cn(
            "relative overflow-hidden rounded-t-full rounded-b-2xl bg-gradient-to-b from-orange-50/80 via-surface/60 to-surface/30 transition-all duration-300 group-hover:from-orange-100/70 group-hover:to-orange-50/40",
            feature ? "aspect-[4/3.4] md:aspect-auto md:h-full" : "aspect-[4/3.4]",
          )}
        >
          {/* Subtle Organic Dish Backdrop */}
          <div className="absolute inset-x-4 bottom-2 top-8 rounded-full bg-white/80 shadow-xs pointer-events-none transition-transform duration-300 group-hover:scale-105" />

          <img
            src={img}
            alt={deal.name}
            loading="lazy"
            decoding="async"
            width={640}
            height={477}
            onError={(e) => {
              const fallback = dealImage(null, deal.name, deal.description);
              if (e.currentTarget.src !== fallback) {
                e.currentTarget.src = fallback;
              }
            }}
            className="relative z-10 h-full w-full object-contain p-2.5 transition-transform duration-300 ease-out group-hover:scale-[1.08] drop-shadow-sm"
          />
        </div>

        {/* Product Information */}
        <div className={cn("pt-3 sm:pt-3.5 px-0.5", feature && "md:p-2")}>
          <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.16em] text-primary-text block h-4 truncate">
            SPECIAL DEAL
          </span>
          <h3 className="mt-0.5 font-heading text-lg sm:text-[19px] font-bold uppercase tracking-wide text-foreground leading-tight line-clamp-2 h-[2.75rem] overflow-hidden flex items-start">
            {deal.name}
          </h3>
          <p className="mt-1 text-xs leading-normal text-muted-foreground line-clamp-2 h-[2.5rem] overflow-hidden">
            {deal.description}
          </p>
        </div>
      </div>

      {/* Action Row with Rounded-Full Pill Button */}
      <div className="mt-auto pt-3">
        <motion.button
          type="button"
          whileHover={{ scale: 1.015 }}
          whileTap={{ scale: 0.96 }}
          transition={{ type: "spring", stiffness: 400, damping: 25 }}
          onClick={(e) => add(e.currentTarget)}
          className="w-full rounded-full h-11 sm:h-12 px-4 text-center bg-primary hover:bg-primary-hover text-white transition-colors cursor-pointer font-bold shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
          aria-label={`Order ${deal.name} for ${formatRs(deal.price)}`}
        >
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs sm:text-sm font-bold">
              <Plus className="h-4 w-4 shrink-0" /> Add to Cart
            </span>
            <span className="text-sm sm:text-base font-price font-bold shrink-0">
              {formatRs(deal.price)}
            </span>
          </div>
        </motion.button>
      </div>

      {/* Flying Food Particle Animation */}
      <FlyingParticles />

      {/* Flavor and Drink Customization Dialog */}
      <DealOptionsDialog
        deal={deal}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onConfirm={(choices, summary, options) => performAdd(summary, options)}
      />
    </article>
  );
}

/** Secondary offer: photo on the left, details on the right */
export function DealCompact({ deal }: { deal: Deal }) {
  const cart = useCart();
  const { triggerFly, FlyingParticles } = useCartFly();
  const [dialogOpen, setDialogOpen] = useState(false);
  const img = dealImage(deal.image_url, deal.name, deal.description);
  const configurableSlots = getDealConfigurableSlots(deal);

  const performAdd = (variantSummary?: string, options: string[] = [], targetEl?: HTMLElement | null) => {
    if (targetEl) {
      triggerFly(targetEl, img);
    }

    cart.add({
      kind: "deal",
      id: deal.id,
      optionIds: [],
      optionNames: options,
      name: deal.name,
      variantName: variantSummary || deal.description,
      unitPrice: deal.price,
      image: img,
    });
    trackEvent("add_to_cart", {
      item_name: deal.name,
      id: deal.id,
      value: deal.price,
    });
    toast.success(`${deal.name} added to cart`, {
      action: {
        label: "View Cart",
        onClick: () => cart.setOpen(true),
      },
    });
  };

  const add = (targetEl?: HTMLElement | null) => {
    if (configurableSlots.length > 0) {
      setDialogOpen(true);
    } else {
      performAdd(deal.description, [], targetEl);
    }
  };

  return (
    <article className="group grid grid-cols-[38%_1fr] rounded-lg border border-border/70 bg-card p-3 shadow-none transition-colors relative">
      <div className="relative overflow-hidden rounded-md bg-white">
        <img
          src={img}
          alt={deal.name}
          loading="lazy"
          decoding="async"
          width={640}
          height={477}
          className="h-full w-full object-contain p-0"
        />
      </div>
      <div className="flex flex-col justify-between pl-3.5">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary-text">
            SPECIAL DEAL
          </span>
          <p className="mt-0.5 font-heading text-base font-bold uppercase leading-tight line-clamp-1">
            {deal.name}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">{deal.description}</p>
        </div>
        <div className="mt-2.5 pt-2 border-t border-border/60 flex items-center justify-between gap-2">
          <span className="font-price text-sm sm:text-base font-bold text-foreground shrink-0">
            {formatRs(deal.price)}
          </span>
          <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.95 }}
            transition={{ type: "spring", stiffness: 400, damping: 25 }}
            onClick={(e) => add(e.currentTarget)}
            className="flex min-h-10 items-center gap-1 rounded-md bg-primary hover:bg-primary-hover text-primary-foreground px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer shrink-0"
            aria-label={`Order ${deal.name}`}
          >
            <Plus className="h-3.5 w-3.5" /> Order Now
          </motion.button>
        </div>
      </div>

      {/* Flying Food Particle Animation */}
      <FlyingParticles />

      {/* Flavor and Drink Customization Dialog */}
      <DealOptionsDialog
        deal={deal}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onConfirm={(choices, summary, options) => performAdd(summary, options)}
      />
    </article>
  );
}
