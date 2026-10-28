import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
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
  Printer,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatRs } from "@/lib/menu";
import { paymentLabel, statusLabel, type OrderStatus } from "@/lib/orders";
import { typeLabel } from "@/lib/pos";
import { getShiftRange, getOperationalAnchorDate, addPktDays, formatOrderDateTime } from "@/lib/dateTime";
import {
  printDailySalesReport,
  printShiftSalesReport,
  type ShiftSalesReportData,
} from "@/lib/print";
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

export function reportQuery(from: Date, to: Date, enabled: boolean = true) {
  return {
    queryKey: ["report", from.toISOString(), to.toISOString()],
    enabled,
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

export function itemReportQuery(from: Date, to: Date, enabled: boolean = true) {
  return {
    queryKey: ["item-report", from.toISOString(), to.toISOString()],
    enabled,
    staleTime: 60_000,
    retry: false,
    queryFn: async () => {
      try {
        const { data, error } = await supabase.rpc("item_sales_report" as any, {
          _from: from.toISOString(),
          _to: to.toISOString(),
        });
        if (!error && Array.isArray(data)) {
          return data as unknown as ItemSale[];
        }
      } catch {
        // Continue to client-side fallback
      }

      // Authoritative fallback: aggregate order_items directly for the date range
      try {
        const { data: items, error: iErr } = await supabase
          .from("order_items")
          .select("item_name, variant_name, quantity, line_total, orders!inner(created_at, status)")
          .gte("orders.created_at", from.toISOString())
          .lt("orders.created_at", to.toISOString())
          .neq("orders.status", "cancelled");

        if (iErr || !items) return [] as ItemSale[];

        const map = new Map<string, ItemSale>();
        for (const row of items as any[]) {
          const key = `${row.item_name}___${row.variant_name || ""}`;
          const existing = map.get(key);
          if (existing) {
            existing.quantity += row.quantity || 0;
            existing.total_sales += row.line_total || 0;
          } else {
            map.set(key, {
              item_name: row.item_name,
              variant_name: row.variant_name || "",
              quantity: row.quantity || 0,
              total_sales: row.line_total || 0,
            });
          }
        }
        return Array.from(map.values()).sort(
          (a, b) => b.quantity - a.quantity || b.total_sales - a.total_sales,
        );
      } catch {
        return [] as ItemSale[];
      }
    },
  };
}

const isUuid = (id: string | null | undefined): id is string =>
  typeof id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

export function shiftReportQuery(shiftId: string | null, enabled: boolean = true) {
  const validShift = isUuid(shiftId);
  return {
    queryKey: ["shift-sales-report", shiftId],
    enabled: enabled && validShift,
    staleTime: 30_000,
    retry: false,
    queryFn: async () => {
      if (!validShift || !shiftId) return null;
      try {
        const { data, error } = await supabase.rpc("shift_sales_report" as any, {
          _shift_id: shiftId,
        });
        if (!error && data) {
          return data as unknown as ShiftSalesReportData;
        }
      } catch {
        // Fall back gracefully
      }

      // Resilient fallback using shifts row + sales_report
      try {
        const { data: sRow, error: sErr } = await supabase
          .from("shifts")
          .select("*")
          .eq("id", shiftId)
          .maybeSingle();
        if (sErr || !sRow) return null;

        const fromIso = sRow.opened_at;
        const toIso = sRow.closed_at || new Date().toISOString();
        const { data: rep, error: rErr } = await supabase.rpc("sales_report", {
          _from: fromIso,
          _to: toIso,
        });
        if (rErr || !rep) return null;
        const report = rep as any;

        return {
          shift_id: sRow.id,
          opened_at: sRow.opened_at,
          closed_at: sRow.closed_at,
          is_closed: !!sRow.closed_at,
          opened_by: sRow.opened_by,
          closed_by: sRow.closed_by,
          note: sRow.note,
          drawer: {
            opening_cash: sRow.opening_cash ?? 0,
            cash_sales_counter: sRow.cash_sales ?? 0,
            cash_sales_rider: sRow.rider_cash ?? 0,
            total_cash_sales: (sRow.cash_sales ?? 0) + (sRow.rider_cash ?? 0),
            cash_expenses: sRow.cash_expenses ?? 0,
            expected_cash: sRow.expected_cash ?? 0,
            counted_cash: sRow.counted_cash,
            difference: sRow.difference,
          },
          revenue: report.revenue ?? 0,
          gross_sales: report.gross_sales ?? report.revenue ?? 0,
          discounts: report.discounts ?? 0,
          delivery_fees: report.delivery_fees ?? 0,
          expenses: report.expenses ?? 0,
          net: report.net ?? 0,
          orders: report.orders ?? 0,
          paid_orders: report.paid_orders ?? 0,
          unpaid_total: report.unpaid_total ?? 0,
          by_method: report.by_method ?? {},
          by_source: report.by_source ?? {},
          by_type: report.by_type ?? {},
          by_status: report.by_status ?? {},
          expenses_by_category: report.expenses_by_category ?? {},
          items: [],
        } as ShiftSalesReportData;
      } catch {
        return null;
      }
    },
  };
}

export function todayRange() {
  const { from, to } = getShiftRange("today");
  return { from, to };
}

const ranges = [
  { k: "today", l: "Today" },
  { k: "yesterday", l: "Yesterday" },
  { k: "7", l: "Last 7 days" },
  { k: "month", l: "This Month" },
  { k: "custom", l: "Custom Date & Time" },
  { k: "shift", l: "Register Shift" },
] as const;

export function Reports() {
  const [r, setR] = useState<(typeof ranges)[number]["k"]>("today");
  const anchor = useMemo(() => getOperationalAnchorDate(), []);
  const [cf, setCf] = useState(anchor);
  const [ct, setCt] = useState(addPktDays(anchor, 1));
  const [cft, setCft] = useState("12:00");
  const [ctt, setCtt] = useState("04:00");
  const [selectedShiftId, setSelectedShiftId] = useState<string | null>(null);
  const [printingReport, setPrintingReport] = useState(false);

  const { from, to, badge } = useMemo(() => {
    return getShiftRange(r === "shift" ? "today" : r, cf, ct, cft, ctt);
  }, [r, cf, ct, cft, ctt]);

  // Queries for standard date range
  const q = useQuery(reportQuery(from, to, r !== "shift"));
  const itemsQ = useQuery(itemReportQuery(from, to, r !== "shift"));

  // Query for shifts list when in shift mode
  const shiftsQ = useQuery({
    queryKey: ["reports-shifts-list"],
    enabled: r === "shift",
    queryFn: async () => {
      const { data, error } = await supabase
        .from("shifts")
        .select("id, opened_at, closed_at, opened_by, closed_by, opening_cash, counted_cash, difference, expected_cash, note")
        .order("opened_at", { ascending: false })
        .limit(30);
      if (error) throw error;
      return data ?? [];
    },
  });

  const activeShift = useMemo(() => shiftsQ.data?.find((s) => !s.closed_at) ?? null, [shiftsQ.data]);
  const lastClosedShift = useMemo(() => shiftsQ.data?.find((s) => !!s.closed_at) ?? null, [shiftsQ.data]);

  const effectiveShiftId = useMemo(() => {
    if (selectedShiftId) return selectedShiftId;
    return activeShift?.id ?? lastClosedShift?.id ?? shiftsQ.data?.[0]?.id ?? null;
  }, [selectedShiftId, activeShift, lastClosedShift, shiftsQ.data]);

  const shiftQ = useQuery(shiftReportQuery(effectiveShiftId, r === "shift"));

  const handlePrintDaily = async () => {
    if (printingReport || !q.data) return;
    setPrintingReport(true);
    try {
      toast.info("Preparing 80mm Daily Sales Report...");
      await printDailySalesReport(
        {
          ...q.data,
          items: (itemsQ.data ?? []).map((it) => ({
            item_name: it.item_name,
            variant_name: it.variant_name,
            quantity_sold: it.quantity,
            total_sales: it.total_sales,
          })),
        },
        badge,
      );
      toast.success("Print job submitted successfully.");
    } catch (err: any) {
      toast.error("Failed to print daily sales report: " + (err?.message || "Unknown error"));
    } finally {
      setPrintingReport(false);
    }
  };

  const handlePrintShift = async (shiftData: ShiftSalesReportData | null | undefined) => {
    if (printingReport || !shiftData) return;
    setPrintingReport(true);
    try {
      toast.info("Preparing 80mm Shift Sales Report...");
      await printShiftSalesReport(shiftData);
      toast.success("Shift report printed successfully.");
    } catch (err: any) {
      toast.error("Failed to print shift report: " + (err?.message || "Unknown error"));
    } finally {
      setPrintingReport(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header and Filter Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
              Sales &amp; Financial Analytics
            </h1>
          </div>
          <p className="mt-1 text-xs text-muted-foreground flex items-center gap-1.5 flex-wrap">
            <span>Reporting Window:</span>
            <span className="font-semibold text-foreground bg-surface px-2 py-0.5 rounded border border-border/80">
              {r === "shift" && shiftQ.data
                ? `${formatOrderDateTime(shiftQ.data.opened_at)} → ${shiftQ.data.closed_at ? formatOrderDateTime(shiftQ.data.closed_at) : "Active (Live)"}`
                : badge}
            </span>
            {r !== "shift" && q.data && (
              <button
                type="button"
                disabled={printingReport}
                onClick={handlePrintDaily}
                className="ml-2 inline-flex items-center gap-1 rounded-lg border border-primary/40 bg-primary/10 px-2 py-0.5 text-[11px] font-bold text-primary hover:bg-primary/20 transition-all cursor-pointer disabled:opacity-50"
              >
                <Printer className="h-3 w-3" />
                <span>Print Daily Report (80mm)</span>
              </button>
            )}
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

      {/* Shift Mode: Register Shift Selection & Actions */}
      {r === "shift" && (
        <div className="rounded-2xl border border-border/80 bg-card p-3.5 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-xs text-foreground flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-primary" />
                <span>Select Shift:</span>
              </span>

              {/* Quick shortcut pills */}
              {activeShift && (
                <button
                  type="button"
                  onClick={() => setSelectedShiftId(activeShift.id)}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer",
                    effectiveShiftId === activeShift.id
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/20",
                  )}
                >
                  🟢 Current Active Shift
                </button>
              )}
              {lastClosedShift && (
                <button
                  type="button"
                  onClick={() => setSelectedShiftId(lastClosedShift.id)}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer",
                    effectiveShiftId === lastClosedShift.id
                      ? "bg-foreground text-background shadow-xs font-extrabold"
                      : "border border-border bg-surface text-muted-foreground hover:text-foreground hover:bg-card",
                  )}
                >
                  Last Closed Shift
                </button>
              )}

              {/* Dropdown for historical shifts */}
              {shiftsQ.isLoading ? (
                <span className="text-xs text-muted-foreground">Loading shifts...</span>
              ) : (
                <select
                  value={effectiveShiftId || ""}
                  onChange={(e) => setSelectedShiftId(e.target.value)}
                  className="rounded-xl border border-border bg-surface px-3 py-1 text-xs font-semibold text-foreground focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer max-w-xs sm:max-w-sm truncate"
                >
                  {shiftsQ.data?.map((s) => {
                    const isLive = !s.closed_at;
                    const openTime = formatOrderDateTime(s.opened_at);
                    const closeTime = s.closed_at ? formatOrderDateTime(s.closed_at) : "Active";
                    return (
                      <option key={s.id} value={s.id}>
                        {isLive ? "🟢 [LIVE ACTIVE]" : "⚪ [CLOSED]"} {openTime} {s.closed_at ? `→ ${closeTime}` : ""}
                      </option>
                    );
                  })}
                </select>
              )}
            </div>

            {shiftQ.data && (
              <button
                type="button"
                disabled={printingReport}
                onClick={() => handlePrintShift(shiftQ.data)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs font-bold text-primary hover:bg-primary/20 transition-all cursor-pointer disabled:opacity-50"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print Shift Report (80mm)</span>
              </button>
            )}
          </div>

          {/* Shift Metadata Bar */}
          {shiftQ.data && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs border-t border-border/60 pt-2.5 text-muted-foreground">
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-foreground">Shift ID:</span>
                <span className="font-mono text-xs bg-surface px-1.5 py-0.5 rounded border border-border">
                  #{shiftQ.data.shift_id.slice(0, 8).toUpperCase()}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-foreground">Status:</span>
                {shiftQ.data.is_closed ? (
                  <span className="inline-flex items-center gap-1 text-muted-foreground font-semibold">
                    <span className="h-2 w-2 rounded-full bg-slate-400" /> Closed
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold">
                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" /> Live Active
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-foreground">Opened:</span>
                <span>{formatOrderDateTime(shiftQ.data.opened_at)}</span>
                {shiftQ.data.opened_by && <span className="text-[11px] text-muted-foreground">({shiftQ.data.opened_by})</span>}
              </div>
              {shiftQ.data.closed_at && (
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-foreground">Closed:</span>
                  <span>{formatOrderDateTime(shiftQ.data.closed_at)}</span>
                  {shiftQ.data.closed_by && <span className="text-[11px] text-muted-foreground">({shiftQ.data.closed_by})</span>}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Shift Mode: Cash Drawer Reconciliation Panel */}
      {r === "shift" && shiftQ.data && (
        <Panel
          title="Cash Drawer Reconciliation"
          subtitle="Authoritative cash drawer float, counter receipts, rider collections, and cash outflows"
          icon={Banknote}
        >
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-border/70 bg-surface/40 p-3">
              <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block">
                Opening Float
              </span>
              <span className="font-display text-base sm:text-lg font-bold tabular-nums text-foreground mt-0.5 block">
                {formatRs(shiftQ.data.drawer.opening_cash)}
              </span>
              <span className="text-[11px] text-muted-foreground">Drawer starting cash</span>
            </div>
            <div className="rounded-xl border border-border/70 bg-surface/40 p-3">
              <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block">
                (+) Counter Cash
              </span>
              <span className="font-display text-base sm:text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5 block">
                {formatRs(shiftQ.data.drawer.cash_sales_counter)}
              </span>
              <span className="text-[11px] text-muted-foreground">Walk-in &amp; takeaway</span>
            </div>
            <div className="rounded-xl border border-border/70 bg-surface/40 p-3">
              <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block">
                (+) Rider Cash
              </span>
              <span className="font-display text-base sm:text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5 block">
                {formatRs(shiftQ.data.drawer.cash_sales_rider)}
              </span>
              <span className="text-[11px] text-muted-foreground">Settled cash on delivery</span>
            </div>
            <div className="rounded-xl border border-border/70 bg-surface/40 p-3">
              <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block">
                (−) Cash Expenses
              </span>
              <span className="font-display text-base sm:text-lg font-bold tabular-nums text-rose-600 dark:text-rose-400 mt-0.5 block">
                -{formatRs(shiftQ.data.drawer.cash_expenses)}
              </span>
              <span className="text-[11px] text-muted-foreground">Out of drawer payouts</span>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-border/60 pt-3">
            <div className="rounded-xl border-2 border-primary/40 bg-primary/5 p-3">
              <span className="text-[11px] font-bold text-primary uppercase tracking-wider block">
                Expected Drawer Cash
              </span>
              <span className="font-display text-xl font-extrabold tabular-nums text-primary mt-0.5 block">
                {formatRs(shiftQ.data.drawer.expected_cash)}
              </span>
              <span className="text-[11px] text-muted-foreground">Opening + Cash In − Cash Out</span>
            </div>
            {shiftQ.data.drawer.counted_cash != null ? (
              <div className="rounded-xl border border-border/70 bg-surface/60 p-3">
                <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block">
                  Counted Cash
                </span>
                <span className="font-display text-xl font-bold tabular-nums text-foreground mt-0.5 block">
                  {formatRs(shiftQ.data.drawer.counted_cash)}
                </span>
                <span className="text-[11px] text-muted-foreground">Physically counted by cashier</span>
              </div>
            ) : shiftQ.data.is_closed ? (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-amber-700 dark:text-amber-400">
                <span className="text-[11px] font-bold uppercase tracking-wider block">
                  Pending Reconciliation
                </span>
                <span className="font-display text-lg font-bold mt-0.5 block">
                  Count Missing
                </span>
                <span className="text-[11px] opacity-90">Auto-closed at 04:00 AM cutoff without cashier cash count</span>
              </div>
            ) : null}
            {shiftQ.data.drawer.difference != null && (
              <div
                className={cn(
                  "rounded-xl border p-3",
                  shiftQ.data.drawer.difference === 0
                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                    : shiftQ.data.drawer.difference < 0
                      ? "border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400"
                      : "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400",
                )}
              >
                <span className="text-[11px] font-bold uppercase tracking-wider block">
                  {shiftQ.data.drawer.difference === 0
                    ? "Reconciled (Exact)"
                    : shiftQ.data.drawer.difference < 0
                      ? "Cash Shortage"
                      : "Cash Overage"}
                </span>
                <span className="font-display text-xl font-extrabold tabular-nums mt-0.5 block">
                  {shiftQ.data.drawer.difference > 0 ? "+" : ""}
                  {formatRs(shiftQ.data.drawer.difference)}
                </span>
                <span className="text-[11px] opacity-80">
                  {shiftQ.data.drawer.difference === 0
                    ? "Drawer matches expected tally"
                    : "Counted vs Expected difference"}
                </span>
              </div>
            )}
          </div>

          <div className="mt-3 rounded-lg bg-surface/60 px-3 py-2 text-[11px] text-muted-foreground">
            💡 <b>Accounting distinction:</b> Cash drawer balance strictly tracks physical cash tenders and payouts. Food sales and revenue below reflect all payment methods (Cash, Card, JazzCash, EasyPaisa).
          </div>
        </Panel>
      )}

      {/* Custom Date & Time Filter Panel */}
      {r === "custom" && (
        <div className="rounded-2xl border border-border/80 bg-card p-3.5 shadow-xs space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2">
            <span className="font-bold text-foreground flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-primary" />
              <span>Custom Date &amp; Time Range (PKT)</span>
            </span>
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

      {/* Main View Area */}
      {r === "shift" ? (
        shiftQ.isLoading ? (
          <Loading label="Compiling shift financial report data..." />
        ) : shiftQ.error ? (
          <ErrorBox error={shiftQ.error} />
        ) : shiftQ.data ? (
          <ReportView
            d={{
              ...shiftQ.data,
              expenses_by_category: shiftQ.data.expenses_by_category ?? {},
              by_status: shiftQ.data.by_status ?? {},
            }}
            items={
              shiftQ.data.items?.map((it) => ({
                item_name: it.item_name,
                variant_name: it.variant_name ?? "",
                quantity: it.quantity_sold,
                total_sales: it.total_sales,
              })) ?? []
            }
          />
        ) : (
          <Empty icon={Clock}>No register shifts found. Open a cashier shift to view shift analytics.</Empty>
        )
      ) : q.isLoading ? (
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

      {/* Payment Accounts Breakdown (Cash, EasyPaisa, JazzCash, Card) */}
      <Panel
        title="Payment Methods &amp; Digital Accounts"
        subtitle="Funds cleared across physical cash, mobile wallets (EasyPaisa / JazzCash), and card machines"
        icon={CreditCard}
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                💵 Cash
              </span>
              <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                {totalReceived > 0 ? Math.round(((d.by_method["cash"] ?? 0) / totalReceived) * 100) : 0}%
              </span>
            </div>
            <span className="font-display text-xl sm:text-2xl font-extrabold tabular-nums text-foreground mt-1.5 block">
              {formatRs(d.by_method["cash"] ?? 0)}
            </span>
            <span className="text-[11px] text-muted-foreground">Counter &amp; rider tenders</span>
          </div>

          <div className="rounded-xl border border-emerald-600/40 bg-emerald-600/10 p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                📱 EasyPaisa
              </span>
              <span className="rounded bg-emerald-600/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                {totalReceived > 0 ? Math.round(((d.by_method["easypaisa"] ?? 0) / totalReceived) * 100) : 0}%
              </span>
            </div>
            <span className="font-display text-xl sm:text-2xl font-extrabold tabular-nums text-foreground mt-1.5 block">
              {formatRs(d.by_method["easypaisa"] ?? 0)}
            </span>
            <span className="text-[11px] text-muted-foreground">EasyPaisa account collections</span>
          </div>

          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                📱 JazzCash
              </span>
              <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 dark:text-rose-400">
                {totalReceived > 0 ? Math.round(((d.by_method["jazzcash"] ?? 0) / totalReceived) * 100) : 0}%
              </span>
            </div>
            <span className="font-display text-xl sm:text-2xl font-extrabold tabular-nums text-foreground mt-1.5 block">
              {formatRs(d.by_method["jazzcash"] ?? 0)}
            </span>
            <span className="text-[11px] text-muted-foreground">JazzCash merchant balance</span>
          </div>

          <div className="rounded-xl border border-blue-500/40 bg-blue-500/10 p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                💳 Card / POS
              </span>
              <span className="rounded bg-blue-500/20 px-1.5 py-0.5 text-[10px] font-bold text-blue-700 dark:text-blue-400">
                {totalReceived > 0 ? Math.round(((d.by_method["card"] ?? 0) / totalReceived) * 100) : 0}%
              </span>
            </div>
            <span className="font-display text-xl sm:text-2xl font-extrabold tabular-nums text-foreground mt-1.5 block">
              {formatRs(d.by_method["card"] ?? 0)}
            </span>
            <span className="text-[11px] text-muted-foreground">Debit / credit card machine</span>
          </div>
        </div>
      </Panel>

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
