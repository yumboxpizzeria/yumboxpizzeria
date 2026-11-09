import type { Deal, Product } from "@/lib/menu";
import { formatRs } from "@/lib/menu";
import { dealImage, imageFor, cardImage } from "@/lib/images";
import { cn } from "@/lib/utils";
import { Plus, Sparkles } from "lucide-react";

/* Catalogue tiles for the POS "New order" screen (moved out of NewOrder.tsx, unchanged behaviour). */

export function PosProductCard({
  product,
  categorySlug,
  onClick,
}: {
  product: Product;
  categorySlug?: string | undefined;
  onClick: () => void;
}) {
  const img = imageFor(product.image_url, categorySlug, product.name);
  const minPrice = product.variants.length
    ? Math.min(...product.variants.map((v) => v.price))
    : product.base_price;
  const hasOptions = product.variants.length > 0 || product.modifiers.length > 0;

  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative flex min-h-[210px] w-full flex-col justify-between overflow-hidden rounded-2xl border border-border/80 bg-card p-2 sm:p-2.5 text-left transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md hover:border-primary/50 active:scale-[0.98] cursor-pointer"
    >
      <div className="w-full">
        {/* Compact Food Image Container */}
        <div className="relative h-24 sm:h-26 w-full shrink-0 overflow-hidden rounded-xl bg-surface/60 flex items-center justify-center p-1.5">
          <img
            src={cardImage(img)}
            alt={product.name}
            loading="lazy"
            className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-105 drop-shadow-xs"
          />
          {hasOptions && (
            <span className="absolute bottom-1.5 right-1.5 rounded-md bg-black/80 px-1.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs">
              {product.variants.length > 0 ? `${product.variants.length} Sizes` : "Options"}
            </span>
          )}
        </div>

        {/* Product Details */}
        <div className="pt-2">
          <p className="font-heading text-xs sm:text-[13px] font-bold uppercase tracking-tight text-foreground line-clamp-2 leading-tight group-hover:text-primary-text transition-colors">
            {product.name}
          </p>
          {product.description && (
            <p className="mt-0.5 text-[11px] text-muted-foreground line-clamp-1">
              {product.description}
            </p>
          )}
        </div>
      </div>

      {/* Pricing & Add Action */}
      <div className="mt-2 flex shrink-0 items-center justify-between border-t border-border/50 pt-1.5 w-full">
        <span className="font-price text-xs sm:text-sm font-extrabold text-primary-text">
          {product.variants.length
            ? `from ${formatRs(minPrice ?? 0)}`
            : minPrice != null
              ? formatRs(minPrice)
              : "—"}
        </span>
        <span className="flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-lg bg-primary-soft text-primary-text group-hover:bg-primary-cta group-hover:text-white transition-all shadow-2xs font-bold shrink-0">
          <Plus className="h-3.5 w-3.5" />
        </span>
      </div>
    </button>
  );
}

/* =========================================================================
   Polished POS Deal Card Component
   ========================================================================= */
export function PosDealCard({ deal, onClick }: { deal: Deal; onClick: () => void }) {
  const img = dealImage(deal.image_url, deal.name, deal.description);

  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative flex min-h-[210px] w-full flex-col justify-between overflow-hidden rounded-2xl border border-border/80 bg-card p-2 sm:p-2.5 text-left transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md hover:border-primary/50 active:scale-[0.98] cursor-pointer"
    >
      <div className="w-full">
        {/* Deal Image Vessel with Special Deal Ribbon */}
        <div className="relative h-24 sm:h-26 w-full shrink-0 overflow-hidden rounded-xl bg-surface/60 flex items-center justify-center p-1.5">
          <img
            src={cardImage(img)}
            alt={deal.name}
            loading="lazy"
            className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-105 drop-shadow-xs"
          />
          <span className="absolute top-1.5 left-1.5 rounded-md bg-primary px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white shadow-2xs">
            DEAL
          </span>
        </div>

        {/* Deal Details */}
        <div className="pt-2">
          <p className="font-heading text-xs sm:text-[13px] font-bold uppercase tracking-tight text-foreground line-clamp-1 leading-tight group-hover:text-primary-text transition-colors">
            {deal.name}
          </p>
          {deal.description && (
            <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2 leading-tight">
              {deal.description}
            </p>
          )}
        </div>
      </div>

      {/* Pricing & Add Action */}
      <div className="mt-2 flex shrink-0 items-center justify-between border-t border-border/50 pt-1.5 w-full">
        <span className="font-price text-xs sm:text-sm font-extrabold text-primary-text">
          {formatRs(deal.price)}
        </span>
        <span className="flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-lg bg-primary-soft text-primary-text group-hover:bg-primary-cta group-hover:text-white transition-all shadow-2xs font-bold shrink-0">
          <Plus className="h-3.5 w-3.5" />
        </span>
      </div>
    </button>
  );
}
