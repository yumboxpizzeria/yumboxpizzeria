import { Check } from "lucide-react";
import { formatRs } from "@/lib/menu";
import { paymentLabel, statusLabel, statusSteps, stepIndex, type OrderSummary } from "@/lib/orders";
import { cn } from "@/lib/utils";

export function OrderProgress({ order }: { order: OrderSummary }) {
  if (order.status === "cancelled") {
    return (
      <p className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 font-semibold text-destructive">
        This order was cancelled. Please call us if you have questions.
      </p>
    );
  }
  const steps = statusSteps();
  const current = stepIndex(order.status);
  return (
    <ol className="flex items-start">
      {steps.map((s, i) => {
        const done = i <= current;
        return (
          <li key={s} className="flex flex-1 flex-col items-center text-center">
            <div className="flex w-full items-center">
              <span
                className={cn(
                  "h-0.5 flex-1",
                  i === 0 ? "bg-transparent" : done ? "bg-primary" : "bg-border",
                )}
              />
              <span
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2",
                  done
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card",
                )}
              >
                {done && <Check className="h-4 w-4" />}
              </span>
              <span
                className={cn(
                  "h-0.5 flex-1",
                  i === steps.length - 1
                    ? "bg-transparent"
                    : i < current
                      ? "bg-primary"
                      : "bg-border",
                )}
              />
            </div>
            <span
              className={cn(
                "mt-2 text-xs font-semibold uppercase tracking-wide",
                done ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {statusLabel[s]}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function OrderItems({ order }: { order: OrderSummary }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-card">
      <ul className="divide-y divide-border">
        {order.items.map((it, i) => (
          <li key={i} className="flex justify-between gap-4 py-3 text-sm">
            <div>
              <p className="font-semibold">
                {it.quantity} × {it.name}
              </p>
              {(it.variant || it.modifiers.length > 0) && (
                <p className="text-xs text-muted-foreground">
                  {[it.variant, ...it.modifiers].filter(Boolean).join(" · ")}
                </p>
              )}
            </div>
            <span className="font-price">{formatRs(it.line_total)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-3 space-y-1.5 border-t border-border pt-3 text-sm">
        <div className="flex justify-between text-subtle">
          <dt>Subtotal</dt>
          <dd className="font-price">{formatRs(order.subtotal)}</dd>
        </div>
        {order.order_type === "delivery" && (
          <div className="flex justify-between text-subtle">
            <dt>Delivery {order.area_name && `(${order.area_name})`}</dt>
            <dd className="font-price">
              {order.delivery_fee_confirmed === false
                ? "Confirmed by phone"
                : formatRs(order.delivery_fee)}
            </dd>
          </div>
        )}
        <div className="flex justify-between text-lg">
          <dt className="font-semibold">Total</dt>
          <dd className="font-price text-primary">{formatRs(order.total)}</dd>
        </div>
        {order.order_type === "delivery" && order.delivery_fee_confirmed === false && (
          <p className="text-xs text-muted-foreground">
            Delivery charges will be confirmed by phone.
          </p>
        )}
        {order.payment_method && (
          <div className="flex justify-between text-xs text-muted-foreground">
            <dt>Payment</dt>
            <dd>
              {paymentLabel[order.payment_method]} — pay on{" "}
              {order.order_type === "delivery" ? "delivery" : "collection"}
            </dd>
          </div>
        )}
      </dl>
    </div>
  );
}
