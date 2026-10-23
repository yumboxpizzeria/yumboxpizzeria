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
  Percent,
  Utensils,
  Clock,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatRs } from "@/lib/menu";
import { paymentLabel, statusLabel, type OrderStatus } from "@/lib/orders";
import { typeLabel } from "@/lib/pos";
import { getShiftRange, getOperationalAnchorDate, addPktDays } from "@/lib/dateTime";
import { Input } from "@/components/ui/input";
import { Empty, ErrorBox, Loading, Panel, Stat } from "./ui";
import { cn } from "@/lib/utils";
import { expenseLabel } from "./Expenses";

export type Report = {
  revenue: number;
  gross_sales?: number;
  discounts?: number;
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

export type ItemSale = {
  item_name: string;
  variant_name: string;
  quantity: number;
  total_sales: number;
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

export function itemReportQuery(from: Date, to: Date) {
  return {
    queryKey: ["item-report", from.toISOString(), to.toISOString()],
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("item_sales_report" as any, {
        _from: from.toISOString(),
        _to: to.toISOString(),
      });
      if (error) {
        // Return empty array gracefully if function is not yet created in live environment
        return [] as ItemSale[];
      }
      return (data ?? []) as unknown as ItemSale[];
    },
  };
}

export function todayRange() {
  const { from, to } = getShiftRange("today");
  return { from, to };
}

const ranges = [
  { k: "today", l: "Today's Shift" },
  { k: "yesterday", l: "Yesterday's Shift" },
  { k: "7", l: "Last 7 Shifts" },
  { k: "month", l: "This Month" },
  { k: "custom", l: "Custom Date & Time" },
] as const;

export function Reports() {
  const [r, setR] = useState<(typeof ranges)[number]["k"]>("today");
  const anchor = useMemo(() => getOperationalAnchorDate(), []);
  const [cf, setCf] = useState(anchor);
  const [ct, setCt] = useState(addPktDays(anchor, 1));
  const [cft, setCft] = useState("12:00");
  const [ctt, setCtt] = useState("04:00");

  const { from, to, badge } = useMemo(() => {
    return getShiftRange(r, cf, ct, cft, ctt);
  }, [r, cf, ct, cft, ctt]);

  const q = useQuery(reportQuery(from, to));
  const itemsQ = useQuery(itemReportQuery(from, to));

  return (
    <div className="space-y-6">
      {/* Header and Date Filter Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
              Sales &amp; Financial Analytics
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-[11px] font-extrabold text-primary shadow-2xs">
              <Clock className="h-3 w-3" />
              <span>Shift: 12 PM – 4 AM (PKT)</span>
            </span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground flex items-center gap-1.5 flex-wrap">
            <span>Active Window:</span>
            <span className="font-semibold text-foreground bg-surface px-2 py-0.5 rounded border border-border/80">
              {badge}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {ranges.map((x) => (
            <button
              key={x.k}
              type="button"
              onClick={() => setR(x.k)}
              className={cn(
                "rounded-xl px-3 py-1.5 text-xs font-bold transition-all cursor-pointer",
                r === x.k
                  ? "bg-foreground text-background shadow-xs font-extrabold"
                  : "border border-border/80 bg-card text-muted-foreground hover:bg-surface hover:text-foreground",
              )}
            >
              {x.l}
            </button>
          ))}
        </div>
      </div>

      {/* Custom Date & Time Filter Panel */}
      {r === "custom" && (
        <div className="rounded-2xl border border-border/80 bg-card p-3.5 shadow-xs space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2">
            <span className="font-bold text-foreground flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-primary" />
              <span>Filter by Date &amp; Time (PKT)</span>
            </span>

            {/* Quick Shift Presets */}
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[11px] font-semibold text-muted-foreground mr-1">Quick Presets:</span>
              <button
                type="button"
                onClick={() => {
                  setCft("12:00");
                  setCtt("04:00");
                  setCt(addPktDays(cf, 1));
                }}
                className="px-2 py-0.5 rounded-lg border border-border bg-surface text-[11px] font-bold text-muted-foreground hover:text-foreground hover:bg-card cursor-pointer"
              >
                Full Shift (12 PM – 4 AM)
              </button>
              <button
                type="button"
                onClick={() => {
                  setCft("12:00");
                  setCtt("17:00");
                  setCt(cf);
                }}
                className="px-2 py-0.5 rounded-lg border border-border bg-surface text-[11px] font-bold text-muted-foreground hover:text-foreground hover:bg-card cursor-pointer"
              >
                Lunch (12 PM – 5 PM)
              </button>
              <button
                type="button"
                onClick={() => {
                  setCft("18:00");
                  setCtt("23:59");
                  setCt(cf);
                }}
                className="px-2 py-0.5 rounded-lg border border-border bg-surface text-[11px] font-bold text-muted-foreground hover:text-foreground hover:bg-card cursor-pointer"
              >
                Dinner (6 PM – Midnight)
              </button>
              <button
                type="button"
                onClick={() => {
                  setCft("00:00");
                  setCtt("04:00");
                  setCt(addPktDays(cf, 1));
                }}
                className="px-2 py-0.5 rounded-lg border border-border bg-surface text-[11px] font-bold text-muted-foreground hover:text-foreground hover:bg-card cursor-pointer"
              >
                Late Night (12 AM – 4 AM)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">
                From Date
              </label>
              <Input
                type="date"
                value={cf}
                onChange={(e) => setCf(e.target.value)}
                className="text-xs h-8.5 bg-surface/50"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1 flex items-center gap-1">
                <Clock className="h-3 w-3 text-muted-foreground" />
                <span>From Time (PKT)</span>
              </label>
              <Input
                type="time"
                value={cft}
                onChange={(e) => setCft(e.target.value)}
                className="text-xs h-8.5 bg-surface/50 font-mono"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">
                To Date
              </label>
              <Input
                type="date"
                value={ct}
                onChange={(e) => setCt(e.target.value)}
                className="text-xs h-8.5 bg-surface/50"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1 flex items-center gap-1">
                <Clock className="h-3 w-3 text-muted-foreground" />
                <span>To Time (PKT)</span>
              </label>
              <Input
                type="time"
                value={ctt}
                onChange={(e) => setCtt(e.target.value)}
                className="text-xs h-8.5 bg-surface/50 font-mono"
              />
            </div>
          </div>
        </div>
      )}

      {q.isLoading ? (
        <Loading label="Compiling financial report data..." />
      ) : q.error ? (
        <ErrorBox error={q.error} />
      ) : q.data ? (
        <ReportView d={q.data} items={itemsQ.data ?? []} itemsLoading={itemsQ.isLoading} />
      ) : null}

      <div className="rounded-xl border border-border/60 bg-surface/50 p-3 text-xs text-muted-foreground leading-relaxed">
        <b>Data Integrity Note:</b> Revenue strictly accounts for completed payments marked{" "}
        <b>paid</b> on non-cancelled orders. Unpaid balances are monitored separately. Net operating
        result represents paid revenue minus validated expenses logged during this period.
      </div>
    </div>
  );
}

export function ReportView({
  d,
  items = [],
  itemsLoading = false,
}: {
  d: Report;
  items?: ItemSale[];
  itemsLoading?: boolean;
}) {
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
          label="Gross Food Sales"
          value={formatRs(d.gross_sales ?? d.revenue)}
          icon={TrendingUp}
          subtext="Item subtotals before discounts"
        />
        <Stat
          label="Total Orders"
          value={d.orders}
          icon={ShoppingBag}
          subtext={`${d.paid_orders} paid orders`}
        />
        <Stat
          label="Discounts Given"
          value={formatRs(d.discounts ?? 0)}
          tone={d.discounts && d.discounts > 0 ? "warning" : undefined}
          icon={Percent}
          subtext="Authoritative discount concessions"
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
        <div className="col-span-2 sm:col-span-4">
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

      {/* Item-Wise Sales Breakdown */}
      <Panel
        title="Item-Wise Sales & Top Sellers"
        subtitle="Authoritative units sold and sales volume per menu item / deal"
        icon={Utensils}
      >
        {itemsLoading ? (
          <Loading label="Aggregating item-wise sales figures..." />
        ) : !items.length ? (
          <Empty icon={ShoppingBag}>No item sales recorded for this timeframe.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-border/80 text-xs font-bold text-muted-foreground uppercase tracking-wider">
                <tr>
                  <th className="py-2.5 pr-4 pl-1">#</th>
                  <th className="py-2.5 px-3">Item / Deal</th>
                  <th className="py-2.5 px-3">Variant / Flavour</th>
                  <th className="py-2.5 px-3 text-center">Units Sold</th>
                  <th className="py-2.5 pl-3 text-right">Gross Sales</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {items.map((it, idx) => (
                  <tr
                    key={`${it.item_name}-${it.variant_name}-${idx}`}
                    className="hover:bg-surface/50 transition-colors"
                  >
                    <td className="py-2.5 pr-4 pl-1 font-mono text-xs text-muted-foreground">
                      {idx < 3 ? (
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-amber-500/20 text-xs font-bold text-amber-600 dark:text-amber-400">
                          {idx + 1}
                        </span>
                      ) : (
                        <span>{idx + 1}</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-foreground">{it.item_name}</td>
                    <td className="py-2.5 px-3 text-xs text-muted-foreground">
                      {it.variant_name || "Standard"}
                    </td>
                    <td className="py-2.5 px-3 text-center font-bold tabular-nums text-foreground">
                      {it.quantity}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-display font-bold tabular-nums text-foreground">
                      {formatRs(it.total_sales)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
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
