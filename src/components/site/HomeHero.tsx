import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { ShoppingBag, ChevronRight, MapPin, Check, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useCart } from "@/lib/cart";
import { formatRs, productFromPrice, type Product, type Category } from "@/lib/menu";
import { imageFor } from "@/lib/images";
import { ProductDialog } from "./ProductCard";
import heroImg from "@/assets/hero-banner.png";

interface HomeHeroProps {
  products: Product[];
  categories: Category[];
}

export function HomeHero({ products, categories }: HomeHeroProps) {
  const catSlug = new Map(categories.map((c) => [c.id, c.slug]));
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  // Pick 3 premier featured products from the verified menu
  const featuredSlugs = ["chicken-tikka-pizza", "zinger-burger", "stuffed-crust-pizza"];
  const featuredItems = featuredSlugs
    .map((s) => products.find((p) => p.slug === s))
    .filter((p): p is Product => !!p);

  // Fallback to first 3 products if specific slugs aren't found
  const displayItems = featuredItems.length >= 3 ? featuredItems.slice(0, 3) : products.slice(0, 3);

  return (
    <section className="relative overflow-hidden bg-[#ECEEF0] border-b border-border/60">
      {/* Desktop & Tablet Hero Image with Pizza, Fries, Drink & Curved Orange Panel */}
      <div className="absolute inset-0 hidden md:block pointer-events-none select-none overflow-hidden">
        <img
          src={heroImg}
          alt="YUMBOX Pizza, Fries and Cold Drinks"
          width={1920}
          height={1080}
          fetchPriority="high"
          className="absolute right-0 top-0 h-full w-full object-cover object-right lg:object-[82%_center]"
        />
        {/* Responsive left gradient scrim to ensure 100% typographic contrast on left content */}
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#ECEEF0] via-[#ECEEF0]/95 to-transparent w-full md:w-[65%] lg:w-[58%] xl:w-[52%]"
          aria-hidden
        />
        {/* Slogan on the orange panel */}
        <div
          className="absolute right-6 top-10 lg:right-14 lg:top-14 xl:right-20 xl:top-20 z-10 -rotate-6 text-right select-none"
          aria-hidden
        >
          <span className="block font-heading text-2xl lg:text-3xl xl:text-4xl font-extrabold text-white tracking-wider leading-none drop-shadow-sm">
            REAL FOOD
          </span>
          <span className="block font-script text-xl lg:text-2xl xl:text-3xl text-white/95 tracking-wide mt-1 drop-shadow-sm">
            REAL FLAVOURS
          </span>
        </div>
      </div>

      <div className="relative mx-auto flex max-w-7xl flex-col justify-between px-4 sm:px-6 lg:px-8 pt-9 pb-10 md:min-h-[580px] lg:min-h-[640px] md:pt-12 md:pb-8">
        {/* Left Side: Headline & Ordering CTAs */}
        <div className="max-w-xl md:max-w-lg lg:max-w-xl z-10">
          <p className="eyebrow">YUMBOX · Peshawar</p>

          <h1 className="mt-3 font-extrabold uppercase leading-[1.02] tracking-tight text-foreground text-4xl sm:text-5xl lg:text-[58px] xl:text-[66px]">
            Burgers, Pizza
            <div className="relative inline-block mt-1 sm:mt-1.5">
              <span className="font-script text-primary text-5xl sm:text-6xl lg:text-[70px] xl:text-[78px] block -rotate-2">
                Order Online
              </span>
              {/* Radiating artistic energy marks */}
              <svg
                className="absolute -top-1.5 -right-7 sm:-right-8 h-6 w-6 text-primary pointer-events-none select-none"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                aria-hidden
              >
                <path d="M12 2v4M19 5l-3 3M22 12h-4" />
              </svg>
            </div>
          </h1>

          <p className="mt-4 max-w-[28rem] text-[15px] leading-relaxed text-muted-foreground sm:text-base">
            Juicy burgers, crispy fries and stuffed crust pizzas, made fresh and open until 4 AM.
            Order online for delivery or collection.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Button
              asChild
              variant="pill"
              size="lg"
              className="min-h-12 font-bold px-7 shadow-card"
            >
              <Link to="/menu">
                <ShoppingBag className="h-4 w-4" /> Order Now
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              size="lg"
              className="min-h-12 font-bold px-7 bg-card/90 backdrop-blur-xs border-border hover:bg-card shadow-xs"
            >
              <Link to="/deals">See Deals</Link>
            </Button>
          </div>

          <p className="mt-3.5 flex items-center gap-1.5 text-xs font-semibold text-primary">
            <MapPin className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden />
            <span>Free Delivery across Peshawar today • ~30–45 min ETA</span>
          </p>
        </div>

        {/* Mobile Food Image Showcase */}
        <div className="relative mt-7 -mx-4 overflow-hidden md:hidden">
          <img
            src={heroImg}
            alt="YUMBOX Pizza, Fries and Cold Drinks"
            width={1200}
            height={675}
            fetchPriority="high"
            className="w-full aspect-[16/10] object-cover object-center"
          />
        </div>

        {/* Bottom Section: Compact Featured Food Selections */}
        <div className="mt-10 md:mt-12 z-10">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Featured Selections
            </p>
            <Link
              to="/menu"
              className="text-xs font-semibold text-primary hover:underline flex items-center gap-0.5"
            >
              Full Menu <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
            {displayItems.map((p) => (
              <HeroFeaturedCard
                key={p.id}
                product={p}
                categorySlug={catSlug.get(p.category_id)}
                onSelect={() => setSelectedProduct(p)}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Reusable Product Dialog for options selection */}
      {selectedProduct && (
        <ProductDialog
          product={selectedProduct}
          img={imageFor(selectedProduct.image_url, catSlug.get(selectedProduct.category_id), selectedProduct.name)}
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
  const [added, setAdded] = useState(false);
  const img = imageFor(product.image_url, categorySlug, product.name);
  const from = productFromPrice(product);
  const needsOptions = product.variants.length > 0 || product.modifiers.length > 0;
  const available = from !== null;

  const handleAction = (e: React.MouseEvent) => {
    e.preventDefault();
    if (needsOptions) {
      onSelect();
      return;
    }
    if (!available) return;
    cart.add({
      kind: "product",
      id: product.id,
      optionIds: [],
      optionNames: [],
      name: product.name,
      unitPrice: product.base_price!,
      image: img,
    });
    toast.success(`${product.name} added to cart`, {
      action: {
        label: "View Cart",
        onClick: () => cart.setOpen(true),
      },
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  };

  return (
    <div
      onClick={handleAction}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleAction(e as unknown as React.MouseEvent);
        }
      }}
      className="group flex items-center gap-3.5 rounded-2xl border border-border/80 bg-card/95 backdrop-blur-xs p-3 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lift hover:border-primary/40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      aria-label={`${product.name}. ${needsOptions ? "Select options" : "Add to cart"}`}
    >
      <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-white p-1">
        <img
          src={img}
          alt={product.name}
          loading="lazy"
          width={64}
          height={64}
          className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-105"
        />
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold text-foreground group-hover:text-primary transition-colors">
          {product.name}
        </p>
        <p className="text-xs font-semibold text-primary-text font-price mt-0.5">
          {from !== null &&
            (product.variants.length > 1 ? (
              <>
                <span className="text-[11px] font-normal text-muted-foreground">from </span>
                {formatRs(from)}
              </>
            ) : (
              formatRs(from)
            ))}
        </p>
      </div>

      <div
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface text-foreground transition-all duration-150 group-hover:bg-primary group-hover:text-primary-foreground"
        aria-hidden
      >
        {added ? (
          <Check className="h-4 w-4" />
        ) : needsOptions ? (
          <ChevronRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
        ) : (
          <Plus className="h-4 w-4" />
        )}
      </div>
    </div>
  );
}
