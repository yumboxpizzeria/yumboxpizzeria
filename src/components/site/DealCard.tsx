import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { useCart } from "@/lib/cart";
import { formatRs, type Deal } from "@/lib/menu";
import { dealImage, isPhotoAsset } from "@/lib/images";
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

  const performAdd = (
    variantSummary?: string,
    options: string[] = [],
    targetEl?: HTMLElement | null,
  ) => {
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
        "@container group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border/70 bg-card p-3 shadow-xs transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-card motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:p-4",
        feature && "md:grid md:grid-cols-[1.1fr_1fr] md:gap-5",
      )}
    >
      {/* White image container so photos with white backgrounds blend with the card */}
      <div
        className={cn(
          "relative w-full overflow-hidden rounded-xl bg-white",
          feature ? "aspect-[4/3] md:aspect-auto md:h-full" : "aspect-[4/3]",
        )}
      >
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
          className={`h-full w-full transition-transform duration-300 ease-out group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100 ${isPhotoAsset(img) ? "object-cover" : `object-contain mix-blend-multiply ${img.includes("yumbox-logo") ? "p-10 md:p-16 lg:p-40" : "p-2"}`}`}
        />
      </div>

      <div className="flex flex-1 flex-col">
        <div className={cn("pt-3", feature && "md:pt-0")}>
          <span className="block text-[11px] font-bold uppercase tracking-[0.14em] text-primary-text">
            Special deal
          </span>
          <h3 className="mt-0.5 line-clamp-2 font-heading text-lg font-bold uppercase leading-tight tracking-wide text-foreground sm:text-[19px]">
            {deal.name}
          </h3>
          <p className="mt-1.5 line-clamp-3 text-[13px] leading-snug text-subtle">
            {deal.description}
          </p>
        </div>

        <div className="mt-auto pt-3">
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            transition={{ type: "spring", stiffness: 400, damping: 25 }}
            onClick={(e) => add(e.currentTarget)}
            className="flex h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-full bg-primary-cta px-4 text-sm font-bold text-white shadow-2xs transition-colors hover:bg-primary-cta-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 sm:h-12"
            aria-label={`Add ${deal.name} to cart for ${formatRs(deal.price)}`}
          >
            <span className="flex items-center gap-1.5">
              <Plus className="h-4 w-4 shrink-0" aria-hidden />{" "}
              {configurableSlots.length > 0 ? "Choose & Add" : "Add to Cart"}
            </span>
            <span className="shrink-0 whitespace-nowrap font-price text-sm font-bold sm:text-base">
              {formatRs(deal.price)}
            </span>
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

/** Secondary offer: photo on the left, details on the right */
export function DealCompact({ deal }: { deal: Deal }) {
  const cart = useCart();
  const { triggerFly, FlyingParticles } = useCartFly();
  const [dialogOpen, setDialogOpen] = useState(false);
  const img = dealImage(deal.image_url, deal.name, deal.description);
  const configurableSlots = getDealConfigurableSlots(deal);

  const performAdd = (
    variantSummary?: string,
    options: string[] = [],
    targetEl?: HTMLElement | null,
  ) => {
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
