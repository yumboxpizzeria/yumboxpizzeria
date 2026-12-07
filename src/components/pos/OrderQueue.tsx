import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Phone, Printer, Bike, Pencil, Banknote } from "lucide-react";
import { toast } from "sonner";
import { printOrder } from "@/lib/print";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatRs } from "@/lib/menu";
import { paymentLabel, statusLabel, type OrderStatus } from "@/lib/orders";
import {
  nextLabel,
  nextStatus,
  queueQueryFor,
  sourceLabel,
  typeLabel,
  type QueueOrder,
} from "@/lib/pos";
import { formatOrderDateTime } from "@/lib/dateTime";
import {
  deliveryStateLabel,
  getDeliveryState,
  ridersQuery,
  type DeliveryState,
} from "@/lib/riders";
import { AddItemsDialog } from "./AddItemsDialog";
import { cn } from "@/lib/utils";

const filters = [
  { k: "pending", l: "New website" },
  { k: "active", l: "In progress" },
  { k: "done", l: "Done today" },
] as const;

export function useQueueRealtime() {
  const qc = useQueryClient();
  useEffect(() => {
    const ch = supabase
      .channel("pos-orders")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, (payload) => {
        if (
          payload.eventType === "INSERT" &&
          (payload.new as { status?: string }).status === "pending"
        ) {
          toast(
            `New website order ${(payload.new as { order_number?: string }).order_number ?? ""}`,
          );
        }
        qc.invalidateQueries({ queryKey: ["pos-queue"] });
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          qc.invalidateQueries({ queryKey: ["pos-queue"] });
        }
      });
    return () => {
      supabase.removeChannel(ch);
    };
  }, [qc]);
}

export function OrderQueue({
  canCash,
  onEditOrder,
}: {
  canCash: boolean;
  onEditOrder?: ((o: QueueOrder) => void) | undefined;
}) {
  const { data = [], isLoading } = useQuery(queueQueryFor(canCash));
  const [f, setF] = useState<(typeof filters)[number]["k"]>("pending");
  const list = data.filter((o) =>
    f === "pending"
      ? o.status === "pending"
      : f === "active"
        ? !["pending", "completed", "cancelled"].includes(o.status)
        : ["completed", "cancelled"].includes(o.status),
  );
  const count = (k: string) =>
    data.filter((o) =>
      k === "pending"
        ? o.status === "pending"
        : k === "active"
          ? !["pending", "completed", "cancelled"].includes(o.status)
          : ["completed", "cancelled"].includes(o.status),
    ).length;

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col gap-3">
      {/* Top Pinned Filters Bar */}
      <div className="shrink-0 flex flex-wrap gap-2">
        {filters.map((x) => (
          <button
            key={x.k}
            type="button"
            onClick={() => setF(x.k)}
            aria-pressed={f === x.k}
            className={cn(
              "inline-flex min-h-10 items-center rounded-xl border px-4 text-xs font-bold transition-all cursor-pointer",
              f === x.k
                ? "border-primary-cta bg-primary-cta text-white shadow-xs font-black"
                : "border-border bg-card hover:bg-surface text-muted-foreground hover:text-foreground",
            )}
          >
            {x.l} <span className="ml-1 opacity-80">({count(x.k)})</span>
          </button>
        ))}
      </div>

      {/* Scrollable Cards Container */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain pr-1 pb-10 scrollbar-thin">
        {isLoading ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3" aria-busy="true">
            <span className="sr-only">Loading orders…</span>
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="shimmer h-56 rounded-xl" />
            ))}
          </div>
        ) : list.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-12 text-center text-sm text-muted-foreground bg-card/50">
            No orders in &ldquo;{filters.find((x) => x.k === f)?.l ?? "this filter"}&rdquo;.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3 content-start">
            {list.map((o) => (
              <OrderCard key={o.id} o={o} canCash={canCash} onEditOrder={onEditOrder} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** Minutes since the order was placed; amber after 10 min, red after 20 min. Updates every 30s. */
function WaitChip({ createdAt }: { createdAt: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  const mins = Math.max(0, Math.floor((now - new Date(createdAt).getTime()) / 60000));
  const label = mins < 1 ? "just now" : mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)} h ${mins % 60} min`;
  return (
    <span
      className={cn(
        "mt-1 inline-flex items-center rounded-full px-2 py-0.5 text-xs font-bold tabular-nums",
        mins >= 20
          ? "bg-destructive/10 text-destructive"
          : mins >= 10
            ? "bg-warning/15 text-warning-foreground"
            : "bg-surface text-foreground",
      )}
    >
      Waiting {label}
    </span>
  );
}

export function OrderCard({
  o,
  canCash,
  onEditOrder,
}: {
  o: QueueOrder;
  canCash: boolean;
  onEditOrder?: ((o: QueueOrder) => void) | undefined;
}) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [addItemsOpen, setAddItemsOpen] = useState(false);
  const [assigningRider, setAssigningRider] = useState(false);
  const [selectedRiderId, setSelectedRiderId] = useState(o.rider_id ?? "");
  const ridersQ = useQuery({ ...ridersQuery, enabled: o.order_type === "delivery" && canCash });
  const activeRiders = (ridersQ.data ?? []).filter((r) => r.is_active);
  const deliveryState = getDeliveryState(o);

  const setDelivery = async (state: DeliveryState) => {
    setBusy(true);
    const { error } = await supabase.rpc("set_delivery_status", {
      _order_id: o.id,
      _state: state,
    });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`Delivery: ${deliveryStateLabel[state]}`);
    qc.invalidateQueries({ queryKey: ["pos-queue"] });
    qc.invalidateQueries({ queryKey: ["rider-shift-summary"] });
  };
  const paidPayments = o.payments.filter((p) => p.status === "paid");
  const paidTotal = paidPayments.reduce((sum, p) => sum + p.amount, 0);
  const pendingPayment = o.payments.find((p) => p.status === "pending");
  const balanceDue = Math.max(0, o.total - paidTotal);
  const excessPaid = Math.max(0, paidTotal - o.total);
  const isFullyPaid = o.total > 0 && paidTotal >= o.total;
  const isPartiallyPaid = paidTotal > 0 && o.total > paidTotal;
  const isOverpaid = paidTotal > o.total;
  const activePayMethod = pendingPayment?.method ?? paidPayments[0]?.method ?? "cash";
  const amountToCollect = balanceDue > 0 ? balanceDue : (pendingPayment?.amount ?? o.total);
  const next = nextStatus(o);
  const closed = o.status === "completed" || o.status === "cancelled";

  const move = async (status: OrderStatus, note?: string) => {
    setBusy(true);
    const { error } = await supabase.rpc("update_order_status", {
      _order_id: o.id,
      _status: status,
      ...(note ? { _note: note } : {}),
    });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    qc.invalidateQueries({ queryKey: ["pos-queue"] });
  };

  return (
    <article
      className={cn(
        "flex flex-col gap-2 rounded-2xl border bg-card p-4 text-foreground shadow-2xs",
        o.status === "pending" ? "border-primary" : "border-border",
      )}
    >
      <header className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <p className="text-lg font-bold">{o.order_number}</p>
            {o.table_number && (
              <span className="rounded-md bg-primary-soft text-primary-text text-xs font-bold px-1.5 py-0.5">
                Table: {o.table_number}
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground font-mono">
            {formatOrderDateTime(o.created_at)} · {sourceLabel[o.source]} · {typeLabel[o.order_type]}
          </p>
          {!closed && <WaitChip createdAt={o.created_at} />}
        </div>
        <span
          className={cn(
            "rounded-full px-2.5 py-1 text-xs font-bold",
            o.status === "cancelled"
              ? "bg-destructive/10 text-destructive"
              : o.status === "pending"
                ? "bg-primary-cta text-white"
                : "bg-surface",
          )}
        >
          {statusLabel[o.status]}
        </span>
      </header>
      {canCash && (
        <div className="text-sm">
          <p className="font-semibold">{o.customer_name}</p>
          {o.customer_phone && (
            <a
              href={`tel:${o.customer_phone}`}
              className="inline-flex items-center gap-1 text-primary-text"
            >
              <Phone className="h-3.5 w-3.5" />
              {o.customer_phone}
            </a>
          )}
          {o.address && (
            <p className="text-xs text-muted-foreground">
              {o.address}
              {o.area_name && ` — ${o.area_name}`}
            </p>
          )}
          {o.order_type === "delivery" && (
            <div className="mt-1.5 space-y-1.5 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <Bike className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                {assigningRider ? (
                  <div className="flex items-center gap-1">
                    <select
                      aria-label="Assign rider"
                      value={selectedRiderId}
                      onChange={(e) => setSelectedRiderId(e.target.value)}
                      className="h-8 rounded-md border border-border bg-card px-2 text-xs text-foreground"
                      autoFocus
                    >
                      <option value="">Unassigned</option>
                      {activeRiders.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                    <Button
                      size="touch"
                      className="h-8 px-2.5 text-xs"
                      disabled={busy}
                      onClick={async () => {
                        const chosen = activeRiders.find((r) => r.id === selectedRiderId);
                        const { error } = await supabase.rpc("assign_rider", {
                          _order_id: o.id,
                          _rider_id: selectedRiderId || null,
                          _rider_name: chosen?.name ?? null,
                        });
                        if (error) {
                          toast.error(error.message);
                        } else {
                          toast.success(chosen ? `Assigned to ${chosen.name}` : "Rider unassigned");
                          qc.invalidateQueries({ queryKey: ["pos-queue"] });
                          qc.invalidateQueries({ queryKey: ["rider-shift-summary"] });
                        }
                        setAssigningRider(false);
                      }}
                    >
                      Save
                    </Button>
                    <button
                      type="button"
                      onClick={() => setAssigningRider(false)}
                      className="px-1 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedRiderId(o.rider_id ?? "");
                      setAssigningRider(true);
                    }}
                    className="inline-flex items-center gap-1 font-semibold text-primary-text hover:underline cursor-pointer"
                  >
                    <span>{o.rider_name ? `Rider: ${o.rider_name}` : "+ Assign Rider"}</span>
                  </button>
                )}

                <span
                  className={cn(
                    "ml-auto rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                    deliveryState === "delivered"
                      ? "bg-success/15 text-success"
                      : deliveryState === "out_for_delivery"
                        ? "bg-primary/15 text-primary-text"
                        : "bg-muted text-muted-foreground",
                  )}
                >
                  {deliveryStateLabel[deliveryState]}
                </span>
              </div>

              {o.status !== "cancelled" && (
                <div className="flex flex-wrap gap-1.5">
                  {deliveryState === "pending" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setDelivery("out_for_delivery")}
                      className="rounded-md border border-border bg-card px-2 py-1 text-[11px] font-semibold text-foreground hover:bg-muted cursor-pointer disabled:opacity-50"
                    >
                      Out for Delivery
                    </button>
                  )}
                  {deliveryState === "out_for_delivery" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setDelivery("delivered")}
                      className="rounded-md border border-success/40 bg-success/10 px-2 py-1 text-[11px] font-semibold text-success hover:bg-success/20 cursor-pointer disabled:opacity-50"
                    >
                      Mark Delivered
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
      {!canCash && o.area_name && (
        <p className="text-xs text-muted-foreground">Area: {o.area_name}</p>
      )}
      <ul className="space-y-0.5 border-t border-border pt-2 text-sm">
        {o.order_items.map((it, i) => (
          <li key={i} className="flex justify-between gap-2">
            <span>
              {it.quantity} × {it.item_name}
              {(it.variant_name || it.order_item_modifiers.length > 0) && (
                <span className="text-xs text-muted-foreground">
                  {" "}
                  (
                  {[it.variant_name, ...it.order_item_modifiers.map((m) => m.name)]
                    .filter(Boolean)
                    .join(", ")}
                  )
                </span>
              )}
            </span>
            {canCash && <span>{formatRs(it.line_total)}</span>}
          </li>
        ))}
      </ul>
      {o.instructions && (
        <p className="rounded bg-warning/10 p-2 text-xs">Note: {o.instructions}</p>
      )}
      {canCash && (
        <div className="flex flex-col border-t border-border pt-2 text-sm gap-1">
          <div className="flex items-center justify-between">
            <div className="flex items-baseline gap-1.5">
              <span className="font-bold">{formatRs(o.total)}</span>
              {isPartiallyPaid && (
                <span className="text-xs font-bold text-amber-600">
                  (Due: {formatRs(balanceDue)})
                </span>
              )}
            </div>
            <div>
              {isFullyPaid && (
                <span className="text-xs font-bold text-success">
                  {paidPayments[0] ? paymentLabel[paidPayments[0].method] : "Paid"} · Paid
                  {paidPayments[0]?.amount_tendered != null &&
                    paidPayments[0].amount_tendered > o.total &&
                    ` · chg ${formatRs(paidPayments[0].amount_tendered - o.total)}`}
                </span>
              )}
              {isPartiallyPaid && (
                <span className="text-xs font-bold text-amber-600 bg-amber-500/10 px-2 py-0.5 rounded">
                  Partial ({formatRs(paidTotal)}) · Due {formatRs(balanceDue)}
                </span>
              )}
              {!isFullyPaid && !isPartiallyPaid && (
                <span className="text-xs font-semibold text-muted-foreground">
                  {pendingPayment ? paymentLabel[pendingPayment.method] : "Cash"} · Unpaid
                </span>
              )}
            </div>
          </div>
          {!!o.discount_amount && (
            <span className="text-xs text-emerald-600 font-medium">
              Discount: -{formatRs(o.discount_amount)}
            </span>
          )}
        </div>
      )}
      {canCash &&
        o.order_type === "delivery" &&
        (o.status === "pending" || o.status === "accepted") &&
        !isFullyPaid && <FeeEditor o={o} />}
      {o.status === "cancelled" && <p className="text-xs text-destructive">Order cancelled</p>}
      <div className="flex flex-wrap gap-2">
        <Button size="touch" variant="outline" className="flex-1" onClick={() => printOrder(o, "kot")}>
          <Printer className="h-3.5 w-3.5" /> Kitchen ticket
        </Button>
        {canCash && (
          <Button
            size="touch"
            variant="outline"
            className="flex-1"
            onClick={() => printOrder(o, "receipt")}
          >
            <Printer className="h-3.5 w-3.5" /> Receipt
          </Button>
        )}
        {canCash && (
          <Button
            size="touch"
            variant="outline"
            className="flex-1"
            onClick={() => printOrder(o, "both")}
          >
            <Printer className="h-3.5 w-3.5" /> Print Both
          </Button>
        )}
      </div>
      {!closed && canCash && (
        <div className="flex flex-wrap gap-2 pt-1">
          <Button
            size="touch"
            variant="secondary"
            className="flex-1 font-semibold flex items-center justify-center gap-1.5"
            onClick={() => {
              if (onEditOrder) {
                onEditOrder(o);
              } else {
                setAddItemsOpen(true);
              }
            }}
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>Edit Order</span>
          </Button>
          {next && (
            <Button size="touch" className="flex-1" disabled={busy} onClick={() => move(next)}>
              {nextLabel[next]}
            </Button>
          )}
          {(pendingPayment || balanceDue > 0) && (
            <Button size="touch" variant="outline" onClick={() => setPayOpen(true)}>
              {isPartiallyPaid ? `Collect Balance (${formatRs(balanceDue)})` : "Mark paid"}
            </Button>
          )}
          <Button
            size="touch"
            variant="ghost"
            className="text-destructive"
            onClick={() => setCancelOpen(true)}
          >
            Cancel
          </Button>
        </div>
      )}
      {/* If order is completed but has pending balance, allow cashier to collect payment */}
      {o.status === "completed" && canCash && (pendingPayment || balanceDue > 0) && (
        <div className="flex flex-wrap gap-2 pt-1">
          <Button
            size="touch"
            variant="default"
            className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
            onClick={() => setPayOpen(true)}
          >
            <Banknote className="h-3.5 w-3.5" />
            <span>{isPartiallyPaid ? `Collect Balance (${formatRs(balanceDue)})` : `Mark Paid (${formatRs(amountToCollect)})`}</span>
          </Button>
        </div>
      )}
      <AddItemsDialog
        order={o}
        open={addItemsOpen}
        onOpenChange={setAddItemsOpen}
      />
      <CancelDialog
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onConfirm={async (r) => {
          await move("cancelled", r);
          setCancelOpen(false);
        }}
      />
      <PayDialog
        open={payOpen}
        order={o}
        method={activePayMethod}
        amountDue={amountToCollect}
        paidTotal={paidTotal}
        onClose={() => setPayOpen(false)}
      />
    </article>
  );
}

function CancelDialog({
  open,
  onClose,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-display normal-case">Cancel order</DialogTitle>
        </DialogHeader>
        <Input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Reason (required)"
          maxLength={200}
        />
        <Button
          variant="destructive"
          disabled={!reason.trim()}
          onClick={() => onConfirm(reason.trim())}
        >
          Cancel order
        </Button>
      </DialogContent>
    </Dialog>
  );
}

export function PayDialog({
  open,
  order,
  method: initial,
  amountDue,
  paidTotal,
  onClose,
}: {
  open: boolean;
  order: QueueOrder;
  method: string;
  amountDue: number;
  paidTotal: number;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [method, setMethod] = useState(initial);
  const [tendered, setTendered] = useState("");
  const [ref, setRef] = useState("");
  const change = tendered ? Number(tendered) - amountDue : null;
  const save = async () => {
    const { error } = await supabase.rpc("record_payment", {
      _order_id: order.id,
      _method: method as "cash",
      ...(method === "cash" && tendered ? { _amount_tendered: Number(tendered) } : {}),
      ...(ref ? { _reference: ref } : {}),
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`${order.order_number} payment recorded — ${formatRs(amountDue)}`);
    qc.invalidateQueries({ queryKey: ["pos-queue"] });
    onClose();
  };
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-display normal-case">
            {paidTotal > 0 ? `Collect Balance — ${formatRs(amountDue)}` : `Payment — ${formatRs(amountDue)}`}
          </DialogTitle>
          {paidTotal > 0 && (
            <p className="text-xs text-muted-foreground">
              Order Total: {formatRs(order.total)} · Previously Received: {formatRs(paidTotal)}
            </p>
          )}
        </DialogHeader>
        <div className="grid grid-cols-4 gap-1.5">
          {Object.entries(paymentLabel).map(([v, l]) => (
            <button
              key={v}
              type="button"
              onClick={() => setMethod(v)}
              className={cn(
                "rounded-lg border py-2 text-xs font-semibold",
                method === v ? "border-primary bg-primary/10 text-primary-text" : "border-border",
              )}
            >
              {l}
            </button>
          ))}
        </div>
        {method === "cash" ? (
          <div className="flex items-center gap-2">
            <Input
              value={tendered}
              onChange={(e) => setTendered(e.target.value.replace(/\D/g, ""))}
              placeholder="Cash received"
              inputMode="numeric"
            />
            <span className="whitespace-nowrap text-sm font-semibold">
              {change === null ? "" : change < 0 ? "Short" : `Change ${formatRs(change)}`}
            </span>
          </div>
        ) : (
          <Input
            value={ref}
            onChange={(e) => setRef(e.target.value)}
            placeholder="Transaction ID (optional)"
            maxLength={100}
          />
        )}
        <Button disabled={change !== null && change < 0} onClick={save}>
          Confirm payment
        </Button>
      </DialogContent>
    </Dialog>
  );
}

function FeeEditor({ o }: { o: QueueOrder }) {
  const qc = useQueryClient();
  const [fee, setFee] = useState(o.delivery_fee_confirmed === false ? "" : String(o.delivery_fee));
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    const { error } = await supabase.rpc("set_delivery_fee", {
      _order_id: o.id,
      _fee: Number(fee),
    });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`Delivery charges saved for ${o.order_number}`);
    qc.invalidateQueries({ queryKey: ["pos-queue"] });
  };
  return (
    <div className="flex items-center gap-2 rounded-lg bg-surface p-2 text-sm">
      <span className="whitespace-nowrap font-medium">
        Delivery charges
        {o.delivery_fee_confirmed === false && (
          <span className="block text-xs text-warning">Not confirmed</span>
        )}
      </span>
      <Input
        value={fee}
        onChange={(e) => setFee(e.target.value.replace(/\D/g, "").slice(0, 5))}
        placeholder="Rs."
        inputMode="numeric"
        className="h-9"
      />
      <Button size="touch" disabled={busy || fee === "" || Number(fee) > 10000} onClick={save}>
        Save
      </Button>
    </div>
  );
}
