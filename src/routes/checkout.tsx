import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { z } from "zod";
import { Loader2, MapPin, Bike, Store, Clock } from "lucide-react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { CartItem } from "@/components/site/CartSheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useCart } from "@/lib/cart";
import { formatRs } from "@/lib/menu";
import { DELIVERY_FEE_FROM, MIN_ORDER_DELIVERY, isOpenNow, SHOP_ADDRESS } from "@/lib/config";
import { trackEvent } from "@/lib/analytics";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/checkout")({
  head: () => ({
    meta: [
      { title: "Checkout — YUMBOX Peshawar" },
      { name: "description", content: "Complete your YUMBOX order for delivery or collection." },
      { property: "og:title", content: "Checkout — YUMBOX" },
      { property: "og:description", content: "Complete your YUMBOX order." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Checkout,
});

const schema = z.object({
  full_name: z.string().trim().min(2, "Please enter your full name").max(100),
  phone: z
    .string()
    .trim()
    .transform((v) => {
      const digits = v.replace(/[\s-]/g, "");
      if (digits.startsWith("+92")) return "0" + digits.slice(3);
      if (digits.startsWith("0092")) return "0" + digits.slice(4);
      if (digits.startsWith("92") && digits.length === 12) return "0" + digits.slice(2);
      if (digits.length === 10 && digits.startsWith("3")) return "0" + digits;
      return digits;
    })
    .pipe(z.string().regex(/^03\d{9}$/, "Enter a valid mobile number, e.g. 0321-2719719")),
  email: z.union([z.literal(""), z.string().trim().email("Enter a valid email").max(255)]),
  address: z.string().trim().max(300),
  area_id: z.string(),
  instructions: z.string().trim().max(500),
});

const methods = [
  { v: "cash", l: "Cash on Delivery", urdu: "کیش آن ڈلیوری" },
  { v: "jazzcash", l: "JazzCash", urdu: "جاز کیش" },
  { v: "easypaisa", l: "EasyPaisa", urdu: "ایزی پیسہ" },
  { v: "card", l: "Card on Delivery", urdu: "کارڈ" },
] as const;

function Checkout() {
  const cart = useCart();
  const navigate = useNavigate();
  const [type, setType] = useState<"delivery" | "collection">(cart.orderType);
  const [method, setMethod] = useState<(typeof methods)[number]["v"]>("cash");
  const [form, setForm] = useState({
    full_name: "",
    phone: "",
    email: "",
    address: "",
    area_id: "",
    instructions: "",
  });
  const [errors, setErrors] = useState<{ [k: string]: string | undefined }>({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const idemKey = useRef<string>(crypto.randomUUID());

  const handleTypeChange = (t: "delivery" | "collection") => {
    setType(t);
    cart.setOrderType(t);
  };

  const set =
    (k: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));

  if (cart.lines.length === 0) {
    return (
      <SiteLayout>
        <div className="mx-auto max-w-md px-4 py-24 text-center">
          <h1 className="text-3xl font-bold">Your cart is empty.</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Add items from the menu before checking out.
          </p>
          <Button asChild size="lg" variant="pill" className="mt-6 min-h-12 font-bold px-7">
            <Link to="/menu">Browse Menu</Link>
          </Button>
        </div>
      </SiteLayout>
    );
  }

  const openNow = isOpenNow();
  const isBelowMin = type === "delivery" && cart.subtotal < MIN_ORDER_DELIVERY;
  const diffMin = MIN_ORDER_DELIVERY - cart.subtotal;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (type === "delivery" && cart.subtotal < MIN_ORDER_DELIVERY) {
      setServerError(
        `Minimum delivery order is Rs. ${MIN_ORDER_DELIVERY}. Please add more items or choose pickup.`,
      );
      return;
    }

    setServerError(null);
    const parsed = schema.safeParse(form);
    const errs: Record<string, string> = {};
    if (!parsed.success) {
      parsed.error.issues.forEach((i) => {
        errs[String(i.path[0])] ??= i.message;
      });
    }
    if (type === "delivery" && form.address.trim().length < 5) {
      errs["address"] = "Please enter your delivery address";
    }
    setErrors(errs);

    if (Object.keys(errs).length || !parsed.success) {
      // Auto-scroll to the first invalid input so mobile users are never left confused
      const firstKey = Object.keys(errs)[0];
      if (firstKey) {
        const el = document.getElementById(`field-${firstKey}`);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          el.focus();
        }
      }
      return;
    }

    setSubmitting(true);
    const { data, error } = await supabase.rpc("place_order", {
      p: {
        idempotency_key: idemKey.current,
        order_type: type,
        payment_method: method,
        customer: { ...parsed.data, area_id: null },
        items: cart.lines.map((l) =>
          l.kind === "deal"
            ? {
                deal_id: l.id,
                variant_name: l.variantName || null,
                deal_options: (l.optionNames || []).map((name) => ({ name, price: 0 })),
                quantity: l.quantity,
              }
            : {
                product_id: l.id,
                variant_id: l.variantId ?? null,
                modifier_option_ids: l.optionIds,
                quantity: l.quantity,
              },
        ),
      },
    });
    if (error) {
      setSubmitting(false);
      setServerError(error.message || "We couldn't place your order. Please try again.");
      return;
    }
    const res = data as { tracking_token: string };
    trackEvent("purchase", {
      transaction_id: res.tracking_token,
      value: cart.subtotal,
      order_type: type,
      payment_method: method,
      items_count: cart.count,
    });
    cart.clear();
    navigate({ to: "/order-confirmation", search: { t: res.tracking_token }, replace: true });
  };

  return (
    <SiteLayout>
      <form
        onSubmit={submit}
        noValidate
        className="mx-auto grid max-w-6xl gap-8 px-4 sm:px-6 lg:px-8 py-10 lg:grid-cols-[1fr_400px]"
      >
        <div className="space-y-6">
          {!openNow && (
            <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-200 flex items-start gap-3">
              <Clock className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" aria-hidden />
              <div>
                <p className="font-bold">We are closed right now</p>
                <p className="text-xs mt-0.5 leading-relaxed">
                  Orders placed now will be prepared when we open at 12:00 PM.
                </p>
              </div>
            </div>
          )}

          <h1 className="text-3xl sm:text-4xl font-extrabold uppercase tracking-[0.01em] text-foreground">
            Checkout
          </h1>

          <section className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
            <h2 className="mb-3 font-display text-base sm:text-lg font-bold normal-case tracking-normal text-foreground">
              Fulfillment Type
            </h2>
            <div role="radiogroup" aria-label="Fulfillment Type" className="grid grid-cols-2 gap-3">
              {(["delivery", "collection"] as const).map((t) => (
                <button
                  type="button"
                  key={t}
                  role="radio"
                  aria-checked={type === t}
                  onClick={() => handleTypeChange(t)}
                  className={cn(
                    "rounded-xl border p-4 text-left font-semibold capitalize transition-all focus-visible:ring-2 focus-visible:ring-primary",
                    type === t
                      ? "border-primary bg-primary/10 text-primary shadow-xs font-bold"
                      : "border-border bg-surface text-foreground hover:border-foreground/30",
                  )}
                >
                  <span className="flex items-center gap-2 text-base font-bold">
                    {t === "delivery" ? (
                      <>
                        <Bike className="h-4 w-4 shrink-0" aria-hidden /> Delivery
                      </>
                    ) : (
                      <>
                        <Store className="h-4 w-4 shrink-0" aria-hidden /> Pickup
                      </>
                    )}
                  </span>
                  <span className="block text-xs font-normal text-muted-foreground mt-0.5">
                    {t === "delivery" ? "Doorstep delivery" : "Store collection"}
                  </span>
                </button>
              ))}
            </div>
          </section>

          <section className="grid gap-4.5 sm:grid-cols-2 rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
            <h2 className="font-display text-base sm:text-lg font-bold normal-case tracking-normal text-foreground sm:col-span-2">
              Contact & Details
            </h2>

            {type === "collection" && (
              <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm sm:col-span-2">
                <div className="flex items-start gap-2.5">
                  <MapPin className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-foreground">Pickup Location</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{SHOP_ADDRESS}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Service: Takeaway / Store Pickup (Cash only)
                    </p>
                    <p className="text-xs text-primary font-semibold mt-1">
                      Open 12:00 PM – 4:00 AM Daily
                    </p>
                  </div>
                </div>
              </div>
            )}

            <Field id="field-full_name" label="Full Name *" error={errors["full_name"]}>
              <Input
                id="field-full_name"
                value={form.full_name}
                onChange={set("full_name")}
                autoComplete="name"
                placeholder="Muhammad Ali"
                aria-invalid={!!errors["full_name"]}
                aria-describedby={errors["full_name"] ? "err-full_name" : undefined}
              />
            </Field>

            <Field id="field-phone" label="Phone Number *" error={errors["phone"]}>
              <Input
                id="field-phone"
                value={form.phone}
                onChange={set("phone")}
                inputMode="tel"
                autoComplete="tel"
                placeholder="0321-2719719"
                aria-invalid={!!errors["phone"]}
                aria-describedby={errors["phone"] ? "err-phone" : undefined}
              />
            </Field>

            <Field
              id="field-email"
              label="Email Address (Optional)"
              error={errors["email"]}
              className="sm:col-span-2"
            >
              <Input
                id="field-email"
                type="email"
                value={form.email}
                onChange={set("email")}
                autoComplete="email"
                placeholder="name@example.com"
                aria-invalid={!!errors["email"]}
                aria-describedby={errors["email"] ? "err-email" : undefined}
              />
            </Field>

            {type === "delivery" && (
              <Field
                id="field-address"
                label="Delivery Address *"
                error={errors["address"]}
                className="sm:col-span-2"
              >
                <Input
                  id="field-address"
                  value={form.address}
                  onChange={set("address")}
                  autoComplete="street-address"
                  placeholder="House / Street #, Sector / Colony, Peshawar"
                  aria-invalid={!!errors["address"]}
                  aria-describedby={errors["address"] ? "err-address" : undefined}
                />
              </Field>
            )}

            <Field
              id="field-instructions"
              label="Order Instructions (Optional)"
              className="sm:col-span-2"
            >
              <Textarea
                id="field-instructions"
                value={form.instructions}
                onChange={set("instructions")}
                maxLength={500}
                rows={2}
                placeholder="Special instructions for cooking or delivery directions..."
              />
            </Field>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
            <h2 className="mb-1 font-display text-base sm:text-lg font-bold normal-case tracking-normal text-foreground">
              Payment Method
            </h2>
            <p className="mb-3.5 text-xs text-muted-foreground">
              {method === "cash"
                ? "Pay cash directly to the rider at your door or at the pickup counter."
                : method === "card"
                  ? "Pay with card upon rider arrival or at the store counter."
                  : "Pay digitally upon delivery via mobile wallet. No advance payment needed."}
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {methods.map((m) => (
                <button
                  type="button"
                  key={m.v}
                  onClick={() => setMethod(m.v)}
                  aria-pressed={method === m.v}
                  className={cn(
                    "rounded-xl border p-3 text-center transition-all cursor-pointer focus-visible:ring-2 focus-visible:ring-primary min-h-12",
                    method === m.v
                      ? "border-primary bg-primary/10 text-primary-text shadow-xs font-bold"
                      : "border-border bg-surface text-foreground hover:border-foreground/30",
                  )}
                >
                  <span className="block text-sm font-bold">{m.l}</span>
                  <span
                    dir="rtl"
                    className="block text-[11px] font-normal font-['Noto_Sans_Arabic'] text-muted-foreground mt-0.5"
                  >
                    ({m.urdu})
                  </span>
                </button>
              ))}
            </div>

            {(method === "jazzcash" || method === "easypaisa") && (
              <div className="mt-3.5 rounded-xl border border-primary/30 bg-primary/5 p-3.5 text-xs text-foreground leading-relaxed">
                <p className="font-semibold text-primary-text">
                  Pay on delivery via {method === "jazzcash" ? "JazzCash" : "EasyPaisa"}
                </p>
                <p className="mt-1 text-muted-foreground">
                  Pay on delivery via JazzCash/EasyPaisa. Our rider will share the Till ID / QR at
                  your door, or we will send the account number when we confirm your order by phone.
                  No advance payment needed.
                </p>
              </div>
            )}
          </section>
        </div>

        <aside className="h-fit rounded-2xl border border-border bg-card p-5 shadow-card lg:sticky lg:top-24">
          <h2 className="font-display text-base sm:text-lg font-bold normal-case tracking-normal text-foreground">
            Order Summary
          </h2>
          <ul className="divide-y divide-border">
            {cart.lines.map((l) => (
              <CartItem key={l.key} line={l} />
            ))}
          </ul>
          <dl className="space-y-2 border-t border-border pt-4 text-sm">
            <div className="flex justify-between text-subtle">
              <dt>Subtotal</dt>
              <dd className="font-price font-bold">{formatRs(cart.subtotal)}</dd>
            </div>
            {type === "delivery" && (
              <div className="flex justify-between text-subtle">
                <dt>Delivery</dt>
                <dd className="font-semibold text-foreground">From Rs. {DELIVERY_FEE_FROM}</dd>
              </div>
            )}
            <div className="flex justify-between text-lg pt-2 border-t border-border/60">
              <dt className="font-bold">Total</dt>
              <dd className="font-price font-bold text-primary-text">{formatRs(cart.subtotal)}</dd>
            </div>
          </dl>
          {type === "delivery" && (
            <p className="mt-3 rounded-xl bg-surface p-3 text-xs text-muted-foreground">
              Delivery charges (from Rs. {DELIVERY_FEE_FROM}) are confirmed by phone according to
              your exact location.
            </p>
          )}

          {isBelowMin && (
            <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
              <p className="font-semibold">Minimum delivery order is Rs. {MIN_ORDER_DELIVERY}.</p>
              <p className="mt-1">
                Add Rs. {diffMin} more to reach minimum order, or{" "}
                <button
                  type="button"
                  onClick={() => handleTypeChange("collection")}
                  className="font-bold text-primary-text underline hover:text-primary cursor-pointer"
                >
                  switch to store pickup (no minimum)
                </button>
                .
              </p>
            </div>
          )}

          {serverError && (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive"
            >
              {serverError}
            </p>
          )}
          <Button
            type="submit"
            variant="pill"
            size="lg"
            className="mt-5 w-full min-h-12 font-bold text-base shadow-card"
            disabled={submitting || isBelowMin}
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Placing Order…
              </>
            ) : isBelowMin ? (
              `Add Rs. ${diffMin} more for delivery (min Rs. ${MIN_ORDER_DELIVERY})`
            ) : !openNow ? (
              "Pre-order for 12:00 PM"
            ) : (
              "Place Order"
            )}
          </Button>
          <p className="mt-3 text-center text-xs text-muted-foreground">
            Fast preparation & hot doorstep delivery.
          </p>
        </aside>
      </form>
    </SiteLayout>
  );
}

function Field({
  id,
  label,
  error,
  className,
  children,
}: {
  id: string;
  label: string;
  error?: string | undefined;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-sm font-semibold text-foreground">
        {label}
      </label>
      {children}
      {error && (
        <p
          id={`err-${id.replace(/^field-/, "")}`}
          role="alert"
          className="text-xs font-semibold text-destructive"
        >
          {error}
        </p>
      )}
    </div>
  );
}
