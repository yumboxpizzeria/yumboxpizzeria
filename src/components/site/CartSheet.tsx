import { Link } from "@tanstack/react-router";
import { Minus, Plus, Trash2, ShoppingBag } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { useCart } from "@/lib/cart";
import { formatRs } from "@/lib/menu";

export function CartSheet() {
  const cart = useCart();
  if (!cart.open) return null;
  return (
    <Sheet open={cart.open} onOpenChange={cart.setOpen}>
      <SheetContent className="flex w-full flex-col gap-0 border-border bg-card p-0 sm:max-w-md">
        <SheetHeader className="border-b border-border p-5">
          <SheetTitle className="font-display text-xl">Your cart</SheetTitle>
        </SheetHeader>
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
            <Button asChild size="lg" className="min-h-11" onClick={() => cart.setOpen(false)}>
              <Link to="/menu">Explore Menu</Link>
            </Button>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-border overflow-y-auto px-5">
              {cart.lines.map((l) => (
                <CartItem key={l.key} line={l} />
              ))}
            </ul>
            <div className="space-y-3 border-t border-border p-5">
              <div className="flex justify-between text-sm font-medium text-foreground">
                <span>Subtotal</span>
                <span className="font-price font-bold text-base">{formatRs(cart.subtotal)}</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Standard delivery from Rs. 100 • Minimum order Rs. 500 in Peshawar.
              </p>
              <Button
                asChild
                variant="pill"
                size="lg"
                className="w-full font-bold min-h-12 text-base"
                onClick={() => cart.setOpen(false)}
              >
                <Link to="/checkout">Checkout · {formatRs(cart.subtotal)}</Link>
              </Button>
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
        alt=""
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
          <div className="flex items-center rounded-lg border border-border bg-surface">
            <button
              className="flex h-8 w-8 items-center justify-center hover:text-primary active:scale-95"
              aria-label="Decrease quantity"
              onClick={() => cart.setQty(line.key, line.quantity - 1)}
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="w-7 text-center text-xs font-bold">{line.quantity}</span>
            <button
              className="flex h-8 w-8 items-center justify-center hover:text-primary active:scale-95"
              aria-label="Increase quantity"
              onClick={() => cart.setQty(line.key, line.quantity + 1)}
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
          <span className="font-price font-bold text-foreground">
            {formatRs(line.unitPrice * line.quantity)}
          </span>
        </div>
      </div>
      <button
        aria-label={`Remove ${line.name} from cart`}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive active:scale-95"
        onClick={() => cart.remove(line.key)}
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </li>
  );
}
