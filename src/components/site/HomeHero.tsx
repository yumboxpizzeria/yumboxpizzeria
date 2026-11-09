import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { ShoppingBag, ChevronRight, Check, Plus, Clock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useCart } from "@/lib/cart";
import {
  formatRs,
  onePerCategory,
  productFromPrice,
  type Product,
  type Category,
} from "@/lib/menu";
import { imageFor, isPhotoAsset, cardImage } from "@/lib/images";
import { useShop } from "@/lib/shop";
import { trackEvent } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { ProductDialog } from "./ProductCard";
import { useCartFly } from "@/components/motion/useCartFly";
import hero1672Avif from "@/assets/hero/hero-1672.avif";
import hero1280Avif from "@/assets/hero/hero-1280.avif";
import hero828Avif from "@/assets/hero/hero-828.avif";
import hero1672Webp from "@/assets/hero/hero-1672.webp";
import hero1280Webp from "@/assets/hero/hero-1280.webp";
import hero828Webp from "@/assets/hero/hero-828.webp";

/** Responsive hero photo sources (AVIF first, WebP fallback). Shared with the route preload. */
export const HERO_IMAGE = {
  avifSrcSet: `${hero828Avif} 828w, ${hero1280Avif} 1280w, ${hero1672Avif} 1672w`,
  webpSrcSet: `${hero828Webp} 828w, ${hero1280Webp} 1280w, ${hero1672Webp} 1672w`,
  fallback: hero1280Webp,
  /** Full-bleed behind the copy from md up; full width under the copy on phones. */
  sizes: "100vw",
  width: 1672,
  height: 941,
};

interface HomeHeroProps {
  products: Product[];
  categories: Category[];
}

/** The three products shown in the hero. Exported so the homepage grid can avoid repeating them. */
export function pickHeroItems(products: Product[], categories: Category[]): Product[] {
  return onePerCategory(categories, products).slice(0, 3);
}

function HeroPicture({ className }: { className: string }) {
  return (
    <picture>
      <source type="image/avif" srcSet={HERO_IMAGE.avifSrcSet} sizes={HERO_IMAGE.sizes} />
      <source type="image/webp" srcSet={HERO_IMAGE.webpSrcSet} sizes={HERO_IMAGE.sizes} />
      <img
        src={HERO_IMAGE.fallback}
        alt="YUMBOX pizza with fries and a cold drink"
        width={HERO_IMAGE.width}
        height={HERO_IMAGE.height}
        fetchPriority="high"
        decoding="async"
        className={className}
      />
    </picture>
  );
}

export function HomeHero({ products, categories }: HomeHeroProps) {
  const catSlug = new Map(categories.map((c) => [c.id, c.slug]));
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const shop = useShop();
  const displayItems = pickHeroItems(products, categories);

  return (
    <section className="relative overflow-hidden border-b border-border/60 bg-hero">
      {/* Tablet & desktop: photo fills the section behind the copy */}
      <div className="pointer-events-none absolute inset-0 hidden select-none overflow-hidden md:block">
        <HeroPicture className="absolute inset-0 h-full w-full object-cover object-right lg:object-[82%_center]" />
        {/* Left scrim keeps the headline readable over the photo */}
        <div
          className="hero-fade-strong absolute inset-y-0 left-0 w-[78%] lg:w-[62%] xl:w-[56%]"
          aria-hidden
        />
        <div
          className="absolute right-6 top-10 z-10 -rotate-6 select-none text-right lg:right-14 lg:top-14 xl:right-20 xl:top-20"
          aria-hidden
        >
          <span className="block font-heading text-2xl leading-none tracking-wider text-white drop-shadow-sm lg:text-3xl xl:text-4xl">
            REAL FOOD
          </span>
          <span className="mt-1 block font-script text-xl tracking-wide text-white/95 drop-shadow-sm lg:text-2xl xl:text-3xl">
            REAL FLAVOURS
          </span>
        </div>
      </div>

      <div className="relative mx-auto flex max-w-7xl flex-col justify-between px-4 pb-8 pt-6 sm:px-6 md:min-h-[560px] md:pb-8 md:pt-12 lg:min-h-[620px] lg:px-8">
        <div className="z-10 max-w-xl md:max-w-md lg:max-w-xl">
          <p className="eyebrow flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>YUMBOX · Peshawar</span>
            <span className="inline-flex items-center gap-1 normal-case tracking-normal text-foreground/80">
              <Clock className="h-3.5 w-3.5" aria-hidden /> {shop.hours}
            </span>
          </p>

          <h1 className="mt-3 text-[34px] font-extrabold uppercase leading-[1.04] tracking-tight text-foreground sm:text-5xl lg:text-[52px] xl:text-[60px]">
            Pizza &amp; Burgers
            <span className="sr-only">, </span>
            <span className="mt-1 block font-script text-[34px] leading-normal text-primary-text sm:mt-2 sm:text-5xl lg:text-[56px] xl:text-[64px]">
              Order Online
            </span>
          </h1>

          <p className="mt-3 max-w-[28rem] text-[15px] leading-relaxed text-muted-foreground sm:text-base">
            Stuffed-crust pizzas, crispy zingers and loaded fries, made fresh to order. Delivery or
            pickup in Peshawar.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Button
              asChild
              variant="pill"
              size="lg"
              className="min-h-12 w-full px-7 font-bold sm:w-auto"
            >
              <Link to="/menu">
                <ShoppingBag className="h-4 w-4" aria-hidden /> Order Now
              </Link>
            </Button>
            <Link
              to="/deals"
              className="inline-flex min-h-11 items-center gap-1 text-base font-bold text-primary-link underline-offset-4 hover:underline"
            >
              See deals <ChevronRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </div>

        {/* Phones: photo between the copy and the featured items */}
        <div className="relative -mx-4 mt-6 overflow-hidden sm:-mx-6 md:hidden">
          <HeroPicture className="aspect-[16/9] w-full object-cover object-center" />
        </div>

        {displayItems.length > 0 && (
          <div className="z-10 mt-6 md:mt-12">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-sans text-xs font-bold normal-case tracking-wider text-foreground/80">
                FEATURED SELECTIONS
              </h2>
              <Link
                to="/menu"
                className="flex min-h-9 items-center gap-0.5 rounded-full bg-card px-3 text-xs font-bold text-foreground shadow-xs hover:text-primary-text"
              >
                Full Menu <ChevronRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
            </div>

            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
              {displayItems.map((p) => (
                <li key={p.id}>
                  <HeroFeaturedCard
                    product={p}
                    categorySlug={catSlug.get(p.category_id)}
                    onSelect={() => setSelectedProduct(p)}
                  />
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {selectedProduct && (
        <ProductDialog
          product={selectedProduct}
          img={imageFor(
            selectedProduct.image_url,
            catSlug.get(selectedProduct.category_id),
            selectedProduct.name,
          )}
          open={!!selectedProduct}
          onOpenChange={(open) => !open && setSelectedProduct(null)}
        />
      )}
    </section>
  );
}

function HeroFeaturedCard({
  product,
  categorySlug,
  onSelect,
}: {
  product: Product;
  categorySlug?: string | undefined;
  onSelect: () => void;
}) {
  const cart = useCart();
  const { triggerFly } = useCartFly();
  const [added, setAdded] = useState(false);
  const img = imageFor(product.image_url, categorySlug, product.name);
  const from = productFromPrice(product);
  const needsOptions = product.variants.length > 1 || product.modifiers.length > 0;
  const available = from !== null;

  const handleAction = (el: HTMLElement) => {
    if (needsOptions) {
      trackEvent("view_item", { item_name: product.name, id: product.id });
      onSelect();
      return;
    }
    if (!available) return;
    triggerFly(el, img);
    const v = product.variants[0];
    const unitPrice = v?.price ?? product.base_price ?? 0;
    cart.add({
      kind: "product",
      id: product.id,
      variantId: v?.id,
      variantName: v?.name,
      optionIds: [],
      optionNames: [],
      name: product.name,
      unitPrice,
      image: img,
    });
    trackEvent("add_to_cart", { item_name: product.name, id: product.id, value: unitPrice });
    toast.success(`${product.name} added to cart`, {
      action: { label: "View Cart", onClick: () => cart.setOpen(true) },
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  };

  return (
    <button
      type="button"
      onClick={(e) => handleAction(e.currentTarget)}
      disabled={!available}
      aria-label={`${product.name}, ${from !== null ? formatRs(from) : "unavailable"}. ${needsOptions ? "Choose options" : "Add to cart"}`}
      className="group flex w-full cursor-pointer items-center gap-3.5 rounded-2xl border border-border/80 bg-card/95 p-3 text-left shadow-card transition-[box-shadow,border-color,transform] hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lift focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-white">
        <img
          src={cardImage(img)}
          alt=""
          loading="lazy"
          decoding="async"
          width={64}
          height={64}
          className={cn(
            "h-full w-full transition-transform duration-200 group-hover:scale-105",
            isPhotoAsset(img) || product.image_url ? "object-cover" : "object-contain p-1",
          )}
        />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold text-foreground transition-colors group-hover:text-primary-text">
          {product.name}
        </span>
        <span className="mt-0.5 block font-price text-xs text-primary-text">
          {from !== null && product.variants.length > 1 && (
            <span className="text-[11px] font-normal text-muted-foreground">from </span>
          )}
          {from !== null ? formatRs(from) : "Unavailable"}
        </span>
      </span>
      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface text-foreground transition-colors duration-150 group-hover:bg-primary-cta group-hover:text-white"
        aria-hidden
      >
        {added ? (
          <Check className="h-4 w-4" />
        ) : needsOptions ? (
          <ChevronRight className="h-4 w-4" />
        ) : (
          <Plus className="h-4 w-4" />
        )}
      </span>
    </button>
  );
}
