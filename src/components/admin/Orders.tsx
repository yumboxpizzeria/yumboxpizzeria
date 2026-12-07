import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Search,
  Calendar,
  Globe,
  Phone,
  Store,
  User,
  Clock,
  ArrowUpDown,
  CreditCard,
  MapPin,
  ShoppingBag,
  ExternalLink,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatRs } from "@/lib/menu";
import { paymentLabel, statusLabel } from "@/lib/orders";
import { sourceLabel, typeLabel, type QueueOrder } from "@/lib/pos";
import { formatOrderDateTime } from "@/lib/dateTime";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { OrderCard, PayDialog } from "@/components/pos/OrderQueue";
import { Empty, ErrorBox, Loading } from "./ui";
import { cn } from "@/lib/utils";

const SELECT =
  "id,order_number,source,order_type,status,customer_name,customer_phone,address,area_name,instructions,rider_id,rider_name,dispatched_at,delivered_at,subtotal,discount_amount,discount_reason,table_number,delivery_fee,total,created_at,order_items(item_name,variant_name,quantity,line_total,order_item_modifiers(name)),payments(method,status,amount,amount_tendered)";

const filters = [
  "all",
  "website",
  "phone",
  "walk_in",
  "pending",
  "accepted",
  "completed",
  "cancelled",
] as const;
type F = (typeof filters)[number];

const fLabel = (f: F) =>
  f === "all"
    ? "All Orders"
    : f === "website"
      ? "Website"
      : f === "phone"
        ? "Phone"
        : f === "walk_in"
          ? "Walk-in"
          : statusLabel[f];

export function Orders({ canCash }: { canCash: boolean }) {
  const [f, setF] = useState<F>("all");
  const [days, setDays] = useState(7);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [payingOrder, setPayingOrder] = useState<QueueOrder | null>(null);

  const q = useQuery({
    queryKey: ["pos-queue", "admin", f, days, search],
    queryFn: async () => {
      let qb = supabase
        .from("orders")
        .select(SELECT)
        .gte("created_at", new Date(Date.now() - days * 86400_000).toISOString())
        .order("created_at", { ascending: false })
        .limit(300);

      if (f === "website") qb = qb.in("source", ["website", "online"]);
      else if (f === "walk_in") qb = qb.in("source", ["walk_in", "pos"]);
      else if (f === "phone") qb = qb.eq("source", "phone");
      else if (f !== "all") qb = qb.eq("status", f);

      const s = search.trim().replace(/[^\w\s-]/g, "");
      if (s) {
        qb = qb.or(
          `order_number.ilike.%${s}%,customer_phone.ilike.%${s.replace(/[\s-]/g, "")}%,customer_name.ilike.%${s}%`,
        );
      }
      const { data, error } = await qb;
      if (error) throw error;
      return data as unknown as QueueOrder[];
    },
  });

  const sel = q.data?.find((o) => o.id === open);

  const getSourceIcon = (src: string) => {
    switch (src) {
      case "website":
      case "online":
        return <Globe className="h-3.5 w-3.5 text-blue-500" />;
      case "phone":
        return <Phone className="h-3.5 w-3.5 text-emerald-500" />;
      default:
        return <Store className="h-3.5 w-3.5 text-amber-500" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return "bg-amber-500/10 text-amber-700 border-amber-500/30";
      case "accepted":
      case "preparing":
      case "ready":
      case "out_for_delivery":
        return "bg-primary/10 text-primary-text border-primary/30";
      case "completed":
        return "bg-emerald-500/10 text-emerald-700 border-emerald-500/30";
      case "cancelled":
        return "bg-destructive/10 text-destructive border-destructive/30";
      default:
        return "bg-muted text-muted-foreground border-border";
    }
  };

  return (
    <div className="space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            Orders & Fulfilment
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Monitor real-time customer orders, dispatch status, and payments
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-56 flex-1 sm:flex-initial">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search #, phone, or name..."
              className="pl-9 text-xs sm:text-sm"
            />
          </div>

          <div className="flex items-center gap-1.5 rounded-lg border border-input bg-card px-2.5 py-1.5 text-xs font-semibold text-muted-foreground">
            <Calendar className="h-3.5 w-3.5" />
            <select
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="bg-transparent font-medium text-foreground outline-none cursor-pointer"
            >
              <option value={1}>Last 24 hours</option>
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
            </select>
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        {filters.map((x) => (
          <button
            key={x}
            type="button"
            onClick={() => setF(x)}
            className={cn(
              "shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold transition-all",
              f === x
                ? "bg-foreground text-background shadow-xs"
                : "border border-border/80 bg-card text-muted-foreground hover:bg-surface hover:text-foreground",
            )}
          >
            {fLabel(x)}
          </button>
        ))}
      </div>

      {/* Orders Table View */}
      {q.isLoading ? (
        <Loading label="Loading orders..." />
      ) : q.error ? (
        <ErrorBox error={q.error} />
      ) : !q.data?.length ? (
        <Empty icon={ShoppingBag}>No orders found matching the selected criteria.</Empty>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[840px] text-left text-sm">
              <thead className="border-b border-border bg-surface/60 text-xs font-bold text-muted-foreground uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Time</th>
                  <th className="px-4 py-3">Source & Type</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {q.data.map((o) => {
                  const p = o.payments[0];
                  const isPending = o.status === "pending";
                  return (
                    <tr
                      key={o.id}
                      onClick={() => setOpen(o.id)}
                      className={cn(
                        "group cursor-pointer transition-colors hover:bg-surface/80",
                        isPending && "bg-amber-500/[0.03]",
                      )}
                    >
                      {/* Order Number */}
                      <td className="px-4 py-3 font-display font-bold text-foreground group-hover:text-primary-text transition-colors">
                        <div className="flex items-center gap-1.5">
                          <span>{o.order_number}</span>
                          {isPending && (
                            <span className="flex h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
                          )}
                        </div>
                      </td>

                      {/* Created Time */}
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                        {formatOrderDateTime(o.created_at)}
                      </td>

                      {/* Source & Type */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5 text-xs font-medium">
                          {getSourceIcon(o.source)}
                          <span>{sourceLabel[o.source]}</span>
                          <span className="text-muted-foreground/60">·</span>
                          <span className="text-muted-foreground">{typeLabel[o.order_type]}</span>
                          {o.table_number && (
                            <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[11px] font-bold text-primary-text">
                              T-{o.table_number}
                            </span>
                          )}
                          {o.order_type === "delivery" && o.rider_name && (
                            <span className="rounded bg-surface px-1.5 py-0.5 text-[11px] font-semibold text-foreground">
                              {o.rider_name}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Customer Name */}
                      <td className="max-w-44 truncate px-4 py-3 font-medium text-foreground">
                        {o.customer_name || (
                          <span className="text-muted-foreground italic">Guest</span>
                        )}
                      </td>

                      {/* Customer Phone */}
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                        {o.customer_phone || "—"}
                      </td>

                      {/* Total */}
                      <td className="whitespace-nowrap px-4 py-3 text-right font-display font-bold tabular-nums text-foreground">
                        <div>{formatRs(o.total)}</div>
                        {o.discount_amount != null && o.discount_amount > 0 && (
                          <div className="text-[11px] font-normal text-amber-600">
                            -{formatRs(o.discount_amount)}
                          </div>
                        )}
                      </td>

                      {/* Payment */}
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="flex items-center gap-2 flex-wrap">
                          {p ? (
                            <span
                              className={cn(
                                "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold",
                                p.status === "paid"
                                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700"
                                  : p.status === "void"
                                    ? "border-border bg-muted text-muted-foreground"
                                    : "border-amber-500/30 bg-amber-500/10 text-amber-700",
                              )}
                            >
                              <CreditCard className="h-3 w-3" />
                              <span>
                                {paymentLabel[p.method]} ·{" "}
                                {p.status === "paid"
                                  ? "Paid"
                                  : p.status === "void"
                                    ? "Void"
                                    : "Unpaid"}
                              </span>
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}

                          {canCash && o.status !== "cancelled" && p?.status !== "paid" && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPayingOrder(o);
                              }}
                              className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-xs font-bold text-emerald-700 hover:bg-emerald-500/20 transition-all cursor-pointer shadow-2xs"
                            >
                              Mark Paid
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3 text-right">
                        <span
                          className={cn(
                            "inline-block rounded-full border px-2.5 py-0.5 text-xs font-bold",
                            getStatusBadge(o.status),
                          )}
                        >
                          {statusLabel[o.status]}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Order Detail Modal */}
      <Dialog open={!!sel} onOpenChange={(v) => !v && setOpen(null)}>
        <DialogContent className="max-w-lg rounded-2xl p-6">
          <DialogHeader>
            <DialogTitle className="font-display text-xl font-bold">Order Details</DialogTitle>
          </DialogHeader>
          {sel && (
            <div className="space-y-4 pt-1">
              <OrderCard o={sel} canCash={canCash} />
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface p-3 text-xs font-semibold text-muted-foreground">
                <span>Subtotal {formatRs(sel.subtotal)}</span>
                {sel.discount_amount != null && sel.discount_amount > 0 && (
                  <span className="text-amber-600">
                    Discount -{formatRs(sel.discount_amount)}
                  </span>
                )}
                <span>Delivery {formatRs(sel.delivery_fee)}</span>
                <span className="font-display text-sm font-bold text-foreground">
                  Total {formatRs(sel.total)}
                </span>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Direct Payment Dialog */}
      {payingOrder && (() => {
        const paidPayments = payingOrder.payments.filter((p) => p.status === "paid");
        const paidTotal = paidPayments.reduce((sum, p) => sum + p.amount, 0);
        const pendingPayment = payingOrder.payments.find((p) => p.status === "pending");
        const balanceDue = Math.max(0, payingOrder.total - paidTotal);
        const activePayMethod = pendingPayment?.method ?? paidPayments[0]?.method ?? "cash";
        const amountToCollect = balanceDue > 0 ? balanceDue : (pendingPayment?.amount ?? payingOrder.total);

        return (
          <PayDialog
            open={!!payingOrder}
            order={payingOrder}
            method={activePayMethod}
            amountDue={amountToCollect}
            paidTotal={paidTotal}
            onClose={() => setPayingOrder(null)}
          />
        );
      })()}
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
      const { data, error } = await supabase
        .from("customers")
        .select("id,full_name,phone,address,created_at")
        .ilike("phone", `%${term}%`)
        .limit(20);
      if (error) throw error;
      const ids = data.map((c) => c.id);
      const orders = ids.length
        ? await supabase
            .from("orders")
            .select("id,customer_id,order_number,created_at,total,status")
            .in("customer_id", ids)
            .order("created_at", { ascending: false })
            .limit(200)
        : { data: [], error: null };
      if (orders.error) throw orders.error;
      return data.map((c) => ({
        ...c,
        orders: (orders.data ?? []).filter((o) => o.customer_id === c.id),
      }));
    },
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
          Customer Directory & History
        </h1>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Look up registered customer profiles, delivery addresses, and past order history
        </p>
      </div>

      <form
        className="flex max-w-md gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setTerm(phone.replace(/\D/g, ""));
        }}
      >
        <div className="relative flex-1">
          <Phone className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Search phone number (at least 4 digits)..."
            inputMode="tel"
            className="pl-9"
          />
        </div>
        <Button type="submit" className="font-bold">
          Search
        </Button>
      </form>

      {term.length < 4 ? (
        <Empty icon={Phone}>
          Enter at least 4 digits of a phone number to search customer records.
        </Empty>
      ) : q.isLoading ? (
        <Loading label="Searching customer database..." />
      ) : q.error ? (
        <ErrorBox error={q.error} />
      ) : !q.data?.length ? (
        <Empty icon={User}>No customer records found matching "{term}".</Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {q.data.map((c) => (
            <div key={c.id} className="rounded-2xl border border-border/80 bg-card p-5 shadow-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-display text-base font-bold text-foreground">
                    {c.full_name || "Unnamed Customer"}
                  </p>
                  <p className="font-mono text-xs font-semibold text-primary-text">{c.phone}</p>
                </div>
                <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
                  {c.orders.length} {c.orders.length === 1 ? "order" : "orders"}
                </span>
              </div>

              {c.address && (
                <div className="mt-2 flex items-start gap-1.5 text-xs text-muted-foreground">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  <p className="break-words">{c.address}</p>
                </div>
              )}

              <div className="mt-4 border-t border-border/60 pt-3">
                <p className="mb-2 text-xs font-bold text-muted-foreground uppercase tracking-wider">
                  Order History
                </p>
                {c.orders.length === 0 ? (
                  <p className="text-xs text-muted-foreground italic">No prior orders recorded.</p>
                ) : (
                  <ul className="divide-y divide-border/40 text-xs">
                    {c.orders.slice(0, 5).map((o) => (
                      <li key={o.id} className="flex items-center justify-between py-1.5">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-foreground">{o.order_number}</span>
                          <span className="text-muted-foreground">
                            {new Date(o.created_at).toLocaleDateString("en-PK", {
                              day: "numeric",
                              month: "short",
                            })}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-display font-semibold tabular-nums text-foreground">
                            {formatRs(o.total)}
                          </span>
                          <span className="rounded-md bg-surface px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                            {statusLabel[o.status]}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
