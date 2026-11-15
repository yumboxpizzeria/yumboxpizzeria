import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Plus } from "lucide-react";
import { useCart } from "@/lib/cart";
import { formatRs, menuQuery, type Deal } from "@/lib/menu";
import { dealImage } from "@/lib/images";
import { trackEvent } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { useCartFly } from "@/components/motion/useCartFly";
import { DealOptionsDialog } from "./DealOptionsDialog";
import { DealVisual } from "./DealVisual";
import { getDealConfigurableSlots } from "@/lib/dealsConfig";

/** Deal card: 4:3 image, name, contents and one add button with the price. */
export function DealCard({ deal, feature = false }: { deal: Deal; feature?: boolean }) {
  const cart = useCart();
  const { data: menu } = useQuery(menuQuery);
  const { triggerFly } = useCartFly();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [added, setAdded] = useState(false);
  const img = dealImage(deal.image_url, deal.name, deal.description);
  const configurable = getDealConfigurableSlots(deal, menu?.products, menu?.categories).length > 0;

  const performAdd = (summary?: string, options: string[] = [], targetEl?: HTMLElement | null) => {
    if (targetEl) triggerFly(targetEl, img);
    cart.add({
      kind: "deal",
      id: deal.id,
      optionIds: [],
      optionNames: options,
      name: deal.name,
      variantName: summary || deal.description,
      unitPrice: deal.price,
      image: img,
    });
    trackEvent("add_to_cart", { item_name: deal.name, id: deal.id, value: deal.price });
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
  };

  const add = (targetEl?: HTMLElement | null) => {
    if (configurable) setDialogOpen(true);
    else performAdd(deal.description, [], targetEl);
  };

  return (
    <article
      className={cn(
        "group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border/70 bg-card p-3 shadow-card transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-lift motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:p-4",
        feature && "md:grid md:grid-cols-[1.1fr_1fr] md:gap-6",
      )}
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-surface sm:aspect-[4/3]">
        <DealVisual
          deal={deal}
          eager={feature}
          className="transition-transform duration-300 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
      </div>

      <div className="flex flex-1 flex-col">
        <div className={cn("pt-3", feature && "md:pt-1")}>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary-text">
            Deal
          </p>
          <h3 className="mt-0.5 line-clamp-2 font-heading text-lg leading-tight text-foreground sm:text-[19px]">
            {deal.name}
          </h3>
          <p className="mt-1.5 line-clamp-3 text-sm leading-snug text-subtle">{deal.description}</p>
        </div>

        <div className="mt-auto pt-4">
          {/* A real link to the deal's own page, so a tap works even before the page's
              JavaScript has loaded (slow mobile data). Once loaded, it opens the options here. */}
          <a
            href={`/deal/${deal.slug}`}
            role="button"
            aria-haspopup={configurable ? "dialog" : undefined}
            onClick={(e) => {
              e.preventDefault();
              add(e.currentTarget);
            }}
            onKeyDown={(e) => {
              if (e.key === " ") {
                e.preventDefault();
                add(e.currentTarget);
              }
            }}
            className={cn(
              "flex min-h-12 w-full cursor-pointer items-center justify-between gap-2 rounded-full px-4 text-sm font-bold shadow-2xs transition-[background-color,transform] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:scale-[0.98]",
              added
                ? "bg-success text-white"
                : "bg-secondary text-secondary-foreground hover:bg-primary-cta",
            )}
            aria-label={
              configurable
                ? `Choose options for ${deal.name}, ${formatRs(deal.price)}`
                : `Add ${deal.name} to cart, ${formatRs(deal.price)}`
            }
          >
            <span className="flex items-center gap-1.5">
              {added ? (
                <Check className="h-4 w-4 shrink-0" aria-hidden />
              ) : (
                <Plus className="h-4 w-4 shrink-0" aria-hidden />
              )}
              {added ? "Added" : configurable ? "Choose & Add" : "Add to Cart"}
            </span>
            <span className="shrink-0 whitespace-nowrap font-price text-base">
              {formatRs(deal.price)}
            </span>
          </a>
        </div>
      </div>

      <DealOptionsDialog
        deal={deal}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        products={menu?.products}
        categories={menu?.categories}
        onConfirm={(_choices, summary, options) => performAdd(summary, options)}
      />
    </article>
  );
}
