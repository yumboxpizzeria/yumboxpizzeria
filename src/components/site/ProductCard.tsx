import { useState } from "react";
import { Plus, Minus, Check, Star, Clock, Flame, Sparkles, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useCart } from "@/lib/cart";
import { formatRs, productFromPrice, type Product, type Variant } from "@/lib/menu";
import { imageFor, categoryFoodImage } from "@/lib/images";
import { trackEvent } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { useCartFly } from "@/components/motion/useCartFly";

const foodIngredients: Record<string, string> = {
  "chicken-tikka-pizza": "Tikka chicken, onion, capsicum, spiced sauce & mozzarella",
  "fajita-pizza": "Fajita chicken, sweet onions, bell peppers & mozzarella",
  "pepperoni-pizza": "Sliced pepperoni, rich tomato sauce & melted mozzarella",
  "supreme-pizza": "Smoked chicken, pepperoni, mushrooms, olives & mozzarella",
  "stuffed-crust-pizza": "Cheese-stuffed crust, spicy chicken, onions & mozzarella",
  "zinger-pizza": "Crispy zinger chicken bites, spicy sauce & mozzarella",
  "zinger-burger": "Crispy battered fillet, fresh lettuce & signature mayo",
  "mighty-zinger": "Double zinger fillets, double cheese & spicy dressing",
  "classic-beef-burger": "Grilled beef patty, pickles, onions & classic burger sauce",
  "double-beef-burger": "Double beef patties, melted cheese & house sauce",
  "chicken-fillet-burger": "Seasoned chicken fillet, fresh lettuce & creamy mayo",
  "cheese-burger": "Juicy patty topped with melted cheddar & pickles",
  "chicken-shawarma": "Spiced chicken, pickles & garlic sauce in warm pita",
  "beef-shawarma": "Tender spiced beef, pickles & tahini garlic sauce in pita",
  "chicken-wrap": "Seasoned chicken, fresh lettuce & creamy wrap sauce",
  "beef-wrap": "Grilled beef slices with fresh veggies & garlic mayo in wrap",
  "zinger-wrap": "Crispy zinger fillet sliced with crisp greens & sauce",
  "tandoori-wrap": "Tandoori spiced chicken with crisp onions in soft wrap",
  "hot-wings-6": "6 pcs crispy golden wings tossed in signature hot sauce",
  "hot-wings-12": "12 pcs crispy golden wings tossed in signature hot sauce",
  "chicken-chilli-dry": "Wok-fried chicken chunks with green chillies & herbs",
  "chicken-nuggets-9": "9 pcs golden crispy fried nuggets with dip",
  "chicken-strips": "Crispy seasoned tender chicken breast strips",
  "loaded-fries": "Crispy french fries loaded with melted cheese & jalapeños",
  "french-fries-regular": "Golden salted potato fries cooked fresh to order",
  "french-fries-large": "Large portion of crispy golden salted potato fries",
  "garlic-bread": "Toasted baguette slices with rich garlic herb butter",
  "mozzarella-sticks": "Golden breaded mozzarella sticks with dipping sauce",
  "onion-rings": "Crispy battered golden onion rings served hot",
  "250ml-can": "Chilled 250ml refreshing soft drink served cold",
  "500ml-bottle": "Chilled 500ml beverage bottle served cold",
  "1-litre-bottle": "Chilled 1 Litre soft drink bottle served cold",
  "1-5-litre-bottle": "Chilled 1.5 Litre family size beverage served cold",
};

const bestsellers = new Set([
  "chicken-tikka-pizza",
  "zinger-burger",
  "mighty-zinger",
  "stuffed-crust-pizza",
  "hot-wings-6",
  "loaded-fries",
]);

const newItems = new Set(["creamy-ranch", "bihari-kabab", "peri-peri-blast", "creamy-blast"]);

function getCategoryTag(productName: string, categoryName?: string, categorySlug?: string): string {
  const p = productName.toLowerCase();
  if (p.includes("fries") || p.includes("loaded fries")) return "FRIES";
  if (p.includes("pizza") || p.includes("calzone")) return "PIZZA";
  if (p.includes("burger")) return "BURGER";
  if (p.includes("wing") || p.includes("nugget") || p.includes("strip")) return "CHICKEN";
  if (p.includes("wrap")) return "WRAP";
  if (p.includes("shawarma")) return "SHAWARMA";
  if (p.includes("sandwich")) return "SANDWICH";
  if (p.includes("pasta")) return "PASTA";
  if (p.includes("garlic bread") || p.includes("onion ring") || p.includes("mozzarella stick"))
    return "SIDE";
  if (
    p.includes("coke") ||
    p.includes("pepsi") ||
    p.includes("bottle") ||
    p.includes("can") ||
    p.includes("drink")
  )
    return "DRINK";

  if (categoryName && categoryName.trim()) {
    const raw = categoryName.trim();
    if (/pizza|pan|crust/i.test(raw)) return "PIZZA";
    if (/burger/i.test(raw)) return "BURGER";
    if (/wrap/i.test(raw)) return "WRAP";
    if (/chicken|wings/i.test(raw)) return "WINGS & CHICKEN";
    if (/fries/i.test(raw)) return "FRIES";
    if (/pasta/i.test(raw)) return "PASTA";
    if (/sandwich/i.test(raw)) return "SANDWICH";
    if (/drink/i.test(raw)) return "DRINK";
    if (/shawarma/i.test(raw)) return "SHAWARMA";
    if (/side/i.test(raw)) return "SIDE";
    if (/combo/i.test(raw)) return "COMBO";
    return raw.toUpperCase();
  }
  if (categorySlug) {
    const s = categorySlug.toLowerCase();
    if (s === "pizzas" || s === "crown-crust") return "PIZZA";
    if (s === "burgers") return "BURGER";
    if (s === "wraps") return "WRAP";
    if (s === "chicken") return "WINGS & CHICKEN";
    if (s === "fries") return "FRIES";
    if (s === "drinks" || s === "drink") return "DRINK";
    if (s === "side-line") return "SIDE";
    if (s === "pasta") return "PASTA";
    if (s === "sandwich") return "SANDWICH";
    if (s === "shawarma") return "SHAWARMA";
  }
  return "YUMBOX";
}

function getProductInfoText(product: Product): string {
  if (product.description && product.description.trim()) {
    return product.description.trim();
  }
  const ing = foodIngredients[product.slug];
  if (ing) {
    return ing;
  }
  if (product.variants.length > 1) {
    return `Available in ${product.variants.map((v) => v.name).join(" • ")}`;
  }
  if (product.modifiers.length > 0) {
    const modNames = product.modifiers.map((m) => m.name).join(", ");
    return `Customizable options available (${modNames})`;
  }
  return "Freshly cooked to order with authentic YUMBOX recipe";
}

export function ProductCard({
  product,
  categorySlug,
  categoryName,
}: {
  product: Product;
  categorySlug?: string | undefined;
  categoryName?: string | undefined;
}) {
  const cart = useCart();
  const { triggerFly, FlyingParticles } = useCartFly();
  const [open, setOpen] = useState(false);
  const [addedVariantId, setAddedVariantId] = useState<string | null>(null);
  const [addedSingle, setAddedSingle] = useState(false);

  // Default selected variant to first variant (or medium if available)
  const [selectedVariantId, setSelectedVariantId] = useState<string>(product.variants[0]?.id ?? "");

  const img = imageFor(product.image_url, categorySlug, product.name);
  const from = productFromPrice(product);
  const available = from !== null;
  const categoryTag = getCategoryTag(product.name, categoryName, categorySlug);
  const infoText = getProductInfoText(product);
  const hasModifiers = product.modifiers.length > 0;
  const hasMultipleVariants = product.variants.length > 1;

  const currentVariant =
    product.variants.find((v) => v.id === selectedVariantId) ?? product.variants[0];

  const isBestseller = bestsellers.has(product.slug);
  const isNew = newItems.has(product.slug);

  const handleAddVariant = (v: Variant, targetEl?: HTMLElement | null) => {
    if (targetEl) {
      triggerFly(targetEl, img);
    }

    cart.add({
      kind: "product",
      id: product.id,
      variantId: v.id,
      variantName: v.name,
      optionIds: [],
      optionNames: [],
      name: product.name,
      unitPrice: v.price,
      image: img,
    });

    trackEvent("add_to_cart", {
      item_name: product.name,
      variant: v.name,
      value: v.price,
    });

    toast.success(`${product.name} (${v.name}) added to cart`, {
      action: {
        label: "View Cart",
        onClick: () => cart.setOpen(true),
      },
    });

    setAddedVariantId(v.id);
    setTimeout(() => setAddedVariantId(null), 1500);
  };

  const handleAddSingle = (targetEl?: HTMLElement | null) => {
    if (!available) return;
    if (targetEl) {
      triggerFly(targetEl, img);
    }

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

    trackEvent("add_to_cart", {
      item_name: product.name,
      value: unitPrice,
    });

    toast.success(`${product.name} added to cart`, {
      action: {
        label: "View Cart",
        onClick: () => cart.setOpen(true),
      },
    });

    setAddedSingle(true);
    setTimeout(() => setAddedSingle(false), 1500);
  };

  return (
    <article className="@container group flex flex-col justify-between rounded-t-full rounded-b-[28px] sm:rounded-b-[32px] bg-white p-3.5 sm:p-4 pt-3.5 sm:pt-4.5 shadow-xs transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-xl h-full relative">
      <div>
        {/* Single Accessible Clickable Target for Product Details/Customization */}
        <button
          type="button"
          onClick={() => {
            trackEvent("view_item", { item_name: product.name, id: product.id });
            setOpen(true);
          }}
          className="w-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 rounded-t-full transition-all"
          aria-label={`View details and customize ${product.name}`}
        >
          {/* Arch-Top Food Image Vessel */}
          <div className="relative block aspect-[4/3.4] w-full overflow-hidden rounded-t-full rounded-b-2xl bg-gradient-to-b from-orange-50/80 via-surface/60 to-surface/30 group-hover:from-orange-100/70 group-hover:to-orange-50/40 transition-all duration-300">
            {/* Subtle Organic Dish Backdrop */}
            <div className="absolute inset-x-4 bottom-2 top-8 rounded-full bg-white/80 shadow-xs pointer-events-none transition-transform duration-300 group-hover:scale-105" />

            <img
              src={img}
              alt={product.name}
              loading="lazy"
              decoding="async"
              width={640}
              height={477}
              onError={(e) => {
                const fallback = categoryFoodImage(categorySlug, product.name);
                if (e.currentTarget.src !== fallback) {
                  e.currentTarget.src = fallback;
                }
              }}
              className="relative z-10 h-full w-full object-contain p-2.5 transition-transform duration-300 ease-out group-hover:scale-[1.08] drop-shadow-sm"
            />

            {/* Badges: Bestseller / New centered at the crown of the arch */}
            {isBestseller && (
              <span className="absolute top-2.5 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-1 rounded-full bg-primary/95 px-2.5 py-0.5 text-[10px] sm:text-[11px] font-bold text-white shadow-xs backdrop-blur-xs">
                <Flame className="h-3 w-3 fill-white" /> Bestseller
              </span>
            )}
            {isNew && !isBestseller && (
              <span className="absolute top-2.5 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-1 rounded-full bg-emerald-600/95 px-2.5 py-0.5 text-[10px] sm:text-[11px] font-bold text-white shadow-xs backdrop-blur-xs">
                <Sparkles className="h-3 w-3 fill-white" /> New
              </span>
            )}
          </div>

          {/* Product Information */}
          <div className="pt-3 sm:pt-3.5 px-0.5">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.16em] text-primary-text block h-4 truncate">
              {categoryTag}
            </span>

            <h3 className="mt-0.5 font-heading text-base sm:text-[18px] font-bold uppercase tracking-wide text-foreground group-hover:text-primary-text transition-colors leading-tight line-clamp-2 h-[2.75rem] overflow-hidden flex items-start">
              {product.name}
            </h3>

            <p className="mt-1 text-xs leading-normal text-muted-foreground line-clamp-2 h-[2.5rem] overflow-hidden">
              {infoText}
            </p>

            {/* Useful Micro-info Row (Rating & Prep time) */}
            <div className="mt-2.5 flex items-center justify-between text-[11px] text-muted-foreground pt-1.5 h-5">
              <span className="flex items-center gap-1 font-semibold text-foreground">
                <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" aria-hidden />
                <span>4.8</span>
                <span className="text-muted-foreground font-normal">(120+)</span>
              </span>
              <span className="flex items-center gap-1 font-medium">
                <Clock className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
                <span>20–25 min</span>
              </span>
            </div>
          </div>
        </button>
      </div>

      {/* Action Row & S|M|L Inline Size Selector */}
      <div className="mt-auto pt-3">
        {hasMultipleVariants ? (
          <div>
            {/* "Build Your Slice" Inline Size Selector */}
            <div className="min-h-[50px] flex items-center">
              <div
                className={cn(
                  "grid gap-1.5 w-full",
                  product.variants.length >= 4
                    ? "grid-cols-2 @[22rem]:grid-cols-4"
                    : product.variants.length === 3
                      ? "grid-cols-3"
                      : "grid-cols-2",
                )}
                role="group"
                aria-label={`Select size for ${product.name}`}
              >
                {product.variants.map((v) => {
                  const isSelected = v.id === currentVariant?.id;
                  const lower = v.name.toLowerCase();
                  const shortName =
                    lower.includes("extra") || lower === "xl" || lower.startsWith("xl")
                      ? "XL"
                      : lower.startsWith("small")
                        ? "S"
                        : lower.startsWith("medium")
                          ? "M"
                          : lower.startsWith("large")
                            ? "L"
                            : v.name;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariantId(v.id)}
                      aria-pressed={isSelected}
                      className={cn(
                        "flex min-w-0 flex-col items-center justify-center overflow-hidden rounded-xl border py-1.5 px-0.5 text-center transition-all cursor-pointer min-h-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                        isSelected
                          ? "border-primary bg-primary/10 text-primary-text font-bold shadow-2xs"
                          : "border-border bg-surface/50 text-muted-foreground hover:text-foreground hover:border-foreground/30",
                      )}
                    >
                      <span className="text-xs font-bold leading-tight">{shortName}</span>
                      <span className="mt-0.5 text-[10px] sm:text-[11px] font-price font-bold leading-tight tabular-nums text-foreground">
                        {product.variants.length === 3 ? (
                          <>
                            <span className="block @[18rem]:inline">Rs. </span>
                            {v.price.toLocaleString("en-PK")}
                          </>
                        ) : (
                          formatRs(v.price)
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bada High-contrast Add Button */}
            <motion.button
              type="button"
              whileHover={{ scale: 1.015 }}
              whileTap={{ scale: 0.96 }}
              transition={{ type: "spring", stiffness: 400, damping: 25 }}
              onClick={(e) => currentVariant && handleAddVariant(currentVariant, e.currentTarget)}
              className={cn(
                "mt-2 w-full rounded-full h-11 sm:h-12 px-4 text-center transition-colors cursor-pointer font-bold shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1",
                addedVariantId === currentVariant?.id
                  ? "bg-emerald-600 text-white"
                  : "bg-primary hover:bg-primary-hover text-white",
              )}
              aria-label={`Add ${product.name}, ${currentVariant?.name}, to cart for ${currentVariant ? formatRs(currentVariant.price) : ""}`}
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs sm:text-sm font-bold">
                  {addedVariantId === currentVariant?.id ? (
                    <>Added ✓</>
                  ) : (
                    <>
                      <Plus className="h-4 w-4 shrink-0" /> Add to Cart
                    </>
                  )}
                </span>
                <span className="text-sm sm:text-base font-price font-bold shrink-0">
                  {currentVariant ? formatRs(currentVariant.price) : ""}
                </span>
              </div>
            </motion.button>
          </div>
        ) : (
          <div>
            {/* Standard Portion Header for Single-price products to align buttons */}
            <div className="min-h-[50px] flex items-center">
              <div className="w-full flex items-center justify-between rounded-xl border border-dashed border-border/80 bg-surface/40 px-3 py-2 text-xs text-muted-foreground">
                <span className="font-semibold">Regular Serving</span>
                <span className="font-price font-bold text-foreground">
                  {formatRs(product.variants[0]?.price ?? product.base_price ?? 0)}
                </span>
              </div>
            </div>

            {/* Single Price Product Card Button */}
            <motion.button
              type="button"
              disabled={!available}
              {...(available ? { whileHover: { scale: 1.015 }, whileTap: { scale: 0.96 } } : {})}
              transition={{ type: "spring", stiffness: 400, damping: 25 }}
              onClick={(e) => handleAddSingle(e.currentTarget)}
              className={cn(
                "mt-2 w-full rounded-full h-11 sm:h-12 px-4 text-center transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1",
                addedSingle
                  ? "bg-emerald-600 text-white"
                  : "bg-primary hover:bg-primary-hover text-white",
              )}
              aria-label={`Add ${product.name} to cart for ${formatRs(product.variants[0]?.price ?? product.base_price ?? 0)}`}
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs sm:text-sm font-bold">
                  {addedSingle ? (
                    <>Added ✓</>
                  ) : (
                    <>
                      <Plus className="h-4 w-4 shrink-0" /> Add to Cart
                    </>
                  )}
                </span>
                <span className="text-sm sm:text-base font-price font-bold shrink-0">
                  {formatRs(product.variants[0]?.price ?? product.base_price ?? 0)}
                </span>
              </div>
            </motion.button>
          </div>
        )}

        {/* Customization link with fixed height so cards stay 100% aligned */}
        <div className="mt-2 h-7 flex items-center justify-center">
          {hasModifiers ? (
            <button
              type="button"
              onClick={() => {
                trackEvent("view_item", { item_name: product.name, id: product.id });
                setOpen(true);
              }}
              className="inline-flex min-h-7 items-center gap-1 text-[11px] font-semibold text-primary-text hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary rounded"
              aria-label={`Customize extras for ${product.name}`}
            >
              <SlidersHorizontal className="h-3 w-3" />
              <span>Customize extras</span>
            </button>
          ) : (
            <span className="inline-block h-3" aria-hidden />
          )}
        </div>
      </div>

      {/* Full Product Customization Dialog */}
      {open && <ProductDialog product={product} img={img} open={open} onOpenChange={setOpen} />}

      {/* Flying Food Particle Animation */}
      <FlyingParticles />
    </article>
  );
}

export function ProductDialog({
  product,
  img,
  open,
  onOpenChange,
}: {
  product: Product;
  img: string;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const cart = useCart();
  const { triggerFly, FlyingParticles } = useCartFly();
  const variants = product.variants;
  const [variantId, setVariantId] = useState<string | undefined>(variants[0]?.id);
  const [opts, setOpts] = useState<string[]>([]);
  const [qty, setQty] = useState(1);

  const variant = variants.find((v) => v.id === variantId);
  const allOpts = product.modifiers.flatMap((m) => m.options);
  const chosen = allOpts.filter((o) => opts.includes(o.id));
  const unit =
    (variant?.price ?? product.base_price ?? 0) + chosen.reduce((s, o) => s + o.price, 0);

  const toggleModifier = (mod: (typeof product.modifiers)[number], optId: string) => {
    setOpts((prev) => {
      const groupOptIds = mod.options.map((o) => o.id);
      if (mod.max_select === 1) {
        const withoutGroup = prev.filter((id) => !groupOptIds.includes(id));
        return prev.includes(optId) ? withoutGroup : [...withoutGroup, optId];
      }
      if (prev.includes(optId)) {
        return prev.filter((id) => id !== optId);
      }
      const countInGroup = prev.filter((id) => groupOptIds.includes(id)).length;
      if (countInGroup >= mod.max_select) {
        toast.error(
          `You can select at most ${mod.max_select} option${mod.max_select > 1 ? "s" : ""}`,
        );
        return prev;
      }
      return [...prev, optId];
    });
  };

  const add = (targetEl?: HTMLElement | null) => {
    if (targetEl) {
      triggerFly(targetEl, img);
    }

    cart.add(
      {
        kind: "product",
        id: product.id,
        variantId: variant?.id,
        variantName: variant?.name,
        optionIds: chosen.map((o) => o.id),
        optionNames: chosen.map((o) => o.name),
        name: product.name,
        unitPrice: unit,
        image: img,
      },
      qty,
    );
    toast.success(`${product.name} added to cart`, {
      action: {
        label: "View Cart",
        onClick: () => cart.setOpen(true),
      },
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto overflow-x-hidden sm:max-w-lg p-0 overscroll-contain">
        <div className="relative aspect-[16/9] w-full bg-surface">
          <img src={img} alt={product.name} className="h-full w-full object-contain p-4" />
        </div>
        <div className="p-6">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">{product.name}</DialogTitle>
            {product.description && (
              <DialogDescription className="text-sm mt-1">{product.description}</DialogDescription>
            )}
          </DialogHeader>

          {variants.length > 0 && (
            <div className="mt-5 space-y-2" role="group" aria-label="Choose size">
              <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Select size
              </label>
              <div
                className={cn(
                  "grid gap-2",
                  variants.length === 4
                    ? "grid-cols-2 sm:grid-cols-4"
                    : variants.length === 3
                      ? "grid-cols-3"
                      : "grid-cols-2",
                )}
              >
                {variants.map((v) => (
                  <button
                    type="button"
                    key={v.id}
                    onClick={() => setVariantId(v.id)}
                    aria-pressed={v.id === variantId}
                    className={cn(
                      "rounded-xl border p-3 text-center transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                      v.id === variantId
                        ? "border-primary bg-primary/10 text-primary font-bold shadow-xs"
                        : "border-border bg-surface text-foreground hover:border-foreground/30",
                    )}
                  >
                    <p className="text-sm font-semibold">{v.name}</p>
                    <p className="font-price font-bold text-sm mt-1">{formatRs(v.price)}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {product.modifiers.map((m) => (
            <div key={m.id} className="mt-5 space-y-2" role="group" aria-label={m.name}>
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {m.name}
                </label>
                {m.max_select === 1 ? (
                  <span className="text-[11px] text-muted-foreground font-medium">Choose 1</span>
                ) : m.max_select > 1 ? (
                  <span className="text-[11px] text-muted-foreground font-medium">
                    Max {m.max_select}
                  </span>
                ) : null}
              </div>
              <div className="space-y-1.5">
                {m.options.map((o) => {
                  const on = opts.includes(o.id);
                  return (
                    <button
                      type="button"
                      key={o.id}
                      onClick={() => toggleModifier(m, o.id)}
                      aria-pressed={on}
                      className={cn(
                        "flex w-full items-center justify-between rounded-xl border p-3 text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                        on
                          ? "border-primary bg-primary/10 font-bold text-foreground"
                          : "border-border bg-surface text-foreground hover:border-foreground/30",
                      )}
                    >
                      <span className="text-sm">{o.name}</span>
                      <span className="font-price font-bold text-sm">+{formatRs(o.price)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Sticky mobile footer */}
          <div className="sticky -bottom-6 -mx-6 mt-6 flex items-center justify-between border-t border-border bg-card p-4 sm:static sm:bottom-0 sm:mx-0 sm:mt-6 sm:border-t-0 sm:p-0">
            <div className="flex items-center rounded-xl border border-border bg-surface">
              <button
                type="button"
                className="flex h-11 w-11 items-center justify-center cursor-pointer hover:text-primary active:scale-95"
                onClick={() => setQty(Math.max(1, qty - 1))}
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-8 text-center text-sm font-bold">{qty}</span>
              <button
                type="button"
                className="flex h-11 w-11 items-center justify-center cursor-pointer hover:text-primary active:scale-95"
                onClick={() => setQty(qty + 1)}
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            <Button
              size="lg"
              className="min-h-12 font-bold px-6 active:scale-95 transition-transform"
              onClick={(e) => add(e.currentTarget)}
            >
              Add to Cart · {formatRs(unit * qty)}
            </Button>
          </div>
        </div>
      </DialogContent>
      <FlyingParticles />
    </Dialog>
  );
}
