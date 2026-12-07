import type { Deal, Product } from "@/lib/menu";
import { formatRs } from "@/lib/menu";
import { dealImage, imageFor, cardImage, isPhotoAsset } from "@/lib/images";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";

/* Compact, fast-tap POS Catalog Tiles */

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
  const cover = !!product.image_url || isPhotoAsset(img);

  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative flex min-h-[68px] w-full items-center gap-2.5 overflow-hidden rounded-xl border border-border bg-card p-2 text-left transition-all duration-150 hover:border-primary/60 hover:bg-surface/60 hover:shadow-xs active:scale-[0.98] cursor-pointer shadow-2xs"
    >
      <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-surface/80 flex items-center justify-center">
        <img
          src={cardImage(img)}
          alt={product.name}
          loading="lazy"
          className={cn(
            "h-full w-full transition-transform duration-200 group-hover:scale-105",
            cover ? "object-cover" : "object-contain p-0.5",
          )}
        />
      </div>

      <div className="min-w-0 flex-1">
        <p className="font-heading text-xs sm:text-[13px] font-bold leading-tight text-foreground line-clamp-1 group-hover:text-primary-text transition-colors">
          {product.name}
        </p>
        <div className="mt-1 flex items-center gap-1.5">
          <span className="font-price text-xs font-extrabold text-foreground">
            {product.variants.length
              ? `from ${formatRs(minPrice ?? 0)}`
              : minPrice != null
                ? formatRs(minPrice)
                : "—"}
          </span>
          {hasOptions && (
            <span className="rounded bg-surface px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
              {product.variants.length > 0 ? `${product.variants.length}S` : "Opt"}
            </span>
          )}
        </div>
      </div>

      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary-text group-hover:bg-primary-cta group-hover:text-white transition-colors">
        <Plus className="h-3.5 w-3.5" />
      </span>
    </button>
  );
}

export function PosDealCard({ deal, onClick }: { deal: Deal; onClick: () => void }) {
  const img = dealImage(deal.image_url, deal.name, deal.description);
  const cover = !!deal.image_url || isPhotoAsset(img);

  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative flex min-h-[68px] w-full items-center gap-2.5 overflow-hidden rounded-xl border border-primary/25 bg-card p-2 text-left transition-all duration-150 hover:border-primary/60 hover:bg-surface/60 hover:shadow-xs active:scale-[0.98] cursor-pointer shadow-2xs"
    >
      <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-surface/80 flex items-center justify-center">
        <img
          src={cardImage(img)}
          alt={deal.name}
          loading="lazy"
          className={cn(
            "h-full w-full transition-transform duration-200 group-hover:scale-105",
            cover ? "object-cover" : "object-contain p-0.5",
          )}
        />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1">
          <span className="shrink-0 rounded bg-primary-cta px-1 py-0.5 text-[9px] font-black uppercase tracking-wider text-white">
            DEAL
          </span>
          <p className="font-heading text-xs sm:text-[13px] font-bold leading-tight text-foreground line-clamp-1 group-hover:text-primary-text transition-colors">
            {deal.name}
          </p>
        </div>
        <p className="mt-1 font-price text-xs font-extrabold text-primary-text">
          {formatRs(deal.price)}
        </p>
      </div>

      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary-text group-hover:bg-primary-cta group-hover:text-white transition-colors">
        <Plus className="h-3.5 w-3.5" />
      </span>
    </button>
  );
}
