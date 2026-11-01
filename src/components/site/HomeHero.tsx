import { Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  ShoppingBag,
  ChevronRight,
  Check,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import { motion, useReducedMotion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { useCart } from "@/lib/cart";
import { formatRs, productFromPrice, type Product, type Category } from "@/lib/menu";
import { imageFor } from "@/lib/images";
import { trackEvent } from "@/lib/analytics";
import { ProductDialog } from "./ProductCard";
import { useCartFly } from "@/components/motion/useCartFly";
import heroImg from "@/assets/hero-banner.png";

interface HomeHeroProps {
  products: Product[];
  categories: Category[];
}

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.05,
    },
  },
};

const fadeInUp = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.45,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  },
};

/** The three products shown in the hero. Exported so Popular Picks can avoid repeating them. */
export function pickHeroItems(products: Product[]): Product[] {
  const featuredSlugs = ["chicken-tikka-pizza", "zinger-burger", "stuffed-crust-pizza"];
  const featuredItems = featuredSlugs
    .map((s) => products.find((p) => p.slug === s))
    .filter((p): p is Product => !!p);
  return featuredItems.length >= 3 ? featuredItems.slice(0, 3) : products.slice(0, 3);
}

export function HomeHero({ products, categories }: HomeHeroProps) {
  const catSlug = new Map(categories.map((c) => [c.id, c.slug]));
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const prefersReduced = useReducedMotion();
  const displayItems = pickHeroItems(products);

  return (
    <section className="relative overflow-hidden bg-[#ECEEF0] border-b border-border/60">
      {/* Desktop & Tablet Hero Image with Pizza, Fries, Drink & Curved Orange Panel */}
      <div className="absolute inset-0 hidden md:block pointer-events-none select-none overflow-hidden">
        <motion.img
          src={heroImg}
          alt="YUMBOX Pizza, Fries and Cold Drinks"
          width={1920}
          height={1080}
          {...(!prefersReduced
            ? {
                animate: {
                  y: [-3, 5, -3],
                  scale: [1, 1.012, 1],
                },
              }
            : {})}
          transition={{
            duration: 6,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          className="absolute right-0 top-0 h-full w-full object-cover object-right lg:object-[82%_center]"
        />
        {/* Responsive left gradient scrim to ensure 100% typographic contrast on left content */}
        <div
          className="absolute inset-y-0 left-0 w-full md:w-[68%] lg:w-[60%] xl:w-[56%] bg-[linear-gradient(to_right,#ECEEF0_0%,#ECEEF0_68%,rgb(236_238_240/0.7)_84%,rgb(236_238_240/0)_100%)]"
          aria-hidden
        />
        {/* Slogan on the orange panel */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9, rotate: -6 }}
          animate={{ opacity: 1, scale: 1, rotate: -6 }}
          transition={{ delay: 0.25, duration: 0.5, ease: "easeOut" }}
          className="absolute right-6 top-10 lg:right-14 lg:top-14 xl:right-20 xl:top-20 z-10 -rotate-6 text-right select-none"
          aria-hidden
        >
          <span className="block font-heading text-2xl lg:text-3xl xl:text-4xl font-extrabold text-white tracking-wider leading-none drop-shadow-sm">
            REAL FOOD
          </span>
          <span className="block font-script text-xl lg:text-2xl xl:text-3xl text-white/95 tracking-wide mt-1 drop-shadow-sm">
            REAL FLAVOURS
          </span>
        </motion.div>
      </div>

      <div className="relative mx-auto flex max-w-7xl flex-col justify-between px-4 sm:px-6 lg:px-8 pt-9 pb-10 md:min-h-[580px] lg:min-h-[640px] md:pt-12 md:pb-8">
        {/* Left Side: Headline & Ordering CTAs */}
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          animate="visible"
          className="max-w-xl md:max-w-lg lg:max-w-xl z-10"
        >
          <motion.p variants={fadeInUp} className="eyebrow text-primary-text font-bold">
            YUMBOX · Peshawar
          </motion.p>

          <motion.h1
            variants={fadeInUp}
            className="mt-3 font-extrabold uppercase leading-[1.04] tracking-tight text-foreground text-4xl sm:text-5xl lg:text-[52px] xl:text-[60px]"
          >
            Burgers, Pizza
            <span className="relative mt-1 block max-w-full overflow-visible sm:mt-2 sm:inline-block">
              <span className="font-script text-primary-text text-4xl sm:text-5xl lg:text-[56px] xl:text-[64px] block -rotate-2 leading-normal">
                Order Online
              </span>
              {/* Radiating artistic energy marks */}
              <svg
                className="absolute -top-1.5 right-1 sm:-right-8 h-5 w-5 sm:h-6 sm:w-6 text-primary-text pointer-events-none select-none"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                aria-hidden
              >
                <path d="M12 2v4M19 5l-3 3M22 12h-4" />
              </svg>
            </span>
          </motion.h1>

          <motion.p
            variants={fadeInUp}
            className="mt-4 max-w-[28rem] text-[15px] leading-relaxed text-muted-foreground sm:text-base"
          >
            Juicy burgers, crispy fries and stuffed crust pizzas, made fresh and open until 4 AM.
            Order online for delivery or collection.
          </motion.p>

          <motion.div variants={fadeInUp} className="mt-7 flex flex-wrap items-center gap-3">
            <Button
              asChild
              variant="pill"
              size="lg"
              className="min-h-12 w-full px-7 font-bold shadow-card transition-transform hover:scale-[1.02] active:scale-[0.98] sm:w-auto"
            >
              <Link to="/menu">
                <ShoppingBag className="h-4 w-4" /> Order Now
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              size="lg"
              className="min-h-12 w-full border-border bg-card px-7 font-bold shadow-xs transition-transform hover:scale-[1.02] hover:bg-card active:scale-[0.98] sm:w-auto"
            >
              <Link to="/deals">See Deals</Link>
            </Button>
          </motion.div>
        </motion.div>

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
            <p className="text-xs font-bold uppercase tracking-wider text-foreground/80">
              Featured Selections
            </p>
            <Link
              to="/menu"
              className="flex items-center gap-0.5 rounded-full bg-card px-3 py-1 text-xs font-bold text-foreground shadow-xs hover:text-primary-text"
            >
              Full Menu <ChevronRight className="h-3.5 w-3.5" aria-hidden />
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
  const { triggerFly, FlyingParticles } = useCartFly();
  const [added, setAdded] = useState(false);
  const img = imageFor(product.image_url, categorySlug, product.name);
  const from = productFromPrice(product);
  const needsOptions = product.variants.length > 0 || product.modifiers.length > 0;
  const available = from !== null;

  const handleAction = (e: React.MouseEvent<HTMLElement>) => {
    e.preventDefault();
    if (needsOptions) {
      trackEvent("view_item", { item_name: product.name, id: product.id });
      onSelect();
      return;
    }
    if (!available) return;

    triggerFly(e.currentTarget, img);

    cart.add({
      kind: "product",
      id: product.id,
      optionIds: [],
      optionNames: [],
      name: product.name,
      unitPrice: product.base_price!,
      image: img,
    });
    trackEvent("add_to_cart", {
      item_name: product.name,
      id: product.id,
      value: product.base_price!,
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
    <>
      <motion.div
        whileHover={{ scale: 1.015, y: -2 }}
        whileTap={{ scale: 0.98 }}
        transition={{ type: "spring", stiffness: 400, damping: 25 }}
        onClick={handleAction}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleAction(e as unknown as React.MouseEvent<HTMLElement>);
          }
        }}
        className="group flex items-center gap-3.5 rounded-2xl border border-border/80 bg-card/95 backdrop-blur-xs p-3 shadow-card transition-colors hover:shadow-lift hover:border-primary/40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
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
      </motion.div>
      <FlyingParticles />
    </>
  );
}
