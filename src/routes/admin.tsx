import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  Loader2,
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
import { lazy, Suspense } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/site/SiteLayout";
import { useStaffSession } from "@/lib/staff";
import { useQueueRealtime } from "@/components/pos/OrderQueue";
import { Dashboard } from "@/components/admin/Dashboard";
import { Loading } from "@/components/admin/ui";
import { cn } from "@/lib/utils";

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
const Staff = lazy(() => import("@/components/admin/Staff").then((m) => ({ default: m.Staff })));
const Audit = lazy(() => import("@/components/admin/Staff").then((m) => ({ default: m.Audit })));

const TABS = [
  { k: "dashboard", l: "Dashboard", icon: LayoutDashboard },
  { k: "orders", l: "Orders", icon: ClipboardList },
  { k: "foodpanda", l: "Foodpanda", icon: Bike },
  { k: "menu", l: "Menu", icon: UtensilsCrossed },
  { k: "deals", l: "Deals", icon: Sparkles },
  { k: "areas", l: "Delivery areas", icon: MapPin },
  { k: "settings", l: "Shop settings", icon: Store },
  { k: "reports", l: "Reports", icon: BarChart3 },
  { k: "expenses", l: "Expenses", icon: Wallet },
  { k: "shifts", l: "Shifts", icon: Clock },
  { k: "customers", l: "Customers", icon: Users },
  { k: "staff", l: "Staff", icon: ShieldCheck, admin: true },
  { k: "audit", l: "Activity log", icon: History },
] as const;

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
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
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

  return (
    <div className="flex min-h-screen flex-col bg-surface/60">
      {/* Top Header */}
      <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-border/80 bg-card/95 px-4 py-2.5 backdrop-blur-md sm:px-6">
        <div className="flex items-center gap-3">
          <Logo size="sm" />
          <div className="h-4 w-px bg-border hidden sm:block" />
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-bold text-primary">
            {isAdmin ? "Admin / Owner" : "Manager"}
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <Button
            asChild
            size="sm"
            className="gap-1.5 bg-primary font-semibold text-primary-foreground hover:bg-primary/90 shadow-xs"
          >
            <Link to="/pos">
              <Monitor className="h-4 w-4" />
              <span>Open POS</span>
            </Link>
          </Button>

          <div className="hidden items-center gap-1.5 rounded-lg border border-border/60 bg-surface/50 px-2.5 py-1 text-xs text-muted-foreground md:flex">
            <User className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="max-w-44 truncate font-medium text-foreground">{email}</span>
          </div>

          <Button
            size="sm"
            variant="ghost"
            onClick={() => supabase.auth.signOut()}
            className="gap-1 text-xs text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sign out</span>
          </Button>
        </div>
      </header>

      {/* Tabs Navigation */}
      <nav className="sticky top-[53px] z-20 flex gap-1.5 overflow-x-auto border-b border-border/80 bg-card px-4 py-2 scrollbar-none sm:px-6">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.k;
          return (
            <button
              key={t.k}
              type="button"
              onClick={() => nav({ search: { tab: t.k } })}
              className={cn(
                "inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition-all duration-150",
                active
                  ? "bg-primary text-primary-foreground shadow-xs shadow-primary/20"
                  : "text-muted-foreground hover:bg-surface hover:text-foreground",
              )}
            >
              <Icon
                className={cn(
                  "h-3.5 w-3.5",
                  active ? "text-primary-foreground" : "text-muted-foreground",
                )}
              />
              <span>{t.l}</span>
            </button>
          );
        })}
      </nav>

      {/* Main Content Area */}
      <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
        <Suspense fallback={<Loading text="Loading section..." />}>
          {tab === "dashboard" && <Dashboard />}
          {tab === "orders" && <Orders canCash={canCash} />}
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
  );
}

function Center({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
      {children}
    </div>
  );
}
