import { Link, useNavigate, useLocation } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import {
  Menu as MenuIcon,
  Search,
  ShoppingBag,
  X,
  Phone,
  MapPin,
  Clock,
  Mail,
  Tag,
  Bike,
  Store,
  Check,
  Star,
  PackageSearch,
  MessageCircle,
  House,
  Utensils,
  Info,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useCart } from "@/lib/cart";
import { settingsQuery, formatRs } from "@/lib/menu";
import {
  DELIVERY_FEE_FROM,
  MIN_ORDER_DELIVERY,
  isOpenNow,
  SHOP_ADDRESS,
  SHOP_PHONE,
  GOOGLE_REVIEWS_URL,
  GOOGLE_MAPS_URL,
  WHATSAPP_ORDER_URL,
  formatAddress,
} from "@/lib/config";
import { trackEvent } from "@/lib/analytics";
import { useFreeDelivery } from "@/lib/delivery";
import { PageTransition } from "@/components/motion/PageTransition";
import { CartSheet } from "./CartSheet";
import { DealPopup } from "./DealPopup";
import yumboxIcon from "@/assets/yumbox-icon-dark.webp";
import yumboxWordmark from "@/assets/yumbox-wordmark-dark.webp";
import yumboxLogo from "@/assets/yumbox-logo-dark.webp";
import yumboxLogoLight from "@/assets/yumbox-logo.webp";

const nav = [
  { to: "/", label: "Home" },
  { to: "/menu", label: "Menu" },
  { to: "/about", label: "About" },
  { to: "/deals", label: "Offers" },
  { to: "/contact", label: "Contact" },
] as const;

const MOBILE_NAV = [
  { to: "/", label: "Home", Icon: House },
  { to: "/menu", label: "Menu", Icon: Utensils },
  { to: "/deals", label: "Deals & Offers", Icon: Tag },
  { to: "/about", label: "About Us", Icon: Info },
  { to: "/track-order", label: "Track Order", Icon: PackageSearch },
  { to: "/contact", label: "Contact Us", Icon: Phone },
] as const;

const LOGO_SIZES = {
  sm: { icon: "h-8", word: "h-[13px]", gap: "gap-1.5" },
  md: { icon: "h-9 lg:h-11", word: "h-[15px] lg:h-[19px]", gap: "gap-2" },
  lg: { icon: "h-14", word: "h-6", gap: "gap-2.5" },
} as const;

export type LogoSize = keyof typeof LOGO_SIZES;

/** The real YUMBOX mark: pizza-box icon plus the YUMBOX wordmark. */
export function Logo({ size = "md" }: { size?: LogoSize }) {
  const s = LOGO_SIZES[size];
  return (
    <span className={`inline-flex items-center ${s.gap}`}>
      <img src={yumboxIcon} alt="YUMBOX" className={`${s.icon} w-auto`} width={396} height={452} />
      <img
        src={yumboxWordmark}
        alt=""
        aria-hidden
        className={`${s.word} w-auto`}
        width={774}
        height={137}
      />
    </span>
  );
}

/** Stacked logo: icon above the YUMBOX wordmark, as on the brand artwork. */
export function LogoStacked({ className = "h-40" }: { className?: string | undefined }) {
  return (
    <img src={yumboxLogo} alt="YUMBOX" className={`w-auto ${className}`} width={782} height={625} />
  );
}

function AnnouncementBar() {
  const { data } = useQuery(settingsQuery);
  const a = data?.announcement;
  const open = isOpenNow();
  if (!a?.enabled) return null;
  const dealText = a.text.replace(/^🔥\s*/, "");

  return (
    <aside aria-label="Announcement" className="bg-primary text-secondary">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 py-2 text-sm font-semibold">
        <Link
          to="/deals"
          className="group flex min-w-0 items-center gap-2 hover:opacity-95"
          aria-label={`${dealText}. View today's offers.`}
        >
          <Tag className="h-4 w-4 shrink-0" aria-hidden />
          <span className="truncate">{dealText}</span>
          <span className="hidden shrink-0 rounded-full bg-secondary px-2 py-0.5 text-xs font-bold text-secondary-foreground sm:inline-flex">
            View Offers →
          </span>
        </Link>
        <div className="flex shrink-0 items-center gap-3 text-xs sm:text-sm">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/40 px-2.5 py-0.5 text-xs font-bold">
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                open ? "bg-emerald-700 motion-safe:animate-pulse" : "bg-amber-800",
              )}
              aria-hidden
            />
            {open ? "Open Now (until 4 AM)" : "Closed • Opens 12 PM"}
          </span>
          {a.subtext && (
            <span className="hidden items-center gap-1.5 md:flex">
              <MapPin className="h-3.5 w-3.5" aria-hidden />
              {a.subtext}
            </span>
          )}
        </div>
      </div>
    </aside>
  );
}

function Header() {
  const cart = useCart();
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const [headerVisible, setHeaderVisible] = useState(true);
  const [pop, setPop] = useState(false);
  const prevCount = useRef(cart.count);
  const lastScrollY = useRef(0);

  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const currentY = window.scrollY;
          setScrolled(currentY > 50);

          if (currentY <= 60) {
            setHeaderVisible(true);
            document.documentElement.dataset["headerHidden"] = "false";
          } else if (currentY > lastScrollY.current + 12) {
            // Scrolling down
            setHeaderVisible(false);
            document.documentElement.dataset["headerHidden"] = "true";
          } else if (currentY < lastScrollY.current - 12) {
            // Scrolling up
            setHeaderVisible(true);
            document.documentElement.dataset["headerHidden"] = "false";
          }
          lastScrollY.current = currentY;
          ticking = false;
        });
        ticking = true;
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 50);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  useEffect(() => {
    if (cart.count > prevCount.current) {
      setPop(true);
      const t = setTimeout(() => setPop(false), 350);
      prevCount.current = cart.count;
      return () => clearTimeout(t);
    }
    prevCount.current = cart.count;
    return undefined;
  }, [cart.count]);

  useReveal();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearching(false);
    navigate({ to: "/menu", search: { q: q.trim() || undefined } });
  };

  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b border-border transition-all duration-300 ease-out",
        scrolled ? "bg-card/95 shadow-md backdrop-blur-md" : "bg-card shadow-xs",
        !headerVisible && "-translate-y-full lg:translate-y-0",
      )}
    >
      <div className="relative mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8 lg:h-20 lg:gap-5">
        <Link to="/" aria-label="YUMBOX home" className="shrink-0">
          <Logo />
        </Link>

        {/* Fulfillment toggle (Delivery / Pickup) */}
        <div
          role="radiogroup"
          aria-label="Order fulfillment mode"
          className="hidden items-center rounded-full border border-border bg-surface p-1 text-xs font-semibold md:flex"
        >
          <button
            type="button"
            role="radio"
            aria-checked={cart.orderType === "delivery"}
            onClick={() => cart.setOrderType("delivery")}
            className={cn(
              "flex items-center gap-1.5 rounded-full px-3 py-1 transition-all cursor-pointer",
              cart.orderType === "delivery"
                ? "bg-card text-primary shadow-xs font-bold"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Bike className="h-3.5 w-3.5" aria-hidden />
            <span>Delivery</span>
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={cart.orderType === "collection"}
            onClick={() => cart.setOrderType("collection")}
            className={cn(
              "flex items-center gap-1.5 rounded-full px-3 py-1 transition-all cursor-pointer",
              cart.orderType === "collection"
                ? "bg-card text-primary shadow-xs font-bold"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Store className="h-3.5 w-3.5" aria-hidden />
            <span>Pickup</span>
          </button>
        </div>

        <nav className="mx-auto hidden gap-5 lg:flex xl:gap-8">
          {nav.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              activeOptions={{ exact: n.to === "/" }}
              className="relative py-2 text-[15px] font-semibold text-foreground transition-colors hover:text-primary after:absolute after:inset-x-0 after:-bottom-0.5 after:h-0.5 after:rounded-full after:bg-primary after:opacity-0 data-[status=active]:text-primary data-[status=active]:after:opacity-100"
            >
              {n.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1.5 lg:ml-0">
          {searching ? (
            <div className="absolute inset-x-0 top-0 z-20 flex h-full items-center bg-card px-4 sm:relative sm:inset-auto sm:h-auto sm:bg-transparent sm:px-0">
              <form onSubmit={submit} className="flex w-full items-center gap-2 sm:w-auto">
                <input
                  autoFocus
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search pizzas, burgers…"
                  aria-label="Search menu"
                  className="h-10 w-full rounded-full border border-border bg-surface px-4 text-sm outline-none focus:border-primary sm:w-56"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-10 w-10 shrink-0"
                  aria-label="Close search"
                  onClick={() => setSearching(false)}
                >
                  <X />
                </Button>
              </form>
            </div>
          ) : (
            <Button
              variant="ghost"
              size="icon"
              className="h-11 w-11 shrink-0"
              aria-label="Search menu"
              onClick={() => setSearching(true)}
            >
              <Search className="!size-5" />
            </Button>
          )}

          <Button
            id="global-cart-icon"
            variant="ghost"
            size="icon"
            aria-label={`Cart, ${cart.count} items`}
            className="relative h-11 w-11 shrink-0 transition-transform duration-200"
            onClick={() => cart.setOpen(true)}
          >
            <ShoppingBag className="!size-5" />
            {cart.count > 0 && (
              <span
                aria-live="polite"
                className={cn(
                  "absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground shadow-xs transition-transform duration-300 ease-out",
                  pop ? "scale-125" : "scale-100",
                )}
              >
                {cart.count}
              </span>
            )}
          </Button>

          <Button
            asChild
            variant="ghost"
            size="icon"
            className="hidden h-11 w-11 shrink-0 min-[360px]:inline-flex lg:hidden"
          >
            <Link to="/track-order" aria-label="Track order" title="Track order">
              <PackageSearch className="!size-5" />
            </Link>
          </Button>
          <Link
            to="/track-order"
            className="hidden h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-foreground transition-colors hover:bg-surface hover:text-primary-text xl:inline-flex"
          >
            <PackageSearch className="h-4 w-4" aria-hidden /> Track Order
          </Link>

          <Button asChild variant="pill" size="default" className="ml-1.5 hidden sm:inline-flex">
            <Link to="/menu">
              <ShoppingBag aria-hidden /> Order Now
            </Link>
          </Button>

          <button
            type="button"
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-foreground transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary lg:hidden"
            aria-label="Open menu"
            aria-haspopup="dialog"
            aria-expanded={open}
            onClick={() => setOpen(true)}
          >
            <MenuIcon className="h-6 w-6" aria-hidden />
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer (Radix dialog: focus trap, Esc, outside click, scroll lock) */}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="right"
          className="flex w-[88vw] max-w-[22rem] flex-col gap-0 border-border bg-card p-0 data-[state=closed]:duration-200 data-[state=open]:duration-300 sm:max-w-sm lg:hidden [&>button.absolute]:hidden"
        >
          <SheetTitle className="sr-only">Navigation menu</SheetTitle>
          <SheetDescription className="sr-only">
            Main site links and WhatsApp ordering
          </SheetDescription>

          <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-4">
            <Link to="/" aria-label="YUMBOX home" onClick={() => setOpen(false)}>
              <Logo />
            </Link>
            <SheetClose
              aria-label="Close menu"
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-foreground transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <X className="h-6 w-6" aria-hidden />
            </SheetClose>
          </div>

          <nav
            aria-label="Mobile navigation"
            className="flex-1 overflow-y-auto overscroll-contain px-3 py-3"
          >
            <ul className="space-y-1">
              {MOBILE_NAV.map(({ to, label, Icon }) => (
                <li key={to}>
                  <Link
                    to={to}
                    activeOptions={{ exact: to === "/" }}
                    onClick={() => setOpen(false)}
                    className="group flex min-h-12 items-center gap-3 rounded-xl px-3 text-base font-semibold text-foreground transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary data-[status=active]:bg-primary-soft data-[status=active]:text-primary-text"
                  >
                    <Icon
                      className="h-5 w-5 text-muted-foreground transition-colors group-data-[status=active]:text-primary-text"
                      aria-hidden
                    />
                    <span className="flex-1">{label}</span>
                    <ChevronRight
                      className="h-4 w-4 text-muted-foreground/60 group-data-[status=active]:text-primary-text"
                      aria-hidden
                    />
                  </Link>
                </li>
              ))}
            </ul>

            <MobileShopInfo />
          </nav>

          <div className="shrink-0 border-t border-border p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <a
              href={WHATSAPP_ORDER_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-primary-cta text-base font-bold text-white shadow-card transition-colors hover:bg-primary-cta-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              <MessageCircle className="h-5 w-5" aria-hidden /> Order on WhatsApp
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </div>
        </SheetContent>
      </Sheet>
    </header>
  );
}

function MobileShopInfo() {
  const { data } = useQuery(settingsQuery);
  const s = data?.shop;
  if (!s) return null;
  return (
    <div className="mt-8 space-y-3 rounded-2xl bg-surface p-4 text-sm">
      <a
        href={`tel:${s.phones[0]?.replace(/-/g, "")}`}
        className="flex items-center gap-3 font-semibold"
      >
        <Phone className="h-4 w-4 text-primary" />
        {s.phones[0]}
      </a>
      <p className="flex items-center gap-3 text-subtle">
        <Clock className="h-4 w-4 text-primary" />
        12:00 PM – 4:00 AM Daily
      </p>
      <p className="flex items-start gap-3 text-subtle">
        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        {formatAddress(s.address)}
      </p>
    </div>
  );
}

function Footer() {
  const freeDelivery = useFreeDelivery();
  const { data } = useQuery(settingsQuery);
  const s = data?.shop;
  const [termsOpen, setTermsOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  return (
    <footer className="mt-20 bg-secondary text-secondary-foreground">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:px-8 py-12 md:grid-cols-[1.2fr_1fr_1.5fr]">
        <div>
          <img
            src={yumboxLogoLight}
            alt="YUMBOX"
            className="h-28 w-auto"
            width={782}
            height={625}
          />
          <p className="mt-3 text-sm text-secondary-foreground/80">Fresh Food. Great Mood.</p>
        </div>
        <div>
          <p className="mb-4 font-display text-sm font-bold uppercase tracking-wider text-secondary-foreground">
            Quick Links
          </p>
          <div className="flex flex-col gap-2.5 text-sm">
            {nav.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                className="text-secondary-foreground/85 transition-colors hover:text-primary"
              >
                {n.label}
              </Link>
            ))}
            <Link
              to="/track-order"
              className="text-secondary-foreground/85 transition-colors hover:text-primary"
            >
              Track Order
            </Link>
          </div>
        </div>
        <div>
          <p className="mb-4 font-display text-sm font-bold uppercase tracking-wider text-secondary-foreground">
            Visit or Call
          </p>
          <ul className="space-y-3 text-sm text-secondary-foreground/85">
            <li className="flex gap-2.5">
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
              <span className="flex flex-wrap gap-x-2 gap-y-1">
                {(s?.phones?.length ? s.phones : [SHOP_PHONE]).map((ph, i, arr) => (
                  <span key={ph}>
                    <a
                      href={`tel:${ph.replace(/[\s-]/g, "")}`}
                      className="transition-colors hover:text-primary"
                    >
                      {ph}
                    </a>
                    {i < arr.length - 1 && (
                      <span className="ml-2 text-secondary-foreground/40" aria-hidden>
                        ·
                      </span>
                    )}
                  </span>
                ))}
              </span>
            </li>
            <li className="flex gap-2.5">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
              <a
                href={`mailto:${s?.email || "info@yumboxpizzeria.com"}`}
                className="break-all transition-colors hover:text-primary"
              >
                {s?.email || "info@yumboxpizzeria.com"}
              </a>
            </li>
            <li className="flex gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
              <a
                href={GOOGLE_MAPS_URL}
                target="_blank"
                rel="noreferrer"
                className="transition-colors hover:text-primary"
              >
                {formatAddress(s?.address || SHOP_ADDRESS)}
                <span className="sr-only"> (opens Google Maps)</span>
              </a>
            </li>
            <li className="flex gap-2.5">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
              <span>12:00 PM – 4:00 AM Daily</span>
            </li>
          </ul>

          <a
            href={WHATSAPP_ORDER_URL}
            target="_blank"
            rel="noreferrer"
            className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-emerald-700 px-4 text-sm font-bold text-white transition-colors hover:bg-emerald-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <MessageCircle className="h-4 w-4" aria-hidden /> Order on WhatsApp
            <span className="sr-only"> (opens in a new tab)</span>
          </a>

          <div className="mt-4">
            <a
              href={GOOGLE_REVIEWS_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-secondary-foreground/20 bg-secondary-foreground/5 px-3 py-1.5 text-xs font-semibold text-secondary-foreground/90 transition-all hover:bg-secondary-foreground/15 shadow-2xs"
            >
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              <span className="font-bold text-white">5.0</span>
              <span className="text-secondary-foreground/80">• 8 Google reviews</span>
            </a>
          </div>
        </div>
      </div>

      <div className="border-t border-secondary-foreground/15 py-5 px-4 sm:px-6 lg:px-8 text-center text-xs text-secondary-foreground/70 flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
        <span>© {new Date().getFullYear()} YUMBOX. All rights reserved.</span>
        <span aria-hidden>•</span>
        <span className="inline-flex items-center gap-1 font-semibold text-emerald-400">
          <Check className="h-3.5 w-3.5" aria-hidden /> 100% Halal Certified
        </span>
        <span aria-hidden>•</span>
        <button
          type="button"
          onClick={() => setTermsOpen(true)}
          className="hover:text-primary transition-colors cursor-pointer underline-offset-2 hover:underline"
        >
          Terms of Service
        </button>
        <span aria-hidden>•</span>
        <button
          type="button"
          onClick={() => setPrivacyOpen(true)}
          className="hover:text-primary transition-colors cursor-pointer underline-offset-2 hover:underline"
        >
          Privacy Policy
        </button>
      </div>

      {/* Terms of Service Dialog */}
      <Dialog open={termsOpen} onOpenChange={setTermsOpen}>
        <DialogContent className="max-w-lg max-h-[85dvh] overflow-y-auto overscroll-contain bg-card text-foreground">
          <DialogHeader>
            <DialogTitle className="font-display text-xl font-bold">Terms of Service</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-sm text-muted-foreground leading-relaxed">
            <div>
              <p className="font-semibold text-foreground">1. Delivery & Collection</p>
              <p>
                We deliver across Peshawar from 12:00 PM to 4:00 AM daily.{" "}
                {freeDelivery
                  ? "Delivery is currently free"
                  : `Standard delivery starts from Rs. ${DELIVERY_FEE_FROM}`}{" "}
                with a minimum order requirement of Rs. {MIN_ORDER_DELIVERY} for delivery orders.
                {!freeDelivery &&
                  " Specific delivery fees depend on delivery distance and are confirmed by phone prior to order dispatch."}
              </p>
            </div>
            <div>
              <p className="font-semibold text-foreground">2. Preparation & Modifications</p>
              <p>
                Every pizza, burger, and side is cooked fresh upon order confirmation. If you need
                to modify or cancel an order, please contact our support hotline immediately before
                kitchen preparation commences.
              </p>
            </div>
            <div>
              <p className="font-semibold text-foreground">3. Payment Methods</p>
              <p>
                We accept Cash on Delivery (COD), JazzCash, EasyPaisa, and Direct Card payment upon
                arrival or in-store collection.
              </p>
            </div>
            <div>
              <p className="font-semibold text-foreground">4. Halal Guarantee</p>
              <p>
                All meat, poultry, and ingredients used in our dishes are 100% Halal certified and
                prepared under strict hygiene guidelines.
              </p>
            </div>
            <div>
              <p className="font-semibold text-foreground">5. Quality Guarantee & Replacement</p>
              <p>
                We take great pride in our food quality and packaging. In the rare event of an
                incorrect, damaged, or spilled item, please contact our hotline on phone or WhatsApp
                (+92 331 2211795) within 30 minutes of delivery with a photo of the food and
                receipt, and our team will immediately arrange a fresh replacement or issue an order
                credit.
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Privacy Policy Dialog */}
      <Dialog open={privacyOpen} onOpenChange={setPrivacyOpen}>
        <DialogContent className="max-w-lg max-h-[85dvh] overflow-y-auto overscroll-contain bg-card text-foreground">
          <DialogHeader>
            <DialogTitle className="font-display text-xl font-bold">Privacy Policy</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-sm text-muted-foreground leading-relaxed">
            <div>
              <p className="font-semibold text-foreground">1. Customer Information We Collect</p>
              <p>
                When you place an order on YUMBOX, we collect your name, phone number, and delivery
                address. This information is strictly required to fulfill your food order and
                dispatch our rider to your location.
              </p>
            </div>
            <div>
              <p className="font-semibold text-foreground">2. Usage & Communication</p>
              <p>
                Your contact phone number is used exclusively for order status updates, delivery
                address confirmation, and rider contact during dispatch.
              </p>
            </div>
            <div>
              <p className="font-semibold text-foreground">3. Data Protection & Sharing</p>
              <p>
                We respect your privacy. We never sell, rent, or distribute customer details to
                third-party marketing services or unauthorized external parties.
              </p>
            </div>
            <div>
              <p className="font-semibold text-foreground">4. Questions & Inquiries</p>
              <p>
                For any inquiries regarding your order information or data privacy, please contact
                us directly at {s?.email || "info@yumboxpizzeria.com"} or call{" "}
                {s?.phones?.[0] || SHOP_PHONE}.
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </footer>
  );
}

function StickyMobileCartBar() {
  const cart = useCart();
  if (cart.count === 0 || cart.open) return null;

  return (
    <div
      id="mobile-cart-bar"
      className="fixed bottom-4 inset-x-4 z-40 lg:hidden animate-in slide-in-from-bottom-5 duration-200 motion-reduce:animate-none"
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
        aria-label={`View cart with ${cart.count} items, total ${formatRs(cart.subtotal)}`}
        className="w-full flex items-center justify-between rounded-full bg-primary hover:bg-primary-hover text-white px-5 py-3.5 shadow-lift font-bold cursor-pointer transition-all active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      >
        <span className="flex items-center gap-2.5">
          <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-black/25 px-2 text-xs font-bold text-white">
            {cart.count} {cart.count === 1 ? "item" : "items"}
          </span>
          <span className="text-sm font-bold flex items-center gap-1.5">
            <ShoppingBag className="h-4 w-4" aria-hidden /> View Cart
          </span>
        </span>
        <span className="flex items-center gap-1 font-price text-base font-bold">
          {formatRs(cart.subtotal)}
          <span aria-hidden>→</span>
        </span>
      </button>
    </div>
  );
}

export function SiteLayout({ children }: { children: ReactNode }) {
  const cart = useCart();
  return (
    <div
      className={cn("flex min-h-screen flex-col bg-background", cart.count > 0 && "pb-24 lg:pb-0")}
    >
      <AnnouncementBar />
      <Header />
      <main className="flex-1">
        <PageTransition>{children}</PageTransition>
      </main>
      <Footer />
      <StickyMobileCartBar />
      <CartSheet />
      <DealPopup />
    </div>
  );
}

/** Section heading: short orange rule above an uppercase Anton title, optional action on the right. */
export function SectionTitle({
  title,
  tagline,
  action,
}: {
  title: string;
  tagline?: string | undefined;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div className="min-w-0">
        <span className="mb-2 block h-[3px] w-9 rounded-full bg-primary" aria-hidden />
        <h2 className="text-xl sm:text-[28px] font-extrabold uppercase leading-tight tracking-[0.01em] text-foreground">
          {title}
        </h2>
        {tagline && (
          <p className="mt-1 text-sm text-muted-foreground max-sm:line-clamp-1">{tagline}</p>
        )}
      </div>
      {action}
    </div>
  );
}

function useReveal() {
  // Reveal animation disabled to ensure 100% reliability and immediate content visibility
}
