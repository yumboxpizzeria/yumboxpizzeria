import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import {
  Menu as MenuIcon,
  Search,
  ShoppingBag,
  X,
  Phone,
  MapPin,
  Clock,
  Tag,
  Bike,
  Store,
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
import { useCart } from "@/lib/cart";
import { settingsQuery } from "@/lib/menu";
import { telHref, useOpenNow, useShop } from "@/lib/shop";
import { cn } from "@/lib/utils";
import { Logo } from "./Logo";
import { NAV } from "./nav";
import { SegmentedChoice } from "./ChoiceChips";

const MOBILE_NAV = [
  { to: "/", label: "Home", Icon: House },
  { to: "/menu", label: "Menu", Icon: Utensils },
  { to: "/deals", label: "Deals", Icon: Tag },
  { to: "/track-order", label: "Track Order", Icon: PackageSearch },
  { to: "/about", label: "About", Icon: Info },
  { to: "/contact", label: "Contact", Icon: Phone },
] as const;

export function AnnouncementBar() {
  const { data } = useQuery(settingsQuery);
  const shop = useShop();
  const open = useOpenNow();
  const a = data?.announcement;
  if (!a?.enabled) return null;
  // A leading emoji duplicates the tag icon, so it is dropped from the visible text.
  const dealText = a.text.replace(/^\p{Extended_Pictographic}️?\s*/u, "");

  return (
    <aside aria-label="Announcement" className="bg-secondary text-secondary-foreground">
      <div className="mx-auto flex min-h-10 max-w-7xl items-center justify-between gap-3 px-4 py-1.5 text-sm font-semibold sm:px-6 lg:px-8">
        <Link
          to="/deals"
          className="group flex min-h-8 min-w-0 items-center gap-2 hover:opacity-95"
          aria-label={`${dealText}. View deals.`}
        >
          <Tag className="h-4 w-4 shrink-0 text-primary" aria-hidden />
          <span className="truncate">{dealText}</span>
          <span className="hidden shrink-0 rounded-full bg-primary-cta px-2.5 py-0.5 text-xs font-bold text-white sm:inline-flex">
            View deals →
          </span>
        </Link>
        <div className="flex shrink-0 items-center gap-3 text-xs sm:text-sm">
          {open !== null && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-bold">
              <span
                className={cn(
                  "h-2 w-2 rounded-full",
                  open ? "bg-emerald-400 motion-safe:animate-pulse" : "bg-amber-400",
                )}
                aria-hidden
              />
              {open ? `Open now · until ${shop.closesLabel}` : `Closed · opens ${shop.opensLabel}`}
            </span>
          )}
          {a.subtext && (
            <span className="hidden items-center gap-1.5 text-secondary-foreground/80 lg:flex">
              <MapPin className="h-3.5 w-3.5" aria-hidden />
              {a.subtext}
            </span>
          )}
        </div>
      </div>
    </aside>
  );
}

function useHeaderScroll() {
  const [scrolled, setScrolled] = useState(false);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    let last = window.scrollY;
    let ticking = false;
    const update = () => {
      const y = window.scrollY;
      setScrolled(y > 50);
      let next: boolean | null = null;
      if (y <= 60) next = true;
      else if (y > last + 12) next = false;
      else if (y < last - 12) next = true;
      if (next !== null) {
        setVisible(next);
        document.documentElement.dataset["headerHidden"] = String(!next);
      }
      if (next !== null || y <= 60) last = y;
      ticking = false;
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return { scrolled, visible };
}

function SearchBox({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  return (
    <div className="absolute inset-x-0 top-0 z-20 flex h-full items-center bg-card px-4 sm:relative sm:inset-auto sm:h-auto sm:bg-transparent sm:px-0">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          onClose();
          navigate({ to: "/menu", search: { q: q.trim() || undefined } });
        }}
        className="flex w-full items-center gap-2 sm:w-auto"
      >
        <input
          autoFocus
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && onClose()}
          placeholder="Search pizzas, burgers…"
          aria-label="Search the menu"
          className="h-11 w-full rounded-full border border-border bg-surface px-4 text-base outline-none focus:border-primary-cta focus-visible:ring-2 focus-visible:ring-primary sm:w-60 sm:text-sm"
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-11 w-11 shrink-0"
          aria-label="Close search"
          onClick={onClose}
        >
          <X aria-hidden />
        </Button>
      </form>
    </div>
  );
}

export function Header() {
  const cart = useCart();
  const shop = useShop();
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const { scrolled, visible } = useHeaderScroll();
  const [pop, setPop] = useState(false);
  const prevCount = useRef(cart.count);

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

  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b border-border transition-[transform,box-shadow,background-color] duration-300 ease-out motion-reduce:transition-none",
        scrolled ? "bg-card/95 shadow-md backdrop-blur-md" : "bg-card shadow-xs",
        !visible && "-translate-y-full lg:translate-y-0",
      )}
    >
      <div className="relative mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6 lg:h-20 lg:gap-5 lg:px-8">
        <Link
          to="/"
          aria-label="YUMBOX home"
          className="shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <Logo />
        </Link>

        <SegmentedChoice
          label="Delivery or pickup"
          size="sm"
          value={cart.orderType}
          onValueChange={cart.setOrderType}
          className="hidden md:inline-grid"
          options={[
            {
              value: "delivery",
              label: "Delivery",
              icon: <Bike className="h-3.5 w-3.5" aria-hidden />,
            },
            {
              value: "collection",
              label: "Pickup",
              icon: <Store className="h-3.5 w-3.5" aria-hidden />,
            },
          ]}
        />

        <nav aria-label="Main" className="mx-auto hidden gap-5 lg:flex xl:gap-8">
          {NAV.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              activeOptions={{ exact: n.to === "/" }}
              className="relative py-2 text-[15px] font-semibold text-foreground transition-colors after:absolute after:inset-x-0 after:-bottom-0.5 after:h-0.5 after:rounded-full after:bg-primary after:opacity-0 hover:text-primary-text data-[status=active]:text-primary-text data-[status=active]:after:opacity-100"
            >
              {n.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1 lg:ml-0">
          {searching ? (
            <SearchBox onClose={() => setSearching(false)} />
          ) : (
            <Button
              variant="ghost"
              size="icon"
              className="h-11 w-11 shrink-0"
              aria-label="Search the menu"
              onClick={() => setSearching(true)}
            >
              <Search className="!size-5" aria-hidden />
            </Button>
          )}

          <Button
            id="global-cart-icon"
            variant="ghost"
            size="icon"
            aria-label={
              cart.count
                ? `Open cart, ${cart.count} ${cart.count === 1 ? "item" : "items"}`
                : "Open cart, empty"
            }
            className="relative h-11 w-11 shrink-0"
            onClick={() => cart.setOpen(true)}
          >
            <ShoppingBag className="!size-5" aria-hidden />
            {cart.count > 0 && (
              <span
                aria-hidden
                className={cn(
                  "absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary-cta px-1 text-[11px] font-bold text-white shadow-xs transition-transform duration-300 ease-out",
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
            className="hidden h-11 w-11 shrink-0 min-[360px]:inline-flex xl:hidden"
          >
            <Link to="/track-order" aria-label="Track order">
              <PackageSearch className="!size-5" aria-hidden />
            </Link>
          </Button>
          <Link
            to="/track-order"
            className="hidden h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-foreground transition-colors hover:bg-surface hover:text-primary-text xl:inline-flex"
          >
            <PackageSearch className="h-4 w-4" aria-hidden /> Track Order
          </Link>

          <Button asChild variant="pill" className="ml-1.5 hidden min-h-11 sm:inline-flex">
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

          <nav aria-label="Mobile" className="flex-1 overflow-y-auto overscroll-contain px-3 py-3">
            <div className="mb-3 px-1">
              <SegmentedChoice
                label="Delivery or pickup"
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

            <div className="mt-6 space-y-3 rounded-2xl bg-surface p-4 text-sm">
              <a
                href={telHref(shop.phone)}
                className="flex min-h-8 items-center gap-3 font-semibold"
              >
                <Phone className="h-4 w-4 text-primary-text" aria-hidden />
                {shop.phone}
              </a>
              <p className="flex items-center gap-3 text-subtle">
                <Clock className="h-4 w-4 text-primary-text" aria-hidden />
                {shop.hours}
              </p>
              <p className="flex items-start gap-3 text-subtle">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary-text" aria-hidden />
                {shop.address}
              </p>
            </div>
          </nav>

          <div className="shrink-0 border-t border-border p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <a
              href={shop.whatsappOrderUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-emerald-700 text-base font-bold text-white shadow-card transition-colors hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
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
