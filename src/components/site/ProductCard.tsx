import { useState } from "react";
import { Plus, Minus, Check, Flame, Sparkles } from "lucide-react";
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
import { formatRs, productFromPrice, type Product } from "@/lib/menu";
import { imageFor, categoryFoodImage, isPhotoAsset } from "@/lib/images";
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

export function getProductInfoText(product: Product): string {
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

/**
 * Compact menu card: photo, name and price. Products with sizes or extras open the details
 * dialog (size, extras, quantity); simple products can be added with one tap.
 */
export function ProductCard({
  product,
  categorySlug,
}: {
  product: Product;
  categorySlug?: string | undefined;
  categoryName?: string | undefined;
}) {
  const cart = useCart();
  const { triggerFly, FlyingParticles } = useCartFly();
  const [open, setOpen] = useState(false);
  const [added, setAdded] = useState(false);

  const img = imageFor(product.image_url, categorySlug, product.name);
  const from = productFromPrice(product);
  const available = from !== null;
  const needsChoices = product.variants.length > 1 || product.modifiers.length > 0;
  const isBestseller = bestsellers.has(product.slug);
  const isNew = newItems.has(product.slug);

  const openDetails = () => {
    trackEvent("view_item", { item_name: product.name, id: product.id });
    setOpen(true);
  };

  const quickAdd = (targetEl: HTMLElement) => {
    if (!available) return;
    if (needsChoices) {
      openDetails();
      return;
    }
    triggerFly(targetEl, img);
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
    trackEvent("add_to_cart", { item_name: product.name, value: unitPrice });
    toast.success(`${product.name} added to cart`, {
      action: { label: "View Cart", onClick: () => cart.setOpen(true) },
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  };

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border/70 bg-card shadow-xs transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-card motion-reduce:transition-none motion-reduce:hover:translate-y-0">
      <button
        type="button"
        onClick={openDetails}
        className="block w-full cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
        aria-label={`View details for ${product.name}`}
      >
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-white">
          <img
            src={img}
            alt={product.name}
            loading="lazy"
            decoding="async"
            width={640}
            height={477}
            onError={(e) => {
              const fallback = categoryFoodImage(categorySlug, product.name);
              if (e.currentTarget.src !== fallback) e.currentTarget.src = fallback;
            }}
            className={cn(
              "h-full w-full transition-transform duration-300 ease-out group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100",
              isPhotoAsset(img) ? "object-cover" : "object-contain p-1 mix-blend-multiply",
            )}
          />
          {isBestseller && (
            <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-primary-cta px-2.5 py-0.5 text-[11px] font-bold text-white shadow-xs">
              <Flame className="h-3 w-3 fill-white" aria-hidden /> Bestseller
            </span>
          )}
          {isNew && !isBestseller && (
            <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-emerald-700 px-2.5 py-0.5 text-[11px] font-bold text-white shadow-xs">
              <Sparkles className="h-3 w-3 fill-white" aria-hidden /> New
            </span>
          )}
        </div>
        <h3 className="line-clamp-2 px-3 pt-3 font-heading text-[15px] font-bold leading-tight tracking-wide text-foreground transition-colors group-hover:text-primary-text sm:text-base">
          {product.name}
        </h3>
      </button>

      <div className="mt-auto flex items-center justify-between gap-1.5 px-2.5 pb-3 pt-2.5 sm:gap-2 sm:px-3">
        <span className="min-w-0 leading-tight">
          {from !== null && product.variants.length > 1 && (
            <span className="block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              From
            </span>
          )}
          <span className="block whitespace-nowrap font-price text-[15px] font-extrabold text-foreground sm:text-base">
            {from === null ? "Unavailable" : formatRs(from)}
          </span>
        </span>
        <motion.button
          type="button"
          disabled={!available}
          {...(available ? { whileTap: { scale: 0.92 } } : {})}
          transition={{ type: "spring", stiffness: 400, damping: 25 }}
          onClick={(e) => quickAdd(e.currentTarget)}
          aria-label={
            needsChoices
              ? `Choose options for ${product.name}`
              : `Add ${product.name} to cart for ${formatRs(from ?? 0)}`
          }
          className={cn(
            "flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-white shadow-2xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50",
            added ? "bg-emerald-700" : "bg-primary-cta hover:bg-primary-cta-hover",
          )}
        >
          {added ? (
            <Check className="h-5 w-5" aria-hidden />
          ) : (
            <Plus className="h-5 w-5" aria-hidden />
          )}
        </motion.button>
      </div>

      {open && <ProductDialog product={product} img={img} open={open} onOpenChange={setOpen} />}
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
        <div className="relative aspect-[16/9] w-full bg-white">
          <img
            src={img}
            alt={product.name}
            className={cn(
              "h-full w-full",
              isPhotoAsset(img) ? "object-cover" : "object-contain p-4 mix-blend-multiply",
            )}
          />
        </div>
        <div className="p-6">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">{product.name}</DialogTitle>
            <DialogDescription className="text-sm mt-1">
              {getProductInfoText(product)}
            </DialogDescription>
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
