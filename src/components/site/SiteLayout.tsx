import { Link, useNavigate, useLocation } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Menu as MenuIcon, Search, ShoppingBag, X, Phone, MapPin, Clock, Mail, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCart } from "@/lib/cart";
import { settingsQuery } from "@/lib/menu";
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
      <img src={yumboxWordmark} alt="" aria-hidden className={`${s.word} w-auto`} width={774} height={137} />
    </span>
  );
}

/** Stacked logo: icon above the YUMBOX wordmark, as on the brand artwork. */
export function LogoStacked({ className = "h-40" }: { className?: string | undefined }) {
  return <img src={yumboxLogo} alt="YUMBOX" className={`w-auto ${className}`} width={782} height={625} />;
}

function AnnouncementBar() {
  const { data } = useQuery(settingsQuery);
  const a = data?.announcement;
  if (!a?.enabled) return null;
  return (
    <div className="bg-primary text-primary-foreground">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2 text-xs font-semibold sm:text-[13px]">
        <span className="flex min-w-0 items-center gap-2"><Tag className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{a.text.replace(/^🔥\s*/, "")}</span></span>
        {a.subtext && <span className="hidden shrink-0 items-center gap-1.5 md:flex"><MapPin className="h-3.5 w-3.5" />{a.subtext}</span>}
      </div>
    </div>
  );
}

function Header() {
  const cart = useCart();
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const [pop, setPop] = useState(false);
  const prevCount = useRef(cart.count);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 50);
    on(); window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => {
    if (cart.count > prevCount.current) { setPop(true); const t = setTimeout(() => setPop(false), 350); prevCount.current = cart.count; return () => clearTimeout(t); }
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
    <header className={cn("sticky top-0 z-40 border-b border-border transition-all duration-300 ease-out", scrolled ? "bg-card/90 shadow-md backdrop-blur-md" : "bg-card shadow-sm")}>
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 lg:h-20">
        <button className="lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}>
          <MenuIcon className="h-6 w-6" />
        </button>
        <Link to="/" aria-label="YUMBOX home"><Logo /></Link>
        <nav className="mx-auto hidden gap-8 lg:flex">
          {nav.map((n) => (
            <Link key={n.to} to={n.to} activeOptions={{ exact: n.to === "/" }}
              className="relative py-2 text-[15px] font-semibold text-foreground transition-colors hover:text-primary after:absolute after:inset-x-0 after:-bottom-0.5 after:h-0.5 after:rounded-full after:bg-primary after:opacity-0 data-[status=active]:text-primary data-[status=active]:after:opacity-100">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1 lg:ml-0">
          {searching ? (
            <form onSubmit={submit} className="flex items-center">
              <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search menu…" aria-label="Search menu"
                className="h-10 w-36 rounded-full border border-border bg-surface px-4 text-sm outline-none focus:border-primary sm:w-56" />
              <Button type="button" variant="ghost" size="icon" aria-label="Close search" onClick={() => setSearching(false)}><X /></Button>
            </form>
          ) : (
            <Button variant="ghost" size="icon" aria-label="Search" onClick={() => setSearching(true)}><Search className="!size-5" /></Button>
          )}
          <Button variant="ghost" size="icon" aria-label={`Cart, ${cart.count} items`} className="relative" onClick={() => cart.setOpen(true)}>
            <ShoppingBag className="!size-5" />
            {cart.count > 0 && (
              <span className={cn("absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground transition-transform duration-300 ease-out", pop ? "scale-125" : "scale-100")}>{cart.count}</span>
            )}
          </Button>
          <Button asChild variant="pill" className="ml-2 hidden sm:inline-flex"><Link to="/menu"><ShoppingBag /> Order Now</Link></Button>
        </div>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 bg-card lg:hidden">
          <div className="flex h-16 items-center justify-between border-b border-border px-4">
            <Logo />
            <button aria-label="Close menu" onClick={() => setOpen(false)}><X className="h-6 w-6" /></button>
          </div>
          <nav className="flex h-[calc(100dvh-4rem)] flex-col overflow-y-auto p-4">
            {[...nav, { to: "/track-order", label: "Track Order" } as const].map((n) => (
              <Link key={n.to} to={n.to} onClick={() => setOpen(false)} activeOptions={{ exact: n.to === "/" }}
                className="border-b border-border py-4 font-display text-xl font-semibold data-[status=active]:text-primary">{n.label}</Link>
            ))}
            <Button asChild variant="pill" size="lg" className="mt-6"><Link to="/menu" onClick={() => setOpen(false)}><ShoppingBag /> Order Now</Link></Button>
            <MobileShopInfo />
          </nav>
        </div>
      )}
    </header>
  );
}

function MobileShopInfo() {
  const { data } = useQuery(settingsQuery);
  const s = data?.shop;
  if (!s) return null;
  return (
    <div className="mt-8 space-y-3 rounded-2xl bg-surface p-4 text-sm">
      <a href={`tel:${s.phones[0]?.replace(/-/g, "")}`} className="flex items-center gap-3 font-semibold"><Phone className="h-4 w-4 text-primary" />{s.phones[0]}</a>
      <p className="flex items-center gap-3 text-subtle"><Clock className="h-4 w-4 text-primary" />{s.hours}</p>
      <p className="flex items-start gap-3 text-subtle"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{s.address}</p>
    </div>
  );
}

function Footer() {
  const { data } = useQuery(settingsQuery);
  const s = data?.shop;
  return (
    <footer className="mt-20 bg-secondary text-secondary-foreground">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 md:grid-cols-[1.2fr_1fr_1.5fr]">
        <div>
          <img src={yumboxLogoLight} alt="YUMBOX" className="h-28 w-auto" width={782} height={625} />
          <p className="mt-3 text-sm text-secondary-foreground/60">Fresh Food. Great Mood.</p>
        </div>
        <div>
          <p className="mb-4 font-display text-sm font-bold uppercase tracking-wider">Quick Links</p>
          <div className="flex flex-col gap-2 text-sm">
            {nav.map((n) => <Link key={n.to} to={n.to} className="text-secondary-foreground/65 transition-colors hover:text-primary">{n.label}</Link>)}
            <Link to="/track-order" className="text-secondary-foreground/65 transition-colors hover:text-primary">Track Order</Link>
            <Link to="/staff" className="text-secondary-foreground/65 transition-colors hover:text-primary">Staff login</Link>
          </div>
        </div>
        {s && (
          <div>
            <p className="mb-4 font-display text-sm font-bold uppercase tracking-wider">Visit or call</p>
            <ul className="space-y-3 text-sm text-secondary-foreground/75">
              <li className="flex gap-2"><Phone className="h-4 w-4 shrink-0 text-primary" />{s.phones.join(" · ")}</li>
              <li className="flex gap-2"><Mail className="h-4 w-4 shrink-0 text-primary" />{s.email}</li>
              <li className="flex gap-2"><MapPin className="h-4 w-4 shrink-0 text-primary" />{s.address}</li>
              <li className="flex gap-2"><Clock className="h-4 w-4 shrink-0 text-primary" />{s.hours}</li>
            </ul>
          </div>
        )}
      </div>
      <p className="border-t border-secondary-foreground/10 py-5 text-center text-xs text-secondary-foreground/50">© {new Date().getFullYear()} YUMBOX. All rights reserved.</p>
    </footer>
  );
}

export function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AnnouncementBar />
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
      <CartSheet />
      <DealPopup />
    </div>
  );
}

/** Section heading: short orange rule above an uppercase Anton title, optional action on the right. */
export function SectionTitle({ title, tagline, action }: { title: string; tagline?: string | undefined; action?: ReactNode }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div className="min-w-0">
        <span className="mb-2.5 block h-[3px] w-10 rounded-full bg-primary" aria-hidden />
        <h2 data-reveal className="text-[22px] font-extrabold uppercase leading-tight tracking-tight sm:text-[28px]">{title}</h2>
        {tagline && <p className="mt-1 text-sm text-muted-foreground">{tagline}</p>}
      </div>
      {action}
    </div>
  );
}

/** Fade/slide-up reveal for [data-reveal] elements (desktop only, respects reduced motion). */
function useReveal() {
  const loc = useLocation();
  useEffect(() => {
    if (!window.matchMedia("(min-width: 768px) and (prefers-reduced-motion: no-preference)").matches) return;
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-revealed"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -40px 0px" });
    const scan = () => document.querySelectorAll<HTMLElement>("[data-reveal]:not(.reveal-init)").forEach((el) => { el.classList.add("reveal-init"); io.observe(el); });
    scan();
    const mo = new MutationObserver(scan); mo.observe(document.body, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); };
  }, [loc.pathname]);
}
