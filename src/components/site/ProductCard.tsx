import { useState } from "react";
import { Plus, Minus, Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { MAX_LINE_QTY, useCart } from "@/lib/cart";
import { formatRs, productFromPrice, type Modifier, type Product } from "@/lib/menu";
import { imageFor, categoryFoodImage, cardImage, isPhotoAsset } from "@/lib/images";
import { trackEvent } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { useCartFly } from "@/components/motion/useCartFly";
import { CheckChips, RadioChips } from "./ChoiceChips";

/**
 * Labels the owner already writes at the start of a description in Admin → Menu
 * ("YumBox Special. …", "Top selling. …", "Extra spicy. …"). Shown as a small badge instead of
 * eating the one-line preview. Nothing is invented: no prefix, no badge.
 */
const BADGES = [
  { re: /^yumbox special\.?\s*/i, label: "Signature" },
  { re: /^top selling\.?\s*/i, label: "Top seller" },
  { re: /^extra spicy\.?\s*/i, label: "Spicy" },
] as const;

export function productBadge(product: Product): string | null {
  const d = product.description?.trim() ?? "";
  return BADGES.find((b) => b.re.test(d))?.label ?? null;
}

export function ProductBadge({ label }: { label: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-bold",
        label === "Spicy"
          ? "bg-destructive/10 text-destructive"
          : "bg-primary-soft text-primary-text",
      )}
    >
      {label}
    </span>
  );
}

/** Description shown on cards and in the dialog: the menu's own text, else what can be chosen. */
export function getProductInfoText(product: Product): string {
  let d = product.description?.trim() ?? "";
  for (const b of BADGES) d = d.replace(b.re, "");
  if (d) return d.charAt(0).toUpperCase() + d.slice(1);
  if (product.variants.length > 1)
    return `Available in ${product.variants.map((v) => v.name).join(" · ")}.`;
  if (product.modifiers.length > 0)
    return `Options: ${product.modifiers.map((m) => m.name).join(", ")}.`;
  return "Made fresh to order.";
}

const fitClass = (img: string, own: boolean) =>
  own || isPhotoAsset(img) ? "object-cover" : "object-contain p-2 mix-blend-multiply";

/**
 * Menu card: photo, name, one-line description and price. Products with sizes or extras open the
 * details dialog; simple products are added with one tap.
 */
export function ProductCard({
  product,
  categorySlug,
  layout = "card",
}: {
  product: Product;
  categorySlug?: string | undefined;
  categoryName?: string | undefined;
  /** "row": text-first menu row, photo only when the item has its own uploaded photo. */
  layout?: "card" | "row";
}) {
  const cart = useCart();
  const { triggerFly } = useCartFly();
  const [open, setOpen] = useState(false);
  const [added, setAdded] = useState(false);

  const img = imageFor(product.image_url, categorySlug, product.name);
  const from = productFromPrice(product);
  const available = from !== null;
  const needsChoices = product.variants.length > 1 || product.modifiers.length > 0;

  const openDetails = () => {
    trackEvent("view_item", { item_name: product.name, id: product.id });
    setOpen(true);
  };

  const quickAdd = (targetEl: HTMLElement) => {
    if (!available) return;
    if (needsChoices) return openDetails();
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
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  };

  const badge = productBadge(product);
  const addButton = (
    <button
      type="button"
      disabled={!available}
      onClick={(e) => quickAdd(e.currentTarget)}
      aria-label={
        needsChoices
          ? `Choose options for ${product.name}`
          : `Add ${product.name} to cart for ${formatRs(from ?? 0)}`
      }
      className={cn(
        "relative z-10 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border shadow-2xs transition-[background-color,color,border-color,transform] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:scale-90 disabled:cursor-not-allowed disabled:opacity-50",
        added
          ? "border-success bg-success text-white"
          : "border-primary-cta/35 bg-card text-primary-text hover:border-primary-cta hover:bg-primary-cta hover:text-white",
      )}
    >
      {added ? <Check className="h-5 w-5" aria-hidden /> : <Plus className="h-5 w-5" aria-hidden />}
    </button>
  );
  const price = (
    <span className="min-w-0 leading-tight">
      {from !== null && product.variants.length > 1 && (
        <span className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          From
        </span>
      )}
      <span className="block whitespace-nowrap font-price text-[15px] text-foreground sm:text-base">
        {from === null ? "Unavailable" : formatRs(from)}
      </span>
    </span>
  );
  const title = (
    // The whole card opens the details: the button's ::after stretches over the card.
    <button
      type="button"
      onClick={openDetails}
      className="cursor-pointer text-left transition-colors after:absolute after:inset-0 after:rounded-2xl after:content-[''] group-hover:text-primary-text focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-primary"
      aria-haspopup="dialog"
    >
      {product.name}
    </button>
  );

  if (layout === "row") {
    return (
      <article className="group relative flex h-full gap-3.5 rounded-2xl border border-border/70 bg-card p-3.5 shadow-xs transition-[box-shadow,border-color] duration-200 hover:border-border hover:shadow-card sm:p-4">
        {/* The item's own photo when staff have uploaded one; until then the category photo.
            Uploading a real photo in Admin → Menu replaces it automatically. */}
        <img
          src={cardImage(img)}
          alt=""
          loading="lazy"
          fetchPriority="low"
          decoding="async"
          width={96}
          height={96}
          onError={(e) => {
            // Expired/missing upload: fall back to the category photo, then hide if that fails too.
            const fallback = cardImage(categoryFoodImage(categorySlug, product.name));
            if (e.currentTarget.src !== new URL(fallback, location.href).href) {
              e.currentTarget.src = fallback;
            } else {
              e.currentTarget.style.display = "none";
            }
          }}
          className={cn(
            "h-24 w-24 shrink-0 rounded-xl bg-white",
            fitClass(img, !!product.image_url),
          )}
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-display text-base leading-snug text-foreground">{title}</h3>
            {badge && <ProductBadge label={badge} />}
          </div>
          <p className="mt-1 line-clamp-2 text-[13px] leading-snug text-muted-foreground">
            {getProductInfoText(product)}
          </p>
          <div className="mt-auto flex items-center justify-between gap-2 pt-3">
            {price}
            {addButton}
          </div>
        </div>
        {open && <ProductDialog product={product} img={img} open={open} onOpenChange={setOpen} />}
      </article>
    );
  }

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border/70 bg-card shadow-xs transition-[transform,box-shadow] duration-200 ease-out focus-within:shadow-card hover:-translate-y-0.5 hover:shadow-card motion-reduce:transition-none motion-reduce:hover:translate-y-0">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-white">
        <img
          src={cardImage(img)}
          alt=""
          loading="lazy"
          fetchPriority="low"
          decoding="async"
          width={640}
          height={480}
          onError={(e) => {
            const fallback = categoryFoodImage(categorySlug, product.name);
            if (e.currentTarget.src !== fallback) e.currentTarget.src = fallback;
          }}
          className={cn(
            "h-full w-full transition-transform duration-300 ease-out group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100",
            fitClass(img, !!product.image_url),
          )}
        />
      </div>

      {badge && (
        <span className="pointer-events-none absolute left-2.5 top-2.5 z-[1]">
          <ProductBadge label={badge} />
        </span>
      )}
      <div className="px-3 pt-3">
        <h3 className="line-clamp-2 font-display text-[15px] leading-tight text-foreground sm:text-base">
          {title}
        </h3>
        <p className="mt-1 line-clamp-1 text-xs leading-snug text-muted-foreground sm:line-clamp-2">
          {getProductInfoText(product)}
        </p>
      </div>

      <div className="mt-auto flex items-center justify-between gap-1.5 px-3 pb-3 pt-2.5 sm:gap-2">
        {price}
        {addButton}
      </div>

      {open && <ProductDialog product={product} img={img} open={open} onOpenChange={setOpen} />}
    </article>
  );
}

function modifierHint(m: Modifier) {
  if (m.max_select === 1) return "Optional · choose 1";
  if (m.max_select > 1) return `Optional · up to ${m.max_select}`;
  return "Optional";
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
  const { triggerFly } = useCartFly();
  const variants = product.variants;
  const [variantId, setVariantId] = useState<string | undefined>(variants[0]?.id);
  const [opts, setOpts] = useState<string[]>([]);
  const [qty, setQty] = useState(1);

  const variant = variants.find((v) => v.id === variantId);
  const allOpts = product.modifiers.flatMap((m) => m.options);
  const chosen = allOpts.filter((o) => opts.includes(o.id));
  const unit =
    (variant?.price ?? product.base_price ?? 0) + chosen.reduce((s, o) => s + o.price, 0);

  const toggleModifier = (mod: Modifier, optId: string) => {
    setOpts((prev) => {
      const groupOptIds = mod.options.map((o) => o.id);
      if (mod.max_select === 1) {
        const withoutGroup = prev.filter((id) => !groupOptIds.includes(id));
        return prev.includes(optId) ? withoutGroup : [...withoutGroup, optId];
      }
      if (prev.includes(optId)) return prev.filter((id) => id !== optId);
      const countInGroup = prev.filter((id) => groupOptIds.includes(id)).length;
      if (mod.max_select > 0 && countInGroup >= mod.max_select) {
        toast.error(`You can choose up to ${mod.max_select} in ${mod.name}`);
        return prev;
      }
      return [...prev, optId];
    });
  };

  const add = (targetEl?: HTMLElement | null) => {
    if (targetEl) triggerFly(targetEl, img);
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
    trackEvent("add_to_cart", { item_name: product.name, value: unit * qty });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="relative aspect-[16/9] w-full bg-white">
            <img
              src={img}
              alt=""
              className={cn("h-full w-full", fitClass(img, !!product.image_url))}
            />
          </div>
          <div className="p-5 sm:p-6">
            <DialogHeader className="text-left">
              <div className="flex items-start justify-between gap-3">
                <DialogTitle className="font-display text-2xl">{product.name}</DialogTitle>
                {productBadge(product) && <ProductBadge label={productBadge(product)!} />}
              </div>
              <DialogDescription className="mt-1 text-sm">
                {getProductInfoText(product)}
              </DialogDescription>
            </DialogHeader>

            {variants.length > 1 && (
              <fieldset className="mt-5 space-y-2">
                <legend className="mb-2 flex w-full justify-between text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  <span>Size</span>
                  <span className="text-[11px] font-semibold normal-case">Required · choose 1</span>
                </legend>
                <RadioChips
                  label="Size"
                  value={variantId}
                  onValueChange={setVariantId}
                  className={
                    variants.length >= 4
                      ? "grid-cols-2"
                      : variants.length === 3
                        ? "grid-cols-3"
                        : "grid-cols-2"
                  }
                  itemClassName="justify-center text-center"
                  showTick={false}
                  options={variants.map((v) => ({
                    value: v.id,
                    label: v.name,
                    sub: <span className="font-price text-foreground">{formatRs(v.price)}</span>,
                  }))}
                />
              </fieldset>
            )}

            {product.modifiers.map((m) => (
              <fieldset key={m.id} className="mt-5 space-y-2">
                <legend className="mb-2 flex w-full justify-between text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  <span>{m.name}</span>
                  <span className="text-[11px] font-semibold normal-case">{modifierHint(m)}</span>
                </legend>
                <CheckChips
                  label={m.name}
                  values={opts.filter((id) => m.options.some((o) => o.id === id))}
                  onToggle={(id) => toggleModifier(m, id)}
                  options={m.options.map((o) => ({
                    value: o.id,
                    label: o.name,
                    sub: <span className="font-price text-foreground">+{formatRs(o.price)}</span>,
                  }))}
                />
              </fieldset>
            ))}
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-border bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div
            className="flex items-center rounded-xl border border-border bg-surface"
            role="group"
            aria-label="Quantity"
          >
            <button
              type="button"
              aria-label="Decrease quantity"
              disabled={qty <= 1}
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-l-xl hover:text-primary-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-40"
              onClick={() => setQty(Math.max(1, qty - 1))}
            >
              <Minus className="h-4 w-4" aria-hidden />
            </button>
            <span className="w-8 text-center text-sm font-bold tabular-nums" aria-live="polite">
              {qty}
            </span>
            <button
              type="button"
              aria-label="Increase quantity"
              disabled={qty >= MAX_LINE_QTY}
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-r-xl hover:text-primary-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-40"
              onClick={() => setQty(Math.min(MAX_LINE_QTY, qty + 1))}
            >
              <Plus className="h-4 w-4" aria-hidden />
            </button>
          </div>
          <Button
            size="lg"
            className="min-h-12 flex-1 px-5 font-bold sm:flex-none"
            onClick={(e) => add(e.currentTarget)}
          >
            Add to Cart · {formatRs(unit * qty)}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
