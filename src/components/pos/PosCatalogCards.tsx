import type { Deal, Product } from "@/lib/menu";
import { formatRs } from "@/lib/menu";
import { dealImage, imageFor, cardImage } from "@/lib/images";
import { ShoppingCart } from "lucide-react";

/* Modern Tablet POS Catalog Card with YumBox Clean Warm Theme */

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
      className="group relative flex min-h-[220px] w-full flex-col justify-between overflow-hidden rounded-2xl border border-border bg-card p-2.5 sm:p-3 text-left transition-all duration-200 hover:-translate-y-1 hover:border-primary/50 hover:shadow-md active:scale-[0.98] cursor-pointer shadow-2xs"
    >
      <div className="w-full">
        {/* Food Image Banner */}
        <div className="relative h-28 sm:h-32 w-full shrink-0 overflow-hidden rounded-xl bg-surface/60 flex items-center justify-center p-1">
          <img
            src={cardImage(img)}
            alt={product.name}
            loading="lazy"
            className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
          />
          {hasOptions && (
            <span className="absolute bottom-2 right-2 rounded-md bg-black/80 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs">
              {product.variants.length > 0 ? `${product.variants.length} Sizes` : "Options"}
            </span>
          )}
        </div>

        {/* Product Details */}
        <div className="pt-2.5">
          <p className="font-heading text-sm font-bold tracking-tight text-foreground line-clamp-1 group-hover:text-primary-text transition-colors">
            {product.name}
          </p>
          {product.description && (
            <p className="mt-0.5 text-xs text-muted-foreground line-clamp-1">
              {product.description}
            </p>
          )}
        </div>
      </div>

      {/* Pricing & Cart Action */}
      <div className="mt-2.5 flex shrink-0 items-center justify-between border-t border-border/70 pt-2 w-full">
        <span className="font-price text-sm sm:text-base font-extrabold text-foreground">
          {product.variants.length
            ? `from ${formatRs(minPrice ?? 0)}`
            : minPrice != null
              ? formatRs(minPrice)
              : "—"}
        </span>
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary-soft text-primary-text group-hover:bg-primary-cta group-hover:text-white transition-all shadow-2xs">
          <ShoppingCart className="h-4 w-4" />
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
      className="group relative flex min-h-[220px] w-full flex-col justify-between overflow-hidden rounded-2xl border border-border bg-card p-2.5 sm:p-3 text-left transition-all duration-200 hover:-translate-y-1 hover:border-primary/50 hover:shadow-md active:scale-[0.98] cursor-pointer shadow-2xs"
    >
      <div className="w-full">
        {/* Deal Image Vessel with Special Deal Ribbon */}
        <div className="relative h-28 sm:h-32 w-full shrink-0 overflow-hidden rounded-xl bg-surface/60 flex items-center justify-center p-1">
          <img
            src={cardImage(img)}
            alt={deal.name}
            loading="lazy"
            className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
          />
          <span className="absolute top-2 left-2 rounded-md bg-primary-cta px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white shadow-xs">
            DEAL
          </span>
        </div>

        {/* Deal Details */}
        <div className="pt-2.5">
          <p className="font-heading text-sm font-bold tracking-tight text-foreground line-clamp-1 group-hover:text-primary-text transition-colors">
            {deal.name}
          </p>
          {deal.description && (
            <p className="mt-0.5 text-xs text-muted-foreground line-clamp-1">
              {deal.description}
            </p>
          )}
        </div>
      </div>

      {/* Pricing & Add Action */}
      <div className="mt-2.5 flex shrink-0 items-center justify-between border-t border-border/70 pt-2 w-full">
        <span className="font-price text-sm sm:text-base font-extrabold text-primary-text">
          {formatRs(deal.price)}
        </span>
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary-soft text-primary-text group-hover:bg-primary-cta group-hover:text-white transition-all shadow-2xs">
          <ShoppingCart className="h-4 w-4" />
        </span>
      </div>
    </button>
  );
}
