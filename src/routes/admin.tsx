import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/site/SiteLayout";
import { useStaffSession } from "@/lib/staff";
import { useQueueRealtime } from "@/components/pos/OrderQueue";
import { Dashboard } from "@/components/admin/Dashboard";
import { Orders, Customers } from "@/components/admin/Orders";
import { Menu } from "@/components/admin/Menu";
import { Deals } from "@/components/admin/Deals";
import { Areas, ShopSettings } from "@/components/admin/Settings";
import { Staff, Shifts, Audit } from "@/components/admin/Staff";
import { Reports } from "@/components/admin/Reports";
import { Expenses } from "@/components/admin/Expenses";
import { cn } from "@/lib/utils";

const TABS = [
  { k: "dashboard", l: "Dashboard" }, { k: "orders", l: "Orders" }, { k: "menu", l: "Menu" }, { k: "deals", l: "Deals" },
  { k: "areas", l: "Delivery areas" }, { k: "settings", l: "Shop settings" }, { k: "reports", l: "Reports" }, { k: "expenses", l: "Expenses" }, { k: "shifts", l: "Shifts" },
  { k: "customers", l: "Customers" }, { k: "staff", l: "Staff", admin: true }, { k: "audit", l: "Activity log" },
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
  if (st.loading) return <Center><Loader2 className="animate-spin text-primary" /></Center>;
  if (!st.session) return <Center><p>Please sign in first.</p><Button asChild className="mt-4"><Link to="/staff">Staff sign in</Link></Button></Center>;
  if (!st.isManager) return <Center><p>The admin area is for the owner and managers only.</p>{st.roles.length > 0 && <Button asChild className="mt-4"><Link to="/pos">Go to POS</Link></Button>}</Center>;
  return <Shell isAdmin={st.isAdmin} canCash={st.canCash} email={st.session.user.email ?? ""} myId={st.session.user.id} />;
}

function Shell({ isAdmin, canCash, email, myId }: { isAdmin: boolean; canCash: boolean; email: string; myId: string }) {
  useQueueRealtime();
  const { tab = "dashboard" } = Route.useSearch();
  const nav = useNavigate({ from: "/admin" });
  const tabs = TABS.filter((t) => !("admin" in t) || isAdmin);
  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <header className="flex flex-wrap items-center gap-3 border-b border-border bg-card px-4 py-2">
        <Logo size="sm" />
        <span className="text-sm font-semibold text-muted-foreground">Admin</span>
        <Button asChild size="sm" variant="outline" className="ml-auto"><Link to="/pos">Open POS</Link></Button>
        <span className="hidden max-w-48 truncate text-xs text-muted-foreground md:inline">{email}</span>
        <Button size="sm" variant="ghost" onClick={() => supabase.auth.signOut()}>Sign out</Button>
      </header>
      <nav className="flex gap-1 overflow-x-auto border-b border-border bg-card px-3 py-1.5">
        {tabs.map((t) => (
          <button key={t.k} type="button" onClick={() => nav({ search: { tab: t.k } })}
            className={cn("whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold", tab === t.k ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground")}>{t.l}</button>
        ))}
      </nav>
      <main className="mx-auto w-full max-w-7xl flex-1 p-4">
        {tab === "dashboard" && <Dashboard />}
        {tab === "orders" && <Orders canCash={canCash} />}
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
      </main>
    </div>
  );
}

function Center({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-screen flex-col items-center justify-center p-6 text-center">{children}</div>;
}
