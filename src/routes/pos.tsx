import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bell, BellOff, Loader2 } from "lucide-react";
import { useNewOrderAlerts } from "@/lib/order-alerts";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/site/SiteLayout";
import { NewOrder } from "@/components/pos/NewOrder";
import { OrderQueue, useQueueRealtime } from "@/components/pos/OrderQueue";
import { queueQueryFor } from "@/lib/pos";
import { ShiftButton } from "@/components/pos/ShiftButton";
import { cn } from "@/lib/utils";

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
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [roles, setRoles] = useState<string[] | null>(null);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    return () => sub.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!session) { setRoles(null); return; }
    supabase.from("user_roles").select("role").eq("user_id", session.user.id).then(({ data }) => setRoles((data ?? []).map((r) => r.role)));
  }, [session]);

  if (session === undefined || (session && roles === null)) return <Center><Loader2 className="animate-spin text-primary" /></Center>;
  if (!session) return <Center><p>Please sign in first.</p><Button asChild className="mt-4"><Link to="/staff">Staff sign in</Link></Button></Center>;
  const canCash = roles!.some((r) => ["admin", "manager", "cashier"].includes(r));
  if (!roles!.length) return <Center><p>Your account has no staff role yet.</p></Center>;
  const isManager = roles!.some((r) => r === "admin" || r === "manager");
  return <Workspace canCash={canCash} isManager={isManager} email={session.user.email ?? ""} />;
}

function Workspace({ canCash, isManager, email }: { canCash: boolean; isManager: boolean; email: string }) {
  useQueueRealtime();
  const { data: raw } = useQuery(queueQueryFor(canCash));
  const data = raw ?? [];
  const alerts = useNewOrderAlerts(raw);
  const pending = data.filter((o) => o.status === "pending").length;
  const [tab, setTab] = useState<"new" | "orders">(canCash ? "new" : "orders");
  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <header className="flex items-center gap-3 border-b border-border bg-card px-4 py-2">
        <Logo size="sm" />
        <nav className="ml-4 flex gap-1">
          {canCash && <TabBtn on={tab === "new"} onClick={() => setTab("new")}>New order</TabBtn>}
          <TabBtn on={tab === "orders"} onClick={() => setTab("orders")}>
            Orders {pending > 0 && <span className="ml-1 rounded-full bg-primary px-2 text-xs text-primary-foreground">{pending}</span>}
          </TabBtn>
        </nav>
        <Button size="sm" variant={alerts.enabled ? "default" : "outline"} onClick={alerts.toggle} aria-pressed={alerts.enabled}
          title={alerts.enabled ? "Order alerts on — click to mute" : "Enable order alerts"} className="ml-auto">
          {alerts.enabled ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
          <span className="hidden md:inline">{alerts.enabled ? "Alerts on" : "Enable Order Alerts"}</span>
        </Button>
        {canCash && <span><ShiftButton /></span>}
        {isManager && <Button asChild size="sm" variant="outline"><Link to="/admin">Admin</Link></Button>}
        <span className="hidden text-xs text-muted-foreground sm:inline">{email}</span>
        <Button size="sm" variant="outline" onClick={() => supabase.auth.signOut()}>Sign out</Button>
      </header>
      <main className="flex-1 p-4">{tab === "new" && canCash ? <NewOrder /> : <OrderQueue canCash={canCash} />}</main>
    </div>
  );
}

function TabBtn({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} className={cn("rounded-lg px-3 py-2 text-sm font-semibold", on ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground")}>{children}</button>;
}

function Center({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-screen flex-col items-center justify-center p-6 text-center">{children}</div>;
}
