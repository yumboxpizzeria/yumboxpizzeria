import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bell, BellOff } from "lucide-react";
import { useNewOrderAlerts } from "@/lib/order-alerts";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/site/SiteLayout";
import { NewOrder } from "@/components/pos/NewOrder";
import { OrderQueue, useQueueRealtime } from "@/components/pos/OrderQueue";
import { queueQueryFor } from "@/lib/pos";
import { ShiftButton } from "@/components/pos/ShiftButton";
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
        <h1 className="text-xl normal-case tracking-normal">Staff sign-in required</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Please sign in first with your staff account to use the POS.
        </p>
        <Button asChild className="mt-4">
          <Link to="/staff">Staff sign in</Link>
        </Button>
      </Center>
    );
  if (!roles.length)
    return (
      <Center>
        <h1 className="text-xl normal-case tracking-normal">No staff role yet</h1>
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
  const [tab, setTab] = useState<"new" | "orders">(canCash ? "new" : "orders");
  const [editingOrder, setEditingOrder] = useState<import("@/lib/pos").QueueOrder | null>(null);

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
    <div className="flex h-screen flex-col bg-surface overflow-hidden">
      <header className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-border bg-card px-3 py-2 sm:px-4">
        <Logo size="sm" />
        <nav aria-label="POS" className="flex gap-1 sm:ml-2">
          {canCash && (
            <TabBtn
              on={tab === "new"}
              onClick={() => {
                setTab("new");
              }}
            >
              {editingOrder ? (
                <span className="font-bold text-amber-600">
                  Editing #{editingOrder.order_number}
                </span>
              ) : (
                "New order"
              )}
            </TabBtn>
          )}
          <TabBtn
            on={tab === "orders"}
            onClick={() => {
              setTab("orders");
            }}
          >
            Orders{" "}
            {pending > 0 && (
              <span
                className="ml-1 rounded-full bg-primary-cta px-2 text-xs text-white"
                aria-label={`${pending} waiting`}
              >
                {pending}
              </span>
            )}
          </TabBtn>
        </nav>
        <Button
          size="sm"
          variant={alerts.enabled ? "default" : "outline"}
          onClick={alerts.toggle}
          aria-pressed={alerts.enabled}
          title={alerts.enabled ? "Order alerts on — click to mute" : "Enable order alerts"}
          className="ml-auto h-10"
        >
          {alerts.enabled ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
          <span className="hidden md:inline">
            {alerts.enabled ? "Alerts on" : "Enable Order Alerts"}
          </span>
        </Button>
        {canCash && (
          <span>
            <ShiftButton />
          </span>
        )}
        {isManager && (
          <Button asChild size="sm" className="h-10" variant="outline">
            <Link to="/admin">Admin</Link>
          </Button>
        )}
        <span className="hidden text-xs text-muted-foreground sm:inline">{email}</span>
        <Button
          size="sm"
          className="h-10"
          variant="outline"
          onClick={() => supabase.auth.signOut()}
        >
          Sign out
        </Button>
      </header>
      <main className="flex-1 min-h-0 min-w-0 max-w-full p-2.5 sm:p-3 overflow-y-auto md:overflow-hidden flex flex-col">
        {tab === "new" && canCash ? (
          <NewOrder
            editingOrder={editingOrder}
            onCancelEdit={handleCancelEdit}
            onOrderUpdated={handleOrderUpdated}
          />
        ) : (
          <OrderQueue canCash={canCash} onEditOrder={handleEditOrder} />
        )}
      </main>
    </div>
  );
}

function TabBtn({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={on ? "page" : undefined}
      className={cn(
        "inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
        on
          ? "bg-primary-soft text-primary-text font-bold"
          : "text-muted-foreground hover:bg-surface hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

function Center({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
      {children}
    </div>
  );
}
