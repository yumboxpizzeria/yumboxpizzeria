import { type ReactNode } from "react";
import { ShoppingBag } from "lucide-react";
import { useCart } from "@/lib/cart";
import { formatRs } from "@/lib/menu";
import { trackEvent } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { PageTransition } from "@/components/motion/PageTransition";
import { CartSheet } from "./CartSheet";
import { DealPopup } from "./DealPopup";
import { AnnouncementBar, Header } from "./Header";
import { Footer } from "./Footer";

export { Logo, LogoStacked, type LogoSize } from "./Logo";

function StickyMobileCartBar() {
  const cart = useCart();
  if (cart.count === 0 || cart.open) return null;
  return (
    <div
      id="mobile-cart-bar"
      className="fixed inset-x-4 bottom-4 z-40 animate-in duration-200 slide-in-from-bottom-5 motion-reduce:animate-none lg:hidden"
    >
      <button
        type="button"
        onClick={() => {
          trackEvent("begin_checkout", {
            step: "view_cart",
            count: cart.count,
            subtotal: cart.subtotal,
          });
          cart.setOpen(true);
        }}
        aria-label={`View cart: ${cart.count} ${cart.count === 1 ? "item" : "items"}, ${formatRs(cart.subtotal)}`}
        className="flex min-h-14 w-full cursor-pointer items-center justify-between rounded-full bg-primary-cta px-5 py-3 font-bold text-white shadow-lift transition-[background-color,transform] hover:bg-primary-cta-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:scale-[0.99]"
      >
        <span className="flex items-center gap-2.5">
          <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-black/25 px-2 text-xs font-bold">
            {cart.count} {cart.count === 1 ? "item" : "items"}
          </span>
          <span className="flex items-center gap-1.5 text-sm">
            <ShoppingBag className="h-4 w-4" aria-hidden /> View cart
          </span>
        </span>
        <span className="flex items-center gap-1 font-price text-base">
          {formatRs(cart.subtotal)}
          <span aria-hidden>→</span>
        </span>
      </button>
    </div>
  );
}

export function SiteLayout({
  children,
  hideCartBar = false,
}: {
  children: ReactNode;
  /** Checkout has its own sticky order bar, so the cart shortcut is hidden there. */
  hideCartBar?: boolean;
}) {
  const cart = useCart();
  return (
    <div
      className={cn(
        "flex min-h-screen flex-col bg-background",
        // Room for the fixed bottom bar (cart shortcut, or checkout's order bar).
        (cart.count > 0 || hideCartBar) && "pb-24 lg:pb-0",
      )}
    >
      <a
        href="#main"
        className="sr-only z-[60] rounded-full bg-secondary px-4 py-2 font-semibold text-secondary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>
      <AnnouncementBar />
      <Header />
      <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
        <PageTransition>{children}</PageTransition>
      </main>
      <Footer />
      {!hideCartBar && <StickyMobileCartBar />}
      <p className="sr-only" role="status" aria-live="polite">
        {cart.announcement}
      </p>
      <CartSheet />
      <DealPopup />
    </div>
  );
}

/** Section heading: short orange rule above the title, optional action on the right. */
export function SectionTitle({
  title,
  tagline,
  action,
  as: H = "h2",
  id,
}: {
  title: string;
  tagline?: string | undefined;
  action?: ReactNode;
  as?: "h1" | "h2";
  id?: string;
}) {
  return (
    <div className="mb-5 flex items-end justify-between gap-4 md:mb-6">
      <div className="min-w-0">
        <span className="mb-2 block h-[3px] w-9 rounded-full bg-primary" aria-hidden />
        <H id={id} className="text-xl leading-tight text-foreground sm:text-[28px]">
          {title}
        </H>
        {tagline && (
          <p className="mt-1 text-sm text-muted-foreground max-sm:line-clamp-1">{tagline}</p>
        )}
      </div>
      {action}
    </div>
  );
}
