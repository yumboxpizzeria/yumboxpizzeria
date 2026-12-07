import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  LayoutDashboard,
  ClipboardList,
  UtensilsCrossed,
  Sparkles,
  MapPin,
  Store,
  BarChart3,
  Wallet,
  Clock,
  Users,
  ShieldCheck,
  History,
  Monitor,
  LogOut,
  User,
  Bike,
} from "lucide-react";
import { lazy, Suspense, useEffect, useState } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/site/SiteLayout";
import { useStaffSession } from "@/lib/staff";
import { useQueueRealtime } from "@/components/pos/OrderQueue";
import { Dashboard } from "@/components/admin/Dashboard";
import { Loading } from "@/components/admin/ui";
import { cn } from "@/lib/utils";
import { PizzaLoader } from "@/components/site/PizzaLoader";

// Lazy-load secondary admin tabs on demand to drastically reduce initial bundle size
const Orders = lazy(() => import("@/components/admin/Orders").then((m) => ({ default: m.Orders })));
const Customers = lazy(() =>
  import("@/components/admin/Orders").then((m) => ({ default: m.Customers })),
);
const Menu = lazy(() => import("@/components/admin/Menu").then((m) => ({ default: m.Menu })));
const Deals = lazy(() => import("@/components/admin/Deals").then((m) => ({ default: m.Deals })));
const Areas = lazy(() => import("@/components/admin/Settings").then((m) => ({ default: m.Areas })));
const ShopSettings = lazy(() =>
  import("@/components/admin/Settings").then((m) => ({ default: m.ShopSettings })),
);
const Reports = lazy(() =>
  import("@/components/admin/Reports").then((m) => ({ default: m.Reports })),
);
const Expenses = lazy(() =>
  import("@/components/admin/Expenses").then((m) => ({ default: m.Expenses })),
);
const Foodpanda = lazy(() =>
  import("@/components/admin/Foodpanda").then((m) => ({ default: m.Foodpanda })),
);
const Shifts = lazy(() => import("@/components/admin/Staff").then((m) => ({ default: m.Shifts })));
const Riders = lazy(() => import("@/components/admin/Riders").then((m) => ({ default: m.Riders })));
const Staff = lazy(() => import("@/components/admin/Staff").then((m) => ({ default: m.Staff })));
const Audit = lazy(() => import("@/components/admin/Staff").then((m) => ({ default: m.Audit })));

const TABS = [
  { k: "dashboard", l: "Dashboard", icon: LayoutDashboard, g: "Operations" },
  { k: "orders", l: "Orders", icon: ClipboardList, g: "Operations" },
  { k: "riders", l: "Riders", icon: Bike, g: "Operations" },
  { k: "shifts", l: "Shifts", icon: Clock, g: "Operations" },
  { k: "menu", l: "Menu", icon: UtensilsCrossed, g: "Catalogue" },
  { k: "deals", l: "Deals", icon: Sparkles, g: "Catalogue" },
  { k: "areas", l: "Delivery areas", icon: MapPin, g: "Catalogue" },
  { k: "reports", l: "Reports", icon: BarChart3, g: "Money" },
  { k: "expenses", l: "Expenses", icon: Wallet, g: "Money" },
  { k: "foodpanda", l: "Foodpanda", icon: Bike, g: "Money" },
  { k: "settings", l: "Shop settings", icon: Store, g: "Store" },
  { k: "customers", l: "Customers", icon: Users, g: "Store" },
  { k: "staff", l: "Staff", icon: ShieldCheck, g: "Store", admin: true },
  { k: "audit", l: "Activity log", icon: History, g: "Store" },
] as const;
const GROUPS = ["Operations", "Catalogue", "Money", "Store"] as const;

type Tab = (typeof TABS)[number]["k"];

export const Route = createFileRoute("/admin")({
  ssr: false,
  validateSearch: z.object({ tab: z.enum(TABS.map((t) => t.k) as [Tab, ...Tab[]]).optional() }),
  head: () => ({
    meta: [
      { title: "Admin — YUMBOX Staff" },
      { name: "description", content: "YUMBOX owner and manager dashboard." },
      { property: "og:title", content: "Admin — YUMBOX Staff" },
      { property: "og:description", content: "YUMBOX owner and manager dashboard." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Admin,
});

function Admin() {
  const st = useStaffSession();
  if (st.loading)
    return (
      <Center>
        <div role="status" aria-label="Loading admin">
          <PizzaLoader />
        </div>
      </Center>
    );
  if (!st.session) {
    return (
      <Center>
        <div className="max-w-sm rounded-2xl border border-border bg-card p-6 text-center shadow-sm">
          <p className="font-semibold text-foreground">Sign-in required</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Please sign in to access the staff admin area.
          </p>
          <Button asChild className="mt-4 w-full">
            <Link to="/staff">Staff sign in</Link>
          </Button>
        </div>
      </Center>
    );
  }
  if (!st.isManager) {
    return (
      <Center>
        <div className="max-w-sm rounded-2xl border border-border bg-card p-6 text-center shadow-sm">
          <p className="font-semibold text-foreground">Restricted Access</p>
          <p className="mt-1 text-sm text-muted-foreground">
            The admin panel is reserved for store owners and managers.
          </p>
          {st.roles.length > 0 && (
            <Button asChild className="mt-4 w-full">
              <Link to="/pos">Go to POS Terminal</Link>
            </Button>
          )}
        </div>
      </Center>
    );
  }
  return (
    <Shell
      isAdmin={st.isAdmin}
      canCash={st.canCash}
      email={st.session.user.email ?? ""}
      myId={st.session.user.id}
    />
  );
}

function Shell({
  isAdmin,
  canCash,
  email,
  myId,
}: {
  isAdmin: boolean;
  canCash: boolean;
  email: string;
  myId: string;
}) {
  useQueueRealtime();
  const { tab = "dashboard" } = Route.useSearch();
  const nav = useNavigate({ from: "/admin" });
  const tabs = TABS.filter((t) => !("admin" in t) || isAdmin);

  const active = TABS.find((t) => t.k === tab);
  // Admin is client-only (ssr: false), so a media query can pick the one nav that fits.
  const wide = useMediaQuery("(min-width: 1024px)");

  return (
    <div className="min-h-screen bg-surface/60">
      {/* One sticky block: no hard-coded offsets, so a wrapped header never hides the tabs. */}
      <div className="sticky top-0 z-30 border-b border-border/80 bg-card/95 backdrop-blur-md">
        <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Logo size="sm" />
            <div className="hidden h-4 w-px bg-border sm:block" />
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-bold text-primary-text">
              {isAdmin ? "Admin / Owner" : "Manager"}
            </span>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <Button asChild size="sm" className="h-10 gap-1.5 font-semibold">
              <Link to="/pos">
                <Monitor className="h-4 w-4" aria-hidden />
                <span>Open POS</span>
              </Link>
            </Button>
            <div className="hidden items-center gap-1.5 rounded-lg border border-border/60 bg-surface/50 px-2.5 py-1 text-xs text-muted-foreground md:flex">
              <User className="h-3.5 w-3.5" aria-hidden />
              <span className="max-w-44 truncate font-medium text-foreground">{email}</span>
            </div>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => supabase.auth.signOut()}
              className="h-10 gap-1 text-xs text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
        </header>

        {/* Tabs strip: phones, tablets and small laptops */}
        {!wide && (
          <AdminNav
            tabs={tabs}
            tab={tab}
            onSelect={(k) => nav({ search: { tab: k } })}
            variant="strip"
          />
        )}
      </div>

      <div className="mx-auto flex w-full max-w-[1440px] gap-6 lg:px-6">
        {wide && (
          <AdminNav
            tabs={tabs}
            tab={tab}
            onSelect={(k) => nav({ search: { tab: k } })}
            variant="sidebar"
          />
        )}
        <main
          className="min-w-0 flex-1 p-4 sm:p-6 lg:px-0 lg:py-8"
          aria-label={active?.l ?? "Admin"}
        >
          <Suspense fallback={<Loading text="Loading section..." />}>
            {tab === "dashboard" && <Dashboard />}
            {tab === "orders" && <Orders canCash={canCash} />}
            {tab === "riders" && <Riders />}
            {tab === "foodpanda" && <Foodpanda />}
            {tab === "menu" && <Menu />}
            {tab === "deals" && <Deals />}
            {tab === "areas" && <Areas />}
            {tab === "settings" && <ShopSettings />}
            {tab === "reports" && <Reports />}
            {tab === "expenses" && <Expenses />}
            {tab === "shifts" && <Shifts />}
            {tab === "customers" && <Customers />}
            {tab === "staff" && isAdmin && <Staff myId={myId} />}
            {tab === "audit" && <Audit />}
          </Suspense>
        </main>
      </div>
    </div>
  );
}

function AdminNav({
  tabs,
  tab,
  onSelect,
  variant,
}: {
  tabs: ReadonlyArray<(typeof TABS)[number]>;
  tab: Tab;
  onSelect: (k: Tab) => void;
  variant: "strip" | "sidebar";
}) {
  const item = (t: (typeof TABS)[number]) => {
    const Icon = t.icon;
    const on = tab === t.k;
    return (
      <button
        key={t.k}
        type="button"
        onClick={() => onSelect(t.k)}
        aria-current={on ? "page" : undefined}
        className={cn(
          "inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-2 rounded-xl px-3.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
          variant === "sidebar" && "w-full",
          on
            ? "bg-secondary text-secondary-foreground shadow-xs"
            : "text-muted-foreground hover:bg-surface hover:text-foreground",
        )}
      >
        <Icon className="h-4 w-4 shrink-0" aria-hidden />
        <span>{t.l}</span>
      </button>
    );
  };

  if (variant === "strip") {
    return (
      <nav aria-label="Admin sections" className="flex gap-1.5 overflow-x-auto px-4 pb-2 sm:px-6">
        {tabs.map(item)}
      </nav>
    );
  }
  return (
    <nav
      aria-label="Admin sections"
      className="sticky top-[72px] h-fit w-56 shrink-0 space-y-5 py-8"
    >
      {GROUPS.map((g) => {
        const items = tabs.filter((t) => t.g === g);
        if (!items.length) return null;
        return (
          <div key={g}>
            <p className="mb-1.5 px-3.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              {g}
            </p>
            <div className="flex flex-col gap-0.5">{items.map(item)}</div>
          </div>
        );
      })}
    </nav>
  );
}

function useMediaQuery(query: string) {
  const [match, setMatch] = useState(
    () => typeof window !== "undefined" && window.matchMedia(query).matches,
  );
  useEffect(() => {
    const m = window.matchMedia(query);
    const on = () => setMatch(m.matches);
    on();
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, [query]);
  return match;
}

function Center({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
      {children}
    </div>
  );
}
