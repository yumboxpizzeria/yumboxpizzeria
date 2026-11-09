import { Check, MessageCircle, Phone } from "lucide-react";
import { formatRs } from "@/lib/menu";
import { paymentLabel, statusLabel, statusSteps, stepIndex, type OrderSummary } from "@/lib/orders";
import { telHref, useShop } from "@/lib/shop";
import { cn } from "@/lib/utils";

const timeFmt = new Intl.DateTimeFormat("en-PK", {
  hour: "numeric",
  minute: "2-digit",
  day: "numeric",
  month: "short",
  timeZone: "Asia/Karachi",
});

export function OrderProgress({ order }: { order: OrderSummary }) {
  if (order.status === "cancelled") {
    return (
      <p
        role="status"
        className="rounded-xl border border-destructive/50 bg-destructive/10 p-4 font-semibold text-destructive"
      >
        This order was cancelled. Please call us if you have questions.
      </p>
    );
  }
  const steps = statusSteps();
  const current = stepIndex(order.status);
  return (
    <div>
      <ol className="flex items-start" aria-label="Order progress">
        {steps.map((s, i) => {
          const done = i < current || order.status === "completed";
          const isCurrent = i === current && order.status !== "completed";
          return (
            <li
              key={s}
              aria-current={isCurrent ? "step" : undefined}
              className="flex flex-1 flex-col items-center text-center"
            >
              <div className="flex w-full items-center">
                <span
                  className={cn(
                    "h-0.5 flex-1",
                    i === 0 ? "bg-transparent" : i <= current ? "bg-primary-cta" : "bg-border",
                  )}
                />
                <span
                  className={cn(
                    "relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2",
                    done && "border-primary-cta bg-primary-cta text-white",
                    isCurrent && "border-primary-cta bg-card text-primary-text",
                    !done && !isCurrent && "border-border bg-card",
                  )}
                >
                  {done ? (
                    <Check className="h-4 w-4" aria-hidden />
                  ) : isCurrent ? (
                    <span
                      className="h-2.5 w-2.5 rounded-full bg-primary-cta motion-safe:animate-pulse"
                      aria-hidden
                    />
                  ) : null}
                </span>
                <span
                  className={cn(
                    "h-0.5 flex-1",
                    i === steps.length - 1
                      ? "bg-transparent"
                      : i < current
                        ? "bg-primary-cta"
                        : "bg-border",
                  )}
                />
              </div>
              <span
                className={cn(
                  "mt-2 text-xs font-semibold uppercase tracking-wide",
                  done || isCurrent ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {statusLabel[s]}
                {isCurrent && <span className="sr-only"> (current step)</span>}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="mt-4 text-center text-xs text-muted-foreground">
        Placed {timeFmt.format(new Date(order.created_at))} · updates automatically
      </p>
    </div>
  );
}

export function OrderHelp() {
  const shop = useShop();
  return (
    <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl bg-surface p-4 text-sm">
      <span className="font-semibold text-foreground">Questions about your order?</span>
      <a
        href={telHref(shop.phone)}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-card px-4 font-semibold hover:border-foreground/30"
      >
        <Phone className="h-4 w-4" aria-hidden /> Call {shop.phone}
      </a>
      <a
        href={shop.whatsappUrl}
        target="_blank"
        rel="noreferrer"
        className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800"
      >
        <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    </div>
  );
}

export function OrderItems({ order }: { order: OrderSummary }) {
  const feePending = order.order_type === "delivery" && order.delivery_fee_confirmed === false;
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-card">
      <ul className="divide-y divide-border">
        {order.items.map((it, i) => (
          <li key={i} className="flex justify-between gap-4 py-3 text-sm">
            <div className="min-w-0">
              <p className="font-semibold">
                {it.quantity} × {it.name}
              </p>
              {(it.variant || it.modifiers.length > 0) && (
                <p className="break-words text-xs text-muted-foreground">
                  {[it.variant, ...it.modifiers].filter(Boolean).join(" · ")}
                </p>
              )}
            </div>
            <span className="shrink-0 font-price">{formatRs(it.line_total)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-3 space-y-1.5 border-t border-border pt-3 text-sm">
        <div className="flex justify-between text-subtle">
          <dt>Subtotal</dt>
          <dd className="font-price">{formatRs(order.subtotal)}</dd>
        </div>
        {!!order.discount_amount && order.discount_amount > 0 && (
          <div className="flex justify-between text-subtle">
            <dt>Discount</dt>
            <dd className="font-price">−{formatRs(order.discount_amount)}</dd>
          </div>
        )}
        {order.order_type === "delivery" && (
          <div className="flex justify-between text-subtle">
            <dt>Delivery {order.area_name && `(${order.area_name})`}</dt>
            <dd className="font-price">
              {feePending ? "Confirmed by phone" : formatRs(order.delivery_fee)}
            </dd>
          </div>
        )}
        <div className="flex justify-between text-lg">
          <dt className="font-semibold">{feePending ? "Total (excl. delivery)" : "Total"}</dt>
          <dd className="font-price text-foreground">{formatRs(order.total)}</dd>
        </div>
        {feePending && (
          <p className="text-xs text-muted-foreground">
            We'll confirm the delivery charge when we call you.
          </p>
        )}
        {order.payment_method && (
          <div className="flex justify-between text-xs text-muted-foreground">
            <dt>Payment</dt>
            <dd>
              {paymentLabel[order.payment_method] ?? order.payment_method} — pay on{" "}
              {order.order_type === "delivery" ? "delivery" : "collection"}
            </dd>
          </div>
        )}
      </dl>
    </div>
  );
}
