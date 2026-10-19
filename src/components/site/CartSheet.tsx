import { Link } from "@tanstack/react-router";
import { Minus, Plus, Trash2, ShoppingBag, MessageCircle, Clock } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { useCart } from "@/lib/cart";
import { formatRs } from "@/lib/menu";
import { DELIVERY_FEE_FROM, MIN_ORDER_DELIVERY, WHATSAPP_NUMBER, isOpenNow } from "@/lib/config";
import { trackEvent } from "@/lib/analytics";
import { cn } from "@/lib/utils";

function buildWhatsAppMessage(cart: ReturnType<typeof useCart>): string {
  const itemsText = cart.lines
    .map((l) => {
      const details = [l.variantName, ...l.optionNames].filter(Boolean).join(", ");
      const extra = details ? ` (${details})` : "";
      return `• ${l.quantity}x ${l.name}${extra} - ${formatRs(l.unitPrice * l.quantity)}`;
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

  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

export function CartSheet() {
  const cart = useCart();
  if (!cart.open) return null;

  const openNow = isOpenNow();
  const isDelivery = cart.orderType === "delivery";
  const isBelowMin = isDelivery && cart.subtotal < MIN_ORDER_DELIVERY;
  const diffMin = MIN_ORDER_DELIVERY - cart.subtotal;

  return (
    <Sheet open={cart.open} onOpenChange={cart.setOpen}>
      <SheetContent className="flex h-dvh max-h-dvh w-full flex-col gap-0 border-border bg-card p-0 sm:max-w-md overscroll-contain">
        <SheetHeader className="border-b border-border p-5">
          <SheetTitle className="font-display text-xl">Your cart</SheetTitle>
        </SheetHeader>

        {/* Closed Hours Notice inside Cart */}
        {!openNow && (
          <div className="mx-5 mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
            <Clock className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" aria-hidden />
            <div>
              <span className="font-bold">We are closed right now.</span>
              <p className="mt-0.5">Orders placed now will be prepared when we open at 12:00 PM.</p>
            </div>
          </div>
        )}

        {cart.lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
            <span className="flex h-24 w-24 items-center justify-center rounded-full bg-surface">
              <ShoppingBag className="h-12 w-12 text-border" strokeWidth={1.5} />
            </span>
            <div>
              <p className="text-lg font-semibold">Your cart is empty</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Looks like you haven't added any delicious food yet.
              </p>
            </div>
            <Button
              asChild
              size="lg"
              className="min-h-12 font-bold px-6"
              onClick={() => cart.setOpen(false)}
            >
              <Link to="/menu">Explore Menu</Link>
            </Button>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-border overflow-y-auto px-5 overscroll-contain">
              {cart.lines.map((l) => (
                <CartItem key={l.key} line={l} />
              ))}
            </ul>

            <div className="space-y-3.5 border-t border-border p-5 bg-card">
              {/* Delivery Minimum Progress Bar */}
              {isDelivery && (
                <div className="space-y-1.5 rounded-xl border border-border/80 bg-surface/60 p-3 text-xs">
                  <div className="flex justify-between items-center font-semibold">
                    {isBelowMin ? (
                      <span className="text-amber-800 dark:text-amber-300">
                        Add Rs. {diffMin} more to reach minimum delivery order
                      </span>
                    ) : (
                      <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                        ✓ Minimum delivery order reached
                      </span>
                    )}
                    <span className="font-price font-bold text-foreground">
                      Rs. {Math.min(cart.subtotal, MIN_ORDER_DELIVERY)} / Rs. {MIN_ORDER_DELIVERY}
                    </span>
                  </div>

                  <div className="h-2 w-full overflow-hidden rounded-full bg-border/60">
                    <div
                      className={cn(
                        "h-full transition-all duration-300",
                        cart.subtotal >= MIN_ORDER_DELIVERY ? "bg-emerald-500" : "bg-primary",
                      )}
                      style={{
                        width: `${Math.min(100, Math.round((cart.subtotal / MIN_ORDER_DELIVERY) * 100))}%`,
                      }}
                    />
                  </div>

                  {isBelowMin && (
                    <p className="text-[11px] text-muted-foreground pt-0.5">
                      Or{" "}
                      <button
                        type="button"
                        onClick={() => cart.setOrderType("collection")}
                        className="font-bold text-primary-text underline hover:text-primary cursor-pointer"
                      >
                        switch to store pickup (no minimum order)
                      </button>
                    </p>
                  )}
                </div>
              )}

              <div className="flex justify-between text-sm font-medium text-foreground">
                <span>Subtotal</span>
                <span className="font-price font-bold text-base">{formatRs(cart.subtotal)}</span>
              </div>

              <p className="text-xs text-muted-foreground">
                Standard delivery from Rs. {DELIVERY_FEE_FROM} • Minimum delivery order Rs.{" "}
                {MIN_ORDER_DELIVERY} in Peshawar.
              </p>

              <div className="space-y-2 pt-1">
                <Button
                  asChild
                  variant="pill"
                  size="lg"
                  className="w-full font-bold min-h-12 text-base shadow-card"
                  onClick={() => {
                    trackEvent("begin_checkout", { value: cart.subtotal, method: "web" });
                    cart.setOpen(false);
                  }}
                >
                  <Link to="/checkout">Checkout · {formatRs(cart.subtotal)}</Link>
                </Button>

                {/* Secondary WhatsApp Ordering Button */}
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="w-full font-bold min-h-11 text-sm border-emerald-500/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 cursor-pointer"
                  onClick={() => {
                    trackEvent("begin_checkout", { value: cart.subtotal, method: "whatsapp" });
                    cart.setOpen(false);
                  }}
                >
                  <a href={buildWhatsAppMessage(cart)} target="_blank" rel="noopener noreferrer">
                    <MessageCircle className="h-4 w-4 mr-1 text-emerald-600" /> Order via WhatsApp{" "}
                    <span dir="rtl" className="font-normal text-xs font-['Noto_Sans_Arabic'] ml-1">
                      (واٹس ایپ آرڈر)
                    </span>
                  </a>
                </Button>
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

export function CartItem({ line }: { line: ReturnType<typeof useCart>["lines"][number] }) {
  const cart = useCart();
  return (
    <li className="flex gap-3 py-4">
      <img
        src={line.image}
        alt={line.name}
        className="h-16 w-16 rounded-xl border border-border bg-card object-contain p-1 shrink-0"
        loading="lazy"
        width={64}
        height={64}
      />
      <div className="min-w-0 flex-1">
        <p className="font-semibold leading-tight text-foreground">{line.name}</p>
        {(line.variantName || line.optionNames.length > 0) && (
          <p className="mt-0.5 text-xs text-muted-foreground">
            {[line.variantName, ...line.optionNames].filter(Boolean).join(" · ")}
          </p>
        )}
        <div className="mt-2.5 flex items-center justify-between gap-2">
          {/* Quantity Controls with min 44x44px Touch Target */}
          <div className="flex items-center rounded-xl border border-border bg-surface">
            <button
              className="flex min-h-11 min-w-11 items-center justify-center text-foreground hover:text-primary active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary rounded-l-xl"
              aria-label={`Decrease quantity of ${line.name}`}
              onClick={() => cart.setQty(line.key, line.quantity - 1)}
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="w-8 text-center text-xs font-bold">{line.quantity}</span>
            <button
              className="flex min-h-11 min-w-11 items-center justify-center text-foreground hover:text-primary active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary rounded-r-xl"
              aria-label={`Increase quantity of ${line.name}`}
              onClick={() => cart.setQty(line.key, line.quantity + 1)}
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
          <span className="font-price font-bold text-foreground">
            {formatRs(line.unitPrice * line.quantity)}
          </span>
        </div>
      </div>
      {/* Remove Button with min 44x44px Touch Target */}
      <button
        aria-label={`Remove ${line.name} from cart`}
        className="flex min-h-11 min-w-11 items-center justify-center rounded-xl text-muted-foreground hover:bg-destructive/10 hover:text-destructive active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-destructive shrink-0 self-start"
        onClick={() => cart.remove(line.key)}
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </li>
  );
}
