import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Bell,
  BellOff,
  ClipboardList,
  UtensilsCrossed,
  BarChart3,
  Settings,
  LogOut,
  LayoutGrid,
  Wallet,
} from "lucide-react";
import { useNewOrderAlerts } from "@/lib/order-alerts";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { NewOrder } from "@/components/pos/NewOrder";
import { OrderQueue, useQueueRealtime } from "@/components/pos/OrderQueue";
import { TableFloorPlan } from "@/components/pos/TableFloorPlan";
import { Reports } from "@/components/admin/Reports";
import { Expenses } from "@/components/admin/Expenses";
import { queueQueryFor } from "@/lib/pos";
import { useStaffSession } from "@/lib/staff";
import { cn } from "@/lib/utils";
import { PizzaLoader } from "@/components/site/PizzaLoader";

export const Route = createFileRoute("/pos")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "POS — YUMBOX Staff" },
      { name: "description", content: "YUMBOX counter and order management." },
      { property: "og:title", content: "POS — YUMBOX Staff" },
      { property: "og:description", content: "YUMBOX counter and order management." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Pos,
});

function Pos() {
  const { session, roles, loading, canCash, isManager } = useStaffSession();

  if (loading)
    return (
      <Center>
        <div role="status" aria-label="Loading the POS">
          <PizzaLoader />
        </div>
      </Center>
    );
  if (!session)
    return (
      <Center>
        <h1 className="text-xl font-bold text-foreground normal-case tracking-normal">Staff sign-in required</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Please sign in first with your staff account to use the POS.
        </p>
        <Button asChild className="mt-4 bg-primary-cta hover:bg-primary-cta-hover text-white">
          <Link to="/staff">Staff sign in</Link>
        </Button>
      </Center>
    );
  if (!roles.length)
    return (
      <Center>
        <h1 className="text-xl font-bold text-foreground normal-case tracking-normal">No staff role yet</h1>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
          Your account is signed in but has no POS role. Ask the owner or a manager to assign one in
          Admin → Staff.
        </p>
      </Center>
    );
  return <Workspace canCash={canCash} isManager={isManager} email={session.user.email ?? ""} />;
}

function Workspace({
  canCash,
  isManager,
  email,
}: {
  canCash: boolean;
  isManager: boolean;
  email: string;
}) {
  useQueueRealtime();
  const { data: raw } = useQuery(queueQueryFor(canCash));
  const data = raw ?? [];
  const alerts = useNewOrderAlerts(raw);
  const pending = data.filter((o) => o.status === "pending").length;
  const [tab, setTab] = useState<"new" | "orders" | "tables" | "reports" | "expenses">(
    canCash ? "new" : "orders",
  );
  const [editingOrder, setEditingOrder] = useState<import("@/lib/pos").QueueOrder | null>(null);
  const [selectedTableNo, setSelectedTableNo] = useState<string>("");

  const handleEditOrder = (order: import("@/lib/pos").QueueOrder) => {
    if (order.status === "completed" || order.status === "cancelled") {
      return;
    }
    setEditingOrder(order);
    setTab("new");
  };

  const handleCancelEdit = () => {
    setEditingOrder(null);
    setTab("orders");
  };

  const handleOrderUpdated = () => {
    setEditingOrder(null);
    setTab("orders");
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background text-foreground font-sans antialiased selection:bg-primary selection:text-white">
      {/* =========================================================================
          LEFT NAVIGATION RAIL (Unified System with POS, Orders, Tables, Reports & Exp)
          ========================================================================= */}
      <aside
        aria-label="Sidebar Navigation"
        className="w-[72px] sm:w-[76px] shrink-0 h-full flex flex-col items-center justify-between py-4 bg-card border-r border-border z-20 select-none shadow-xs"
      >
        {/* Top: Brand Logo / Icon Grid */}
        <div className="flex flex-col items-center gap-4 w-full">
          <div
            title="YumBox Pizzeria POS"
            onClick={() => setTab("new")}
            className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft text-primary-text shadow-2xs transition-transform hover:scale-105 cursor-pointer"
          >
            <div className="grid grid-cols-2 gap-1">
              <span className="h-2 w-2 rounded-full bg-primary-cta" />
              <span className="h-2 w-2 rounded-full bg-primary-cta" />
              <span className="h-2 w-2 rounded-full bg-primary-cta" />
              <span className="h-2 w-2 rounded-full bg-primary-cta" />
            </div>
          </div>

          {/* Navigation Action Buttons */}
          <nav className="flex flex-col items-center gap-2.5 w-full px-2" aria-label="POS Rail">
            {canCash && (
              <button
                type="button"
                onClick={() => setTab("new")}
                title={editingOrder ? `Editing #${editingOrder.order_number}` : "POS / New Order"}
                className={cn(
                  "relative flex h-11 w-11 items-center justify-center rounded-2xl transition-all duration-200 cursor-pointer",
                  tab === "new"
                    ? "bg-primary-cta text-white shadow-md shadow-primary-cta/25 font-bold"
                    : "text-muted-foreground hover:bg-surface hover:text-foreground",
                )}
              >
                <UtensilsCrossed className="h-5 w-5" />
                {editingOrder && (
                  <span className="absolute -top-1 -right-1 flex h-3 w-3 rounded-full bg-amber-500 ring-2 ring-card" />
                )}
              </button>
            )}

            {/* Orders Queue Button with live pending badge */}
            <button
              type="button"
              onClick={() => setTab("orders")}
              title="Orders Queue"
              className={cn(
                "relative flex h-11 w-11 items-center justify-center rounded-2xl transition-all duration-200 cursor-pointer",
                tab === "orders"
                  ? "bg-primary-cta text-white shadow-md shadow-primary-cta/25 font-bold"
                  : "text-muted-foreground hover:bg-surface hover:text-foreground",
              )}
            >
              <ClipboardList className="h-5 w-5" />
              {pending > 0 && (
                <span
                  className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary-cta px-1 text-[11px] font-black text-white shadow-xs animate-pulse"
                  aria-label={`${pending} pending orders`}
                >
                  {pending}
                </span>
              )}
            </button>

            {/* Tables / Dine-in Floor Plan */}
            <button
              type="button"
              onClick={() => setTab("tables")}
              title="Dine-in Tables & Floor Plan"
              className={cn(
                "relative flex h-11 w-11 items-center justify-center rounded-2xl transition-all duration-200 cursor-pointer",
                tab === "tables"
                  ? "bg-primary-cta text-white shadow-md shadow-primary-cta/25 font-bold"
                  : "text-muted-foreground hover:bg-surface hover:text-foreground",
              )}
            >
              <LayoutGrid className="h-5 w-5" />
            </button>

            {/* Reports & Analytics (Managers Only) */}
            {isManager && (
              <button
                type="button"
                onClick={() => setTab("reports")}
                title="Sales & Operational Reports"
                className={cn(
                  "flex h-11 w-11 items-center justify-center rounded-2xl transition-all duration-200 cursor-pointer",
                  tab === "reports"
                    ? "bg-primary-cta text-white shadow-md shadow-primary-cta/25 font-bold"
                    : "text-muted-foreground hover:bg-surface hover:text-foreground",
                )}
              >
                <BarChart3 className="h-5 w-5" />
              </button>
            )}

            {/* Expenses & Cash Drawer (Managers Only) */}
            {isManager && (
              <button
                type="button"
                onClick={() => setTab("expenses")}
                title="Petty Cash & Expenses"
                className={cn(
                  "flex h-11 w-11 items-center justify-center rounded-2xl transition-all duration-200 cursor-pointer",
                  tab === "expenses"
                    ? "bg-primary-cta text-white shadow-md shadow-primary-cta/25 font-bold"
                    : "text-muted-foreground hover:bg-surface hover:text-foreground",
                )}
              >
                <Wallet className="h-5 w-5" />
              </button>
            )}

            {/* Audio Alert Buzzer Toggle */}
            <button
              type="button"
              onClick={alerts.toggle}
              title={alerts.enabled ? "Order alerts on — click to mute" : "Enable order alerts"}
              className={cn(
                "flex h-11 w-11 items-center justify-center rounded-2xl transition-all duration-200 cursor-pointer",
                alerts.enabled
                  ? "text-primary-text hover:bg-surface"
                  : "text-muted-foreground hover:bg-surface hover:text-foreground",
              )}
            >
              {alerts.enabled ? <Bell className="h-5 w-5" /> : <BellOff className="h-5 w-5" />}
            </button>
          </nav>
        </div>

        {/* Bottom: Settings & Logout */}
        <div className="flex flex-col items-center gap-3 w-full px-2">
          {isManager && (
            <Link
              to="/admin"
              title="Admin Control Panel"
              className="flex h-11 w-11 items-center justify-center rounded-2xl text-muted-foreground hover:bg-surface hover:text-foreground transition-all duration-200"
            >
              <Settings className="h-5 w-5" />
            </Link>
          )}

          <button
            type="button"
            onClick={() => supabase.auth.signOut()}
            title={`Sign out (${email})`}
            className="flex h-11 w-11 items-center justify-center rounded-2xl text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-all duration-200 cursor-pointer"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </div>
      </aside>

      {/* =========================================================================
          MAIN CANVAS CONTAINER (Independent Fluid Scroll Area per View)
          ========================================================================= */}
      <main className="flex-1 min-h-0 min-w-0 h-full overflow-hidden flex flex-col p-3 sm:p-4 bg-background">
        {tab === "new" && canCash && (
          <NewOrder
            cashierEmail={email}
            editingOrder={editingOrder}
            initialTableNo={selectedTableNo}
            onCancelEdit={handleCancelEdit}
            onOrderUpdated={handleOrderUpdated}
          />
        )}

        {tab === "orders" && (
          <div className="h-full w-full overflow-y-auto rounded-3xl bg-card border border-border p-4 shadow-sm">
            <div className="flex items-center justify-between pb-3 border-b border-border mb-3">
              <div>
                <h1 className="text-xl font-black text-foreground tracking-tight">Active Orders Queue</h1>
                <p className="text-xs text-muted-foreground">Live orders tracking, KOT status & fulfillment</p>
              </div>
              <button
                type="button"
                onClick={() => setTab("new")}
                className="px-4 py-2 rounded-xl bg-primary-cta hover:bg-primary-cta-hover text-white text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
              >
                <UtensilsCrossed className="h-4 w-4" />
                <span>New Order</span>
              </button>
            </div>
            <OrderQueue canCash={canCash} onEditOrder={handleEditOrder} />
          </div>
        )}

        {tab === "tables" && (
          <div className="h-full w-full overflow-hidden rounded-3xl bg-card border border-border p-4 shadow-sm">
            <TableFloorPlan
              canCash={canCash}
              onSelectTableForOrder={(tableNo) => {
                setSelectedTableNo(tableNo);
                setTab("new");
              }}
              onEditOrder={handleEditOrder}
            />
          </div>
        )}

        {tab === "reports" && isManager && (
          <div className="h-full w-full overflow-y-auto overscroll-contain rounded-3xl bg-card border border-border p-4 shadow-sm">
            <div className="flex items-center justify-between pb-3 border-b border-border mb-3">
              <div>
                <h1 className="text-xl font-black text-foreground tracking-tight flex items-center gap-2">
                  <BarChart3 className="h-5 w-5 text-primary-cta" />
                  <span>Sales & Operational Reports</span>
                </h1>
                <p className="text-xs text-muted-foreground">Comprehensive revenue metrics, hourly velocity, and food trends</p>
              </div>
            </div>
            <Reports />
          </div>
        )}

        {tab === "expenses" && isManager && (
          <div className="h-full w-full overflow-y-auto overscroll-contain rounded-3xl bg-card border border-border p-4 shadow-sm">
            <div className="flex items-center justify-between pb-3 border-b border-border mb-3">
              <div>
                <h1 className="text-xl font-black text-foreground tracking-tight flex items-center gap-2">
                  <Wallet className="h-5 w-5 text-primary-cta" />
                  <span>Petty Cash & Shop Expenses</span>
                </h1>
                <p className="text-xs text-muted-foreground">Track daily cash disbursements affecting shift reconciliation</p>
              </div>
            </div>
            <Expenses />
          </div>
        )}
      </main>
    </div>
  );
}

function Center({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-6 text-center bg-background text-foreground">
      {children}
    </div>
  );
}
