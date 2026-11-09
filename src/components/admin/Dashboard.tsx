import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  Bell,
  ChefHat,
  Bike,
  CheckCircle2,
  ArrowRight,
  Monitor,
  UtensilsCrossed,
  Sparkles,
} from "lucide-react";
import { queueQuery } from "@/lib/pos";
import { Button } from "@/components/ui/button";
import { Stat, Loading, ErrorBox } from "./ui";
import { ReportView, reportQuery, todayRange } from "./Reports";

export function Dashboard() {
  const navigate = useNavigate();
  const { from, to } = todayRange();
  const rep = useQuery({ ...reportQuery(from, to), refetchInterval: 30_000 });
  const live = useQuery(queueQuery);

  const c = (s: string) => (live.data ?? []).filter((o) => o.status === s).length;
  const pendingCount = c("pending");
  const kitchenCount = c("accepted") + c("preparing");
  const dispatchCount = c("ready") + c("out_for_delivery");
  const completedCount = c("completed");

  const todayDateFormatted = new Date().toLocaleDateString("en-PK", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="space-y-6">
      {/* Overview Header & Quick Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Live Operations Dashboard
          </h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm flex items-center gap-1.5 flex-wrap">
            <span>{todayDateFormatted}</span>
            <span>·</span>
            <span className="font-semibold text-primary-text">Shift: 12 PM – 4 AM PKT</span>
            <span>·</span>
            <span>Real-time order synchronization</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            asChild
            size="sm"
            className="gap-1.5 bg-primary font-bold text-primary-foreground shadow-xs"
          >
            <Link to="/pos">
              <Monitor className="h-4 w-4" />
              <span>POS Terminal</span>
            </Link>
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => navigate({ to: "/admin", search: { tab: "orders" } })}
            className="gap-1.5 font-semibold"
          >
            <span>View Queue</span>
            <ArrowRight className="h-4 w-4 text-muted-foreground" />
          </Button>
        </div>
      </div>

      {/* Live Operational Order Status Grid */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {/* Needs Confirmation */}
        <div
          onClick={() => navigate({ to: "/admin", search: { tab: "orders" } })}
          className={`cursor-pointer rounded-2xl border p-4.5 transition-all hover:shadow-md ${
            pendingCount > 0
              ? "border-amber-500/40 bg-amber-500/5 shadow-xs"
              : "border-border/80 bg-card hover:border-border"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted-foreground">Needs Confirmation</span>
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-xl ${pendingCount > 0 ? "bg-amber-500/20 text-amber-600 animate-pulse" : "bg-muted text-muted-foreground"}`}
            >
              <Bell className="h-4 w-4" />
            </div>
          </div>
          <p
            className={`mt-2 font-display text-3xl font-bold tabular-nums ${pendingCount > 0 ? "text-amber-600" : "text-foreground"}`}
          >
            {pendingCount}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {pendingCount === 1
              ? "1 order waiting review"
              : `${pendingCount} orders waiting review`}
          </p>
        </div>

        {/* In Kitchen / Prep */}
        <div
          onClick={() => navigate({ to: "/admin", search: { tab: "orders" } })}
          className="cursor-pointer rounded-2xl border border-border/80 bg-card p-4.5 transition-all hover:border-border hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted-foreground">Kitchen & Prep</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/10 text-primary-text">
              <ChefHat className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-foreground tabular-nums">
            {kitchenCount}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Accepted & preparing</p>
        </div>

        {/* Ready / Delivering */}
        <div
          onClick={() => navigate({ to: "/admin", search: { tab: "orders" } })}
          className="cursor-pointer rounded-2xl border border-border/80 bg-card p-4.5 transition-all hover:border-border hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted-foreground">Ready / Delivering</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600">
              <Bike className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-foreground tabular-nums">
            {dispatchCount}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Dispatched or on counter</p>
        </div>

        {/* Completed Today */}
        <div
          onClick={() => navigate({ to: "/admin", search: { tab: "orders" } })}
          className="cursor-pointer rounded-2xl border border-border/80 bg-card p-4.5 transition-all hover:border-border hover:shadow-md"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted-foreground">Completed Today</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-emerald-600 tabular-nums">
            {completedCount}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Successfully fulfilled</p>
        </div>
      </div>

      {/* Quick Navigation Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => navigate({ to: "/admin", search: { tab: "menu" } })}
          className="flex items-center justify-between rounded-xl border border-border/80 bg-card p-3.5 text-left transition-all hover:border-primary/40 hover:bg-surface"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary-text">
              <UtensilsCrossed className="h-4 w-4" />
            </div>
            <div>
              <p className="font-display text-sm font-bold text-foreground">Menu & Pricing</p>
              <p className="text-xs text-muted-foreground">Manage pizza sizes & items</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-muted-foreground" />
        </button>

        <button
          type="button"
          onClick={() => navigate({ to: "/admin", search: { tab: "deals" } })}
          className="flex items-center justify-between rounded-xl border border-border/80 bg-card p-3.5 text-left transition-all hover:border-primary/40 hover:bg-surface"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <p className="font-display text-sm font-bold text-foreground">Special Deals</p>
              <p className="text-xs text-muted-foreground">Promotions & combos</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-muted-foreground" />
        </button>

        <button
          type="button"
          onClick={() => navigate({ to: "/admin", search: { tab: "reports" } })}
          className="flex items-center justify-between rounded-xl border border-border/80 bg-card p-3.5 text-left transition-all hover:border-primary/40 hover:bg-surface"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
              <CheckCircle2 className="h-4 w-4" />
            </div>
            <div>
              <p className="font-display text-sm font-bold text-foreground">Financial Reports</p>
              <p className="text-xs text-muted-foreground">Sales & shift cash</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-muted-foreground" />
        </button>

        <button
          type="button"
          onClick={() => navigate({ to: "/admin", search: { tab: "foodpanda" } })}
          className="flex items-center justify-between rounded-xl border border-pink-500/30 bg-pink-500/5 p-3.5 text-left transition-all hover:border-pink-500/60 hover:bg-pink-500/10"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-pink-500/20 text-pink-600">
              <Bike className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <p className="font-display text-sm font-bold text-foreground">Foodpanda</p>
                <span className="rounded-full bg-pink-500/20 px-1.5 py-0.2 text-[10px] font-bold text-pink-600">Soon</span>
              </div>
              <p className="text-xs text-muted-foreground">Monthly settlements</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-muted-foreground" />
        </button>
      </div>

      {/* Today's Financial Summary */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-foreground">Today's Performance</h2>
          <span className="text-xs font-semibold text-muted-foreground">Refreshes every 30s</span>
        </div>

        {rep.isLoading ? (
          <Loading label="Computing today's sales report..." />
        ) : rep.error ? (
          <ErrorBox error={rep.error} />
        ) : rep.data ? (
          <ReportView d={rep.data} />
        ) : null}
      </div>
    </div>
  );
}
