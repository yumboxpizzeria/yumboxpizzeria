import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Minus, Plus, Trash2, MessageCircle, Clock, Bike, Store } from "lucide-react";
import emptyCart from "@/assets/cart-empty.webp";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { MAX_LINE_QTY, useCart, type CartLine } from "@/lib/cart";
import { formatRs, menuQuery, type Product } from "@/lib/menu";
import { DELIVERY_FEE_FROM, MIN_ORDER_DELIVERY } from "@/lib/config";
import { imageFor, isPhotoAsset, cardImage } from "@/lib/images";
import { trackEvent } from "@/lib/analytics";
import { useFreeDelivery } from "@/lib/delivery";
import { useOpenNow, useShop } from "@/lib/shop";
import { cn } from "@/lib/utils";
import { SegmentedChoice } from "./ChoiceChips";

/** Categories offered as one-tap add-ons, in this order. */
const ADDON_CATEGORIES = ["drinks", "fries", "side-line"];

function buildWhatsAppMessage(cart: ReturnType<typeof useCart>, baseUrl: string): string {
  const itemsText = cart.lines
    .map((l) => {
      const details = lineDetails(l);
      return `• ${l.quantity}x ${l.name}${details ? ` (${details})` : ""} - ${formatRs(l.unitPrice * l.quantity)}`;
    })
    .join("\n");
  const message = `Assalam-o-Alaikum YUMBOX! I would like to order:

${itemsText}

*Subtotal:* ${formatRs(cart.subtotal)}
*Order Type:* ${cart.orderType === "delivery" ? "Doorstep Delivery" : "Store Pickup"}

*Customer Details:*
Name:
Phone:
Address (Peshawar): `;
  return `${baseUrl}${baseUrl.includes("?") ? "&" : "?"}text=${encodeURIComponent(message)}`;
}

/** What was chosen for a line. Deals show their picks; the deal's contents are already its name. */
function lineDetails(l: CartLine): string {
  if (l.kind === "deal") return l.optionNames.length ? l.optionNames.join(" · ") : "";
  return [l.variantName, ...l.optionNames].filter(Boolean).join(" · ");
}

function useAddons(): Product[] {
  const cart = useCart();
  const { data } = useQuery(menuQuery);
  if (!data) return [];
  const inCart = new Set(cart.lines.map((l) => l.id));
  const picks: Product[] = [];
  for (const slug of ADDON_CATEGORIES) {
    const cat = data.categories.find((c) => c.slug === slug);
    if (!cat) continue;
    const p = data.products.find(
      (x) =>
        x.category_id === cat.id &&
        !inCart.has(x.id) &&
        x.modifiers.length === 0 &&
        x.variants.length <= 1 &&
        (x.variants[0]?.price ?? x.base_price) != null,
    );
    if (p) picks.push(p);
  }
  return picks;
}

function Addons() {
  const cart = useCart();
  const { data } = useQuery(menuQuery);
  const addons = useAddons();
  if (!addons.length || !data) return null;
  const slugOf = (p: Product) => data.categories.find((c) => c.id === p.category_id)?.slug;
  return (
    <section aria-labelledby="addons-title" className="border-t border-border px-5 py-4">
      <h3
        id="addons-title"
        className="text-xs font-bold uppercase tracking-wider text-muted-foreground"
      >
        Complete your meal
      </h3>
      <ul className="mt-2.5 grid grid-cols-1 gap-2">
        {addons.map((p) => {
          const v = p.variants[0];
          const price = v?.price ?? p.base_price ?? 0;
          const img = imageFor(p.image_url, slugOf(p), p.name);
          return (
            <li
              key={p.id}
              className="flex items-center gap-3 rounded-xl border border-border bg-surface/60 p-2"
            >
              <img
                src={cardImage(img)}
                alt=""
                width={48}
                height={48}
                loading="lazy"
                className={cn(
                  "h-12 w-12 shrink-0 rounded-lg bg-white",
                  p.image_url || isPhotoAsset(img) ? "object-cover" : "object-contain p-1",
                )}
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-foreground">
                  {p.name}
                </span>
                <span className="font-price text-xs text-muted-foreground">{formatRs(price)}</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  cart.add({
                    kind: "product",
                    id: p.id,
                    variantId: v?.id,
                    variantName: v?.name,
                    optionIds: [],
                    optionNames: [],
                    name: p.name,
                    unitPrice: price,
                    image: img,
                  });
                  trackEvent("add_to_cart", {
                    item_name: p.name,
                    value: price,
                    source: "cart_addon",
                  });
                }}
                aria-label={`Add ${p.name} for ${formatRs(price)}`}
                className="flex h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-full border border-primary-cta px-3 text-sm font-bold text-primary-text transition-colors hover:bg-primary-cta hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <Plus className="h-4 w-4" aria-hidden /> Add
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function CartSheet() {
  const cart = useCart();
  const freeDelivery = useFreeDelivery();
  const shop = useShop();
  const openNow = useOpenNow();
  if (!cart.open) return null;

  const isDelivery = cart.orderType === "delivery";
  const isBelowMin = isDelivery && cart.subtotal < MIN_ORDER_DELIVERY;
  const diffMin = MIN_ORDER_DELIVERY - cart.subtotal;
  const pct = Math.min(100, Math.round((cart.subtotal / MIN_ORDER_DELIVERY) * 100));

  return (
    <Sheet open={cart.open} onOpenChange={cart.setOpen}>
      <SheetContent className="flex h-dvh max-h-dvh w-full flex-col gap-0 overscroll-contain border-border bg-card p-0 sm:max-w-md">
        <SheetHeader className="border-b border-border p-5 pr-14 text-left">
          <SheetTitle className="font-display text-xl">
            Your cart
            {cart.count > 0 && <span className="text-muted-foreground"> · {cart.count}</span>}
          </SheetTitle>
          <SheetDescription className="sr-only">
            Review items, change quantities and check out.
          </SheetDescription>
        </SheetHeader>

        <div className="mx-5 mt-4">
          <SegmentedChoice
            label="Order type"
            value={cart.orderType}
            onValueChange={cart.setOrderType}
            className="w-full"
            options={[
              {
                value: "delivery",
                label: "Delivery",
                icon: <Bike className="h-4 w-4" aria-hidden />,
              },
              {
                value: "collection",
                label: "Pickup",
                icon: <Store className="h-4 w-4" aria-hidden />,
              },
            ]}
          />
        </div>

        {openNow === false && (
          <div className="mx-5 mt-3 flex items-start gap-2.5 rounded-xl border border-warning/40 bg-warning/10 p-3 text-xs text-foreground">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-warning-foreground" aria-hidden />
            <p>
              <span className="font-bold">We're closed right now.</span> You can still order; we'll
              confirm it when we open at {shop.opensLabel}.
            </p>
          </div>
        )}

        {cart.lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
            <img
              src={emptyCart}
              alt=""
              width={454}
              height={337}
              className="h-auto w-full max-w-[18rem] mix-blend-multiply"
            />
            <p className="text-base font-semibold text-foreground">Your cart is empty</p>
            <Button
              asChild
              size="lg"
              className="min-h-12 px-6 font-bold"
              onClick={() => cart.setOpen(false)}
            >
              <Link to="/menu">Explore the menu</Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-6">
              <ul className="divide-y divide-border px-5" aria-label="Items in your cart">
                {cart.lines.map((l) => (
                  <CartItem key={l.key} line={l} />
                ))}
              </ul>
              <Addons />
            </div>

            <div className="space-y-2.5 border-t border-border bg-card p-4 sm:p-5 shadow-[0_-4px_20px_rgba(0,0,0,0.05)] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
              {isDelivery && (
                <div className="space-y-1.5 rounded-xl border border-border/80 bg-surface/60 p-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2 font-semibold">
                    {isBelowMin ? (
                      <span className="text-foreground">Add Rs. {diffMin} more for delivery</span>
                    ) : (
                      <span className="font-bold text-success-text">
                        ✓ Delivery minimum reached
                      </span>
                    )}
                    <span className="font-price font-bold text-foreground">
                      {formatRs(Math.min(cart.subtotal, MIN_ORDER_DELIVERY))} /{" "}
                      {formatRs(MIN_ORDER_DELIVERY)}
                    </span>
                  </div>
                  <div
                    className="h-1.5 w-full overflow-hidden rounded-full bg-border/60"
                    role="progressbar"
                    aria-label="Delivery minimum"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={pct}
                  >
                    <div
                      className={cn(
                        "h-full transition-[width] duration-300",
                        isBelowMin ? "bg-primary-cta" : "bg-success",
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  {isBelowMin && (
                    <p className="pt-0.5 text-[11px] text-muted-foreground">
                      Or{" "}
                      <button
                        type="button"
                        onClick={() => cart.setOrderType("collection")}
                        className="inline-flex min-h-6 cursor-pointer items-center font-bold text-primary-text underline"
                      >
                        switch to pickup (no minimum)
                      </button>
                    </p>
                  )}
                </div>
              )}

              <div className="flex justify-between items-baseline text-sm font-semibold text-foreground">
                <span>Subtotal</span>
                <span className="font-price text-base font-bold">{formatRs(cart.subtotal)}</span>
              </div>
              {isDelivery && (
                <p className="text-[11px] text-muted-foreground leading-tight">
                  {freeDelivery
                    ? "Delivery is free right now."
                    : `Delivery from Rs. ${DELIVERY_FEE_FROM}, confirmed by phone for your area.`}
                </p>
              )}

              <Button
                asChild
                variant="pill"
                size="lg"
                className="h-11 sm:h-12 w-full text-base font-bold shadow-xs"
                onClick={() => {
                  trackEvent("begin_checkout", { value: cart.subtotal, method: "web" });
                  cart.setOpen(false);
                }}
              >
                <Link to="/checkout">Checkout · {formatRs(cart.subtotal)}</Link>
              </Button>
              <a
                href={buildWhatsAppMessage(cart, shop.whatsappUrl)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  trackEvent("begin_checkout", { value: cart.subtotal, method: "whatsapp" });
                  cart.setOpen(false);
                }}
                className="flex h-9 items-center justify-center gap-1.5 rounded-full text-xs font-semibold text-emerald-800 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <MessageCircle className="h-3.5 w-3.5" aria-hidden /> Prefer WhatsApp? Order there
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

export function CartItem({ line }: { line: CartLine }) {
  const cart = useCart();
  const details = lineDetails(line);
  const photo = isPhotoAsset(line.image) || /^https?:/.test(line.image);
  return (
    <li className="flex items-center gap-3 py-3">
      {line.image ? (
        <img
          src={cardImage(line.image)}
          alt=""
          className={cn(
            "h-14 w-14 shrink-0 rounded-xl border border-border bg-white shadow-2xs",
            photo ? "object-cover" : "object-contain p-1",
          )}
          loading="lazy"
          width={56}
          height={56}
        />
      ) : (
        <span
          className="h-14 w-14 shrink-0 rounded-xl border border-border bg-surface"
          aria-hidden
        />
      )}
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-sm leading-tight text-foreground truncate">{line.name}</p>
        {details && <p className="mt-0.5 truncate text-xs text-muted-foreground">{details}</p>}
        <div className="mt-2 flex items-center justify-between gap-2">
          {/* Compact Stepper */}
          <div className="flex items-center rounded-lg border border-border bg-surface">
            <button
              type="button"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-l-lg text-foreground hover:text-primary-text focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary"
              aria-label={`Decrease quantity of ${line.name}`}
              onClick={() => cart.setQty(line.key, line.quantity - 1)}
            >
              <Minus className="h-3.5 w-3.5" aria-hidden />
            </button>
            <span className="w-6 text-center text-xs font-bold tabular-nums">{line.quantity}</span>
            <button
              type="button"
              disabled={line.quantity >= MAX_LINE_QTY}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-r-lg text-foreground hover:text-primary-text focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary disabled:opacity-40"
              aria-label={`Increase quantity of ${line.name}`}
              onClick={() => cart.setQty(line.key, line.quantity + 1)}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden />
            </button>
          </div>
          <span className="font-price font-bold text-sm text-foreground">
            {formatRs(line.unitPrice * line.quantity)}
          </span>
        </div>
      </div>
      <button
        type="button"
        aria-label={`Remove ${line.name} from cart`}
        className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center self-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive transition-colors"
        onClick={() => cart.remove(line.key)}
      >
        <Trash2 className="h-4 w-4" aria-hidden />
      </button>
    </li>
  );
}
