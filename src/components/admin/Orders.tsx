import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatRs } from "@/lib/menu";
import { paymentLabel, statusLabel } from "@/lib/orders";
import { sourceLabel, typeLabel, type QueueOrder } from "@/lib/pos";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { OrderCard } from "@/components/pos/OrderQueue";
import { Empty, ErrorBox, Loading } from "./ui";
import { cn } from "@/lib/utils";

const SELECT = "id,order_number,source,order_type,status,customer_name,customer_phone,address,area_name,instructions,subtotal,delivery_fee,total,created_at,order_items(item_name,variant_name,quantity,line_total,order_item_modifiers(name)),payments(method,status,amount,amount_tendered)";
const filters = ["all", "website", "phone", "walk_in", "pending", "accepted", "completed", "cancelled"] as const;
type F = (typeof filters)[number];
const fLabel = (f: F) => f === "all" ? "All" : f === "website" ? "Website" : f === "phone" ? "Phone" : f === "walk_in" ? "Walk-in" : statusLabel[f];

export function Orders({ canCash }: { canCash: boolean }) {
  const [f, setF] = useState<F>("all");
  const [days, setDays] = useState(7);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ["pos-queue", "admin", f, days, search],
    queryFn: async () => {
      let qb = supabase.from("orders").select(SELECT).gte("created_at", new Date(Date.now() - days * 86400_000).toISOString()).order("created_at", { ascending: false }).limit(300);
      if (f === "website") qb = qb.in("source", ["website", "online"]);
      else if (f === "walk_in") qb = qb.in("source", ["walk_in", "pos"]);
      else if (f === "phone") qb = qb.eq("source", "phone");
      else if (f !== "all") qb = qb.eq("status", f);
      const s = search.trim().replace(/[^\w\s-]/g, "");
      if (s) qb = qb.or(`order_number.ilike.%${s}%,customer_phone.ilike.%${s.replace(/[\s-]/g, "")}%,customer_name.ilike.%${s}%`);
      const { data, error } = await qb;
      if (error) throw error;
      return data as unknown as QueueOrder[];
    },
  });
  const sel = q.data?.find((o) => o.id === open);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {filters.map((x) => <button key={x} type="button" onClick={() => setF(x)} className={cn("rounded-lg border px-3 py-1.5 text-xs font-semibold", f === x ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card")}>{fLabel(x)}</button>)}
      </div>
      <div className="flex flex-wrap gap-2">
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Order #, phone or name" className="max-w-xs" />
        <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="h-10 rounded-lg border border-input bg-card px-3 text-sm">
          <option value={1}>Last 24 hours</option><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option>
        </select>
      </div>
      {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} /> : !q.data?.length ? <Empty>No orders match.</Empty> : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="bg-surface text-left text-xs text-muted-foreground"><tr>
              {["Order", "Time", "Source", "Type", "Customer", "Phone", "Total", "Payment", "Status"].map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}
            </tr></thead>
            <tbody className="divide-y divide-border">
              {q.data.map((o) => {
                const p = o.payments[0];
                return (
                  <tr key={o.id} onClick={() => setOpen(o.id)} className="cursor-pointer hover:bg-surface">
                    <td className="px-3 py-2 font-bold">{o.order_number}</td>
                    <td className="whitespace-nowrap px-3 py-2">{new Date(o.created_at).toLocaleString("en-PK", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</td>
                    <td className="px-3 py-2">{sourceLabel[o.source]}</td>
                    <td className="px-3 py-2">{typeLabel[o.order_type]}</td>
                    <td className="max-w-40 truncate px-3 py-2">{o.customer_name}</td>
                    <td className="whitespace-nowrap px-3 py-2">{o.customer_phone || "—"}</td>
                    <td className="whitespace-nowrap px-3 py-2 font-semibold">{formatRs(o.total)}</td>
                    <td className="whitespace-nowrap px-3 py-2">{p ? `${paymentLabel[p.method]} · ${p.status === "paid" ? "Paid" : p.status === "void" ? "Void" : "Unpaid"}` : "—"}</td>
                    <td className="px-3 py-2"><span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", o.status === "cancelled" ? "bg-destructive/10 text-destructive" : o.status === "pending" ? "bg-primary text-primary-foreground" : "bg-surface")}>{statusLabel[o.status]}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Dialog open={!!sel} onOpenChange={(v) => !v && setOpen(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle className="font-display normal-case">Order details</DialogTitle></DialogHeader>
          {sel && <>
            <OrderCard o={sel} canCash={canCash} />
            <p className="text-xs text-muted-foreground">Subtotal {formatRs(sel.subtotal)} · Delivery {formatRs(sel.delivery_fee)} · Total {formatRs(sel.total)}</p>
          </>}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function Customers() {
  const [phone, setPhone] = useState("");
  const [term, setTerm] = useState("");
  const q = useQuery({
    queryKey: ["customer-history", term],
    enabled: term.length >= 4,
    queryFn: async () => {
      const { data, error } = await supabase.from("customers").select("id,full_name,phone,address,created_at").ilike("phone", `%${term}%`).limit(20);
      if (error) throw error;
      const ids = data.map((c) => c.id);
      const orders = ids.length ? await supabase.from("orders").select("id,customer_id,order_number,created_at,total,status").in("customer_id", ids).order("created_at", { ascending: false }).limit(200) : { data: [], error: null };
      if (orders.error) throw orders.error;
      return data.map((c) => ({ ...c, orders: (orders.data ?? []).filter((o) => o.customer_id === c.id) }));
    },
  });
  return (
    <div className="space-y-3">
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setTerm(phone.replace(/\D/g, "")); }}>
        <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Search by phone (at least 4 digits)" inputMode="tel" className="max-w-xs" />
        <Button type="submit">Search</Button>
      </form>
      {term.length < 4 ? <Empty>Enter a phone number to see a customer's past orders.</Empty> : q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} /> : !q.data?.length ? <Empty>No customer found.</Empty> : (
        <div className="grid gap-3 md:grid-cols-2">
          {q.data.map((c) => (
            <div key={c.id} className="rounded-xl border border-border bg-card p-4">
              <p className="font-semibold">{c.full_name}</p>
              <p className="text-sm text-primary">{c.phone}</p>
              {c.address && <p className="break-words text-xs text-muted-foreground">{c.address}</p>}
              <ul className="mt-3 divide-y divide-border text-sm">
                {c.orders.length === 0 && <li className="py-1 text-muted-foreground">No orders</li>}
                {c.orders.map((o) => <li key={o.id} className="flex justify-between gap-2 py-1"><span>{o.order_number} · {new Date(o.created_at).toLocaleDateString("en-PK")}</span><span>{formatRs(o.total)} · {statusLabel[o.status]}</span></li>)}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
