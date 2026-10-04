import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatRs } from "@/lib/menu";
import { paymentLabel, statusLabel, type OrderStatus } from "@/lib/orders";
import { typeLabel } from "@/lib/pos";
import { Input } from "@/components/ui/input";
import { Empty, ErrorBox, Loading, Panel, Stat } from "./ui";
import { cn } from "@/lib/utils";
import { expenseLabel } from "./Expenses";

export type Report = {
  revenue: number; delivery_fees: number; expenses: number; net: number; expenses_by_category: Record<string, number>; orders: number; paid_orders: number; unpaid_total: number;
  by_method: Record<string, number>; by_source: Record<string, number>; by_type: Record<string, number>; by_status: Record<string, number>;
};

const startOfDay = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

export function reportQuery(from: Date, to: Date) {
  return {
    queryKey: ["report", from.toISOString(), to.toISOString()],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("sales_report", { _from: from.toISOString(), _to: to.toISOString() });
      if (error) throw error;
      return data as unknown as Report;
    },
  };
}

export function todayRange() { const f = startOfDay(new Date()); return { from: f, to: addDays(f, 1) }; }

const ranges = [
  { k: "today", l: "Today" }, { k: "yesterday", l: "Yesterday" }, { k: "7", l: "Last 7 days" }, { k: "month", l: "This month" }, { k: "custom", l: "Custom" },
] as const;

export function Reports() {
  const [r, setR] = useState<(typeof ranges)[number]["k"]>("today");
  const today = startOfDay(new Date());
  const [cf, setCf] = useState(today.toISOString().slice(0, 10));
  const [ct, setCt] = useState(today.toISOString().slice(0, 10));
  const { from, to } = useMemo(() => {
    if (r === "yesterday") return { from: addDays(today, -1), to: today };
    if (r === "7") return { from: addDays(today, -6), to: addDays(today, 1) };
    if (r === "month") return { from: new Date(today.getFullYear(), today.getMonth(), 1), to: addDays(today, 1) };
    if (r === "custom") { const f = startOfDay(new Date(cf)); const t = addDays(startOfDay(new Date(ct)), 1); return { from: f, to: t > f ? t : addDays(f, 1) }; }
    return { from: today, to: addDays(today, 1) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r, cf, ct, today.getTime()]);
  const q = useQuery(reportQuery(from, to));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {ranges.map((x) => (
          <button key={x.k} type="button" onClick={() => setR(x.k)} className={cn("rounded-lg border px-3 py-2 text-sm font-semibold", r === x.k ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card")}>{x.l}</button>
        ))}
        {r === "custom" && <><Input type="date" value={cf} onChange={(e) => setCf(e.target.value)} className="w-40" /><span className="text-sm">to</span><Input type="date" value={ct} onChange={(e) => setCt(e.target.value)} className="w-40" /></>}
      </div>
      {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} /> : q.data && <ReportView d={q.data} />}
      <p className="text-xs text-muted-foreground">Revenue counts only payments marked <b>paid</b> on orders that were not cancelled. Unpaid orders are shown separately. Net = revenue − expenses dated in this period.</p>
    </div>
  );
}

export function ReportView({ d }: { d: Report }) {
  const total = Object.values(d.by_method).reduce((a, b) => a + b, 0);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Revenue (paid)" value={formatRs(d.revenue)} tone="primary" />
        <Stat label="Orders (not cancelled)" value={d.orders} />
        <Stat label="Average paid order" value={d.paid_orders ? formatRs(Math.round(d.revenue / d.paid_orders)) : "—"} />
        <Stat label="Still unpaid" value={formatRs(d.unpaid_total)} />
        <Stat label="Delivery charges collected" value={formatRs(d.delivery_fees)} />
        <Stat label="Expenses" value={formatRs(d.expenses)} />
        <Stat label="Net operating result" value={`${d.net < 0 ? "-" : ""}${formatRs(Math.abs(d.net))}`} tone={d.net < 0 ? undefined : "primary"} />
      </div>
      <Panel title="Expenses by category">
        {Object.keys(d.expenses_by_category).length === 0 ? <Empty>No expenses in this period.</Empty> :
          <Rows rows={Object.entries(expenseLabel).map(([k, l]) => [l, formatRs(d.expenses_by_category[k] ?? 0)])} />}
      </Panel>
      <div className="grid gap-3 lg:grid-cols-3">
        <Panel title="Payments received">
          <Rows rows={Object.keys(paymentLabel).map((k) => [paymentLabel[k]!, formatRs(d.by_method[k] ?? 0)])} />
          <div className="mt-2 flex justify-between border-t border-border pt-2 text-sm font-bold"><span>Total</span><span>{formatRs(total)}</span></div>
        </Panel>
        <Panel title="Orders by source">
          <Rows rows={[["Walk-in", d.by_source["walk_in"] ?? 0], ["Phone", d.by_source["phone"] ?? 0], ["Website", d.by_source["website"] ?? 0]]} />
          <h4 className="mt-4 mb-2 text-sm">Fulfilment</h4>
          <Rows rows={["walk_in", "collection", "delivery"].map((k) => [typeLabel[k]!, d.by_type[k] ?? 0])} />
        </Panel>
        <Panel title="Orders by status">
          {Object.keys(d.by_status).length === 0 ? <Empty>No orders in this period.</Empty> :
            <Rows rows={(["pending", "accepted", "completed", "cancelled"] as OrderStatus[]).map((k) => [statusLabel[k], k === "accepted" ? (["accepted", "preparing", "ready", "out_for_delivery"] as const).reduce((n, s) => n + (d.by_status[s] ?? 0), 0) : d.by_status[k] ?? 0])} />}
        </Panel>
      </div>
    </div>
  );
}

function Rows({ rows }: { rows: (string | number)[][] }) {
  return <dl className="space-y-1.5 text-sm">{rows.map(([a, b]) => <div key={String(a)} className="flex justify-between gap-2"><dt className="text-muted-foreground">{a}</dt><dd className="font-semibold tabular-nums">{b}</dd></div>)}</dl>;
}
