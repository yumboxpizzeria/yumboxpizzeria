import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Banknote,
  ShoppingBag,
  TrendingUp,
  AlertCircle,
  Bike,
  Wallet,
  Scale,
  Calendar,
  CreditCard,
  Globe,
  PieChart,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatRs } from "@/lib/menu";
import { paymentLabel, statusLabel, type OrderStatus } from "@/lib/orders";
import { typeLabel } from "@/lib/pos";
import { Input } from "@/components/ui/input";
import { Empty, ErrorBox, Loading, Panel, Stat } from "./ui";
import { cn } from "@/lib/utils";
import { expenseLabel } from "./Expenses";

export type Report = {
  revenue: number;
  delivery_fees: number;
  expenses: number;
  net: number;
  expenses_by_category: Record<string, number>;
  orders: number;
  paid_orders: number;
  unpaid_total: number;
  by_method: Record<string, number>;
  by_source: Record<string, number>;
  by_type: Record<string, number>;
  by_status: Record<string, number>;
};

const startOfDay = (d: Date) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};
const addDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

export function reportQuery(from: Date, to: Date) {
  return {
    queryKey: ["report", from.toISOString(), to.toISOString()],
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("sales_report", {
        _from: from.toISOString(),
        _to: to.toISOString(),
      });
      if (error) throw error;
      return data as unknown as Report;
    },
  };
}

export function todayRange() {
  const f = startOfDay(new Date());
  return { from: f, to: addDays(f, 1) };
}

const ranges = [
  { k: "today", l: "Today" },
  { k: "yesterday", l: "Yesterday" },
  { k: "7", l: "Last 7 days" },
  { k: "month", l: "This month" },
  { k: "custom", l: "Custom Range" },
] as const;

export function Reports() {
  const [r, setR] = useState<(typeof ranges)[number]["k"]>("today");
  const today = startOfDay(new Date());
  const [cf, setCf] = useState(today.toISOString().slice(0, 10));
  const [ct, setCt] = useState(today.toISOString().slice(0, 10));

  const { from, to } = useMemo(() => {
    if (r === "yesterday") return { from: addDays(today, -1), to: today };
    if (r === "7") return { from: addDays(today, -6), to: addDays(today, 1) };
    if (r === "month")
      return { from: new Date(today.getFullYear(), today.getMonth(), 1), to: addDays(today, 1) };
    if (r === "custom") {
      const f = startOfDay(new Date(cf));
      const t = addDays(startOfDay(new Date(ct)), 1);
      return { from: f, to: t > f ? t : addDays(f, 1) };
    }
    return { from: today, to: addDays(today, 1) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r, cf, ct, today.getTime()]);

  const q = useQuery(reportQuery(from, to));

  return (
    <div className="space-y-6">
      {/* Header and Date Filter Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            Sales & Financial Analytics
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Authoritative revenue, payment channels, operating expenses, and net profit
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {ranges.map((x) => (
            <button
              key={x.k}
              type="button"
              onClick={() => setR(x.k)}
              className={cn(
                "rounded-xl px-3 py-1.5 text-xs font-bold transition-all",
                r === x.k
                  ? "bg-foreground text-background shadow-xs"
                  : "border border-border/80 bg-card text-muted-foreground hover:bg-surface hover:text-foreground",
              )}
            >
              {x.l}
            </button>
          ))}
        </div>
      </div>

      {r === "custom" && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border/80 bg-card p-3 shadow-xs">
          <Calendar className="h-4 w-4 text-muted-foreground" />
          <span className="text-xs font-semibold text-muted-foreground">From:</span>
          <Input
            type="date"
            value={cf}
            onChange={(e) => setCf(e.target.value)}
            className="w-36 text-xs"
          />
          <span className="text-xs font-semibold text-muted-foreground">To:</span>
          <Input
            type="date"
            value={ct}
            onChange={(e) => setCt(e.target.value)}
            className="w-36 text-xs"
          />
        </div>
      )}

      {q.isLoading ? (
        <Loading label="Compiling financial report data..." />
      ) : q.error ? (
        <ErrorBox error={q.error} />
      ) : q.data ? (
        <ReportView d={q.data} />
      ) : null}

      <div className="rounded-xl border border-border/60 bg-surface/50 p-3 text-xs text-muted-foreground leading-relaxed">
        <b>Data Integrity Note:</b> Revenue strictly accounts for completed payments marked{" "}
        <b>paid</b> on non-cancelled orders. Unpaid balances are monitored separately. Net operating
        result represents paid revenue minus validated expenses logged during this period.
      </div>
    </div>
  );
}

export function ReportView({ d }: { d: Report }) {
  const totalReceived = Object.values(d.by_method).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-5">
      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat
          label="Paid Revenue"
          value={formatRs(d.revenue)}
          tone="primary"
          icon={Banknote}
          subtext="Cleared customer payments"
        />
        <Stat
          label="Total Orders"
          value={d.orders}
          icon={ShoppingBag}
          subtext={`${d.paid_orders} paid orders`}
        />
        <Stat
          label="Average Paid Order"
          value={d.paid_orders ? formatRs(Math.round(d.revenue / d.paid_orders)) : "—"}
          icon={TrendingUp}
          subtext="Revenue per paid ticket"
        />
        <Stat
          label="Unpaid Balance"
          value={formatRs(d.unpaid_total)}
          tone={d.unpaid_total > 0 ? "warning" : undefined}
          icon={AlertCircle}
          subtext="Pending / cash on delivery"
        />
        <Stat
          label="Delivery Fees"
          value={formatRs(d.delivery_fees)}
          icon={Bike}
          subtext="Collected courier charges"
        />
        <Stat
          label="Operating Expenses"
          value={formatRs(d.expenses)}
          tone={d.expenses > 0 ? "destructive" : undefined}
          icon={Wallet}
          subtext="Total outflows logged"
        />
        <div className="col-span-2">
          <Stat
            label="Net Operating Result"
            value={`${d.net < 0 ? "-" : ""}${formatRs(Math.abs(d.net))}`}
            tone={d.net < 0 ? "destructive" : "success"}
            icon={Scale}
            subtext={d.net >= 0 ? "Operating surplus (Revenue − Expenses)" : "Operating deficit"}
          />
        </div>
      </div>

      {/* Category Expenses Breakdown */}
      <Panel
        title="Operating Expenses by Category"
        subtitle="Breakdown of verified shop expenditures"
        icon={Wallet}
      >
        {Object.keys(d.expenses_by_category).length === 0 ? (
          <Empty icon={Wallet}>No recorded expenses during this timeframe.</Empty>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {Object.entries(expenseLabel).map(([k, l]) => {
              const amount = d.expenses_by_category[k] ?? 0;
              return (
                <div
                  key={k}
                  className="flex items-center justify-between rounded-xl border border-border/60 bg-surface/50 p-3"
                >
                  <span className="text-xs font-semibold text-muted-foreground">{l}</span>
                  <span className="font-display text-sm font-bold tabular-nums text-foreground">
                    {formatRs(amount)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </Panel>

      {/* Channel Distribution 3-Column Grid */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Payments Received */}
        <Panel title="Payment Channels" subtitle="Cleared revenue by gateway" icon={CreditCard}>
          <Rows
            rows={Object.keys(paymentLabel).map((k) => [
              paymentLabel[k]!,
              formatRs(d.by_method[k] ?? 0),
              totalReceived > 0 ? Math.round(((d.by_method[k] ?? 0) / totalReceived) * 100) : 0,
            ])}
          />
          <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-3 text-sm font-bold">
            <span className="text-foreground">Total Cleared</span>
            <span className="font-display text-base tabular-nums text-primary">
              {formatRs(totalReceived)}
            </span>
          </div>
        </Panel>

        {/* Orders by Source */}
        <Panel title="Order Channels" subtitle="Orders received by channel & type" icon={Globe}>
          <Rows
            rows={[
              ["Walk-in", d.by_source["walk_in"] ?? 0],
              ["Phone / WhatsApp", d.by_source["phone"] ?? 0],
              ["Website Online", d.by_source["website"] ?? 0],
            ]}
          />
          <div className="mt-4 border-t border-border/60 pt-3">
            <p className="mb-2 text-xs font-bold text-muted-foreground uppercase">
              Fulfilment Distribution
            </p>
            <Rows
              rows={["walk_in", "collection", "delivery"].map((k) => [
                typeLabel[k]!,
                d.by_type[k] ?? 0,
              ])}
            />
          </div>
        </Panel>

        {/* Orders by Status */}
        <Panel title="Status Pipeline" subtitle="Order progression breakdown" icon={PieChart}>
          {Object.keys(d.by_status).length === 0 ? (
            <Empty icon={PieChart}>No orders recorded in this period.</Empty>
          ) : (
            <Rows
              rows={(["pending", "accepted", "completed", "cancelled"] as OrderStatus[]).map(
                (k) => [
                  statusLabel[k],
                  k === "accepted"
                    ? (["accepted", "preparing", "ready", "out_for_delivery"] as const).reduce(
                        (n, s) => n + (d.by_status[s] ?? 0),
                        0,
                      )
                    : (d.by_status[k] ?? 0),
                ],
              )}
            />
          )}
        </Panel>
      </div>
    </div>
  );
}

function Rows({ rows }: { rows: (string | number)[][] }) {
  return (
    <dl className="space-y-2 text-xs sm:text-sm">
      {rows.map(([label, val, pct]) => (
        <div key={String(label)} className="flex items-center justify-between gap-2">
          <dt className="font-medium text-muted-foreground">{label}</dt>
          <dd className="flex items-center gap-2 font-display font-semibold tabular-nums text-foreground">
            <span>{val}</span>
            {pct !== undefined && typeof pct === "number" && (
              <span className="rounded bg-surface px-1 text-[11px] font-normal text-muted-foreground">
                {pct}%
              </span>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
