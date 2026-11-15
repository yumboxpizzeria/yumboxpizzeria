import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { Loader2, MapPin, Bike, Store, Clock, ChevronDown, AlertCircle } from "lucide-react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { CartItem } from "@/components/site/CartSheet";
import { RadioChips } from "@/components/site/ChoiceChips";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useCart } from "@/lib/cart";
import { dealsQuery, formatRs, menuQuery } from "@/lib/menu";
import { dealLineFromChoices } from "@/lib/dealOrder";
import { DELIVERY_FEE_FROM, MIN_ORDER_DELIVERY } from "@/lib/config";
import { useFreeDelivery } from "@/lib/delivery";
import { useOpenNow, useShop } from "@/lib/shop";
import { normalizePkMobile } from "@/lib/phone";
import { friendlyOrderError } from "@/lib/errors";
import { trackEvent } from "@/lib/analytics";
import { pageHead } from "@/lib/seo";
import { publicDb } from "@/integrations/supabase/public";
import { cn } from "@/lib/utils";

const text = z
  .union([z.string(), z.number()])
  .transform((v) => String(v))
  .optional();

export const Route = createFileRoute("/checkout")({
  // Deal landing pages submit here as a plain form (works before JavaScript loads):
  // /checkout?add=<deal-slug>&o0=<choice>&o1=<choice>
  validateSearch: z.object({ add: text, o0: text, o1: text, o2: text }),
  loaderDeps: ({ search }) => ({ add: search.add }),
  loader: async ({ context, deps }) => {
    if (!deps.add) return;
    await Promise.all([
      context.queryClient.ensureQueryData(dealsQuery),
      context.queryClient.ensureQueryData(menuQuery),
    ]);
  },
  head: () =>
    pageHead({
      path: "/checkout",
      title: "Checkout — YUMBOX Peshawar",
      description: "Complete your YUMBOX order for delivery or pickup.",
      noindex: true,
    }),
  component: Checkout,
});

const schema = z.object({
  full_name: z.string().trim().min(2, "Please enter your full name").max(100),
  phone: z
    .string()
    .trim()
    .transform(normalizePkMobile)
    .pipe(z.string().regex(/^03\d{9}$/, "Enter a valid mobile number, e.g. 0321-2719719")),
  email: z.union([z.literal(""), z.string().trim().email("Enter a valid email").max(255)]),
  address: z.string().trim().max(300),
  area_id: z.string(),
  instructions: z.string().trim().max(500),
});

type Method = "cash" | "jazzcash" | "easypaisa" | "card";
const FIELD_ORDER = ["full_name", "phone", "email", "address"] as const;
const SAVED_DETAILS = "yumbox-customer-v1";

const emptyForm = {
  full_name: "",
  phone: "",
  email: "",
  address: "",
  area_id: "",
  instructions: "",
};

function Checkout() {
  const cart = useCart();
  const freeDelivery = useFreeDelivery();
  const shop = useShop();
  const openNow = useOpenNow();
  const navigate = useNavigate();
  const type = cart.orderType;
  const [method, setMethod] = useState<Method>("cash");
  const [form, setForm] = useState(emptyForm);
  const [remember, setRemember] = useState(false);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [idemKey] = useState(() => crypto.randomUUID());
  const errorRef = useRef<HTMLDivElement>(null);
  const search = Route.useSearch();
  const [pendingAdd, setPendingAdd] = useState(!!search.add);
  const deals = useQuery({ ...dealsQuery, enabled: !!search.add });
  const menu = useQuery({ ...menuQuery, enabled: !!search.add });

  // A deal landing form submitted before JavaScript was ready: add that deal now, with the
  // choices re-checked against the live menu, then clean the address bar.
  useEffect(() => {
    if (!pendingAdd || !cart.loaded || !deals.data || !menu.data) return;
    const deal = deals.data.find((d) => d.slug === search.add);
    const line =
      deal &&
      dealLineFromChoices(deal, menu.data.products, menu.data.categories, [
        search.o0,
        search.o1,
        search.o2,
      ]);
    setPendingAdd(false);
    if (deal && line) {
      cart.add(line);
      trackEvent("add_to_cart", {
        item_name: deal.name,
        id: deal.id,
        value: deal.price,
        source: "deal_landing",
      });
      navigate({ to: "/checkout", search: {}, replace: true });
    } else if (deal) {
      navigate({ to: "/deal/$slug", params: { slug: deal.slug }, replace: true });
    } else {
      navigate({ to: "/deals", replace: true });
    }
  }, [pendingAdd, cart, deals.data, menu.data, search, navigate]);

  // Opt-in "remember my details" lives only on this device.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(SAVED_DETAILS);
      if (!raw) return;
      const saved = JSON.parse(raw) as Partial<typeof emptyForm>;
      setForm((f) => ({
        ...f,
        full_name: saved.full_name ?? "",
        phone: saved.phone ?? "",
        email: saved.email ?? "",
        address: saved.address ?? "",
      }));
      setRemember(true);
    } catch {
      /* ignore */
    }
  }, []);

  const set =
    (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));

  if (!cart.loaded || pendingAdd) {
    return (
      <SiteLayout>
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8" aria-busy="true">
          <span className="sr-only">Loading your cart…</span>
          <div className="shimmer h-10 w-48 rounded-lg" />
          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
            <div className="shimmer h-96 rounded-2xl" />
            <div className="shimmer h-72 rounded-2xl" />
          </div>
        </div>
      </SiteLayout>
    );
  }

  if (cart.lines.length === 0) {
    return (
      <SiteLayout>
        <div className="mx-auto max-w-md px-4 py-24 text-center">
          <h1 className="text-3xl">Your cart is empty</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Add items from the menu before checking out.
          </p>
          <Button asChild size="lg" variant="pill" className="mt-6 min-h-12 px-7 font-bold">
            <Link to="/menu">Browse Menu</Link>
          </Button>
        </div>
      </SiteLayout>
    );
  }

  const isDelivery = type === "delivery";
  const isBelowMin = isDelivery && cart.subtotal < MIN_ORDER_DELIVERY;
  const diffMin = MIN_ORDER_DELIVERY - cart.subtotal;
  const feePending = isDelivery && !freeDelivery;
  const totalLabel = feePending ? "Total (excl. delivery)" : "Total";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (isBelowMin) {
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
    if (isDelivery && form.address.trim().length < 5)
      errs["address"] = "Please enter your delivery address";
    setErrors(errs);

    if (Object.keys(errs).length || !parsed.success) {
      const firstKey = FIELD_ORDER.find((k) => errs[k]);
      const el = firstKey && document.getElementById(`field-${firstKey}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.focus({ preventScroll: true });
      }
      return;
    }

    try {
      if (remember) {
        const { full_name, phone, email, address } = parsed.data;
        localStorage.setItem(SAVED_DETAILS, JSON.stringify({ full_name, phone, email, address }));
      } else {
        localStorage.removeItem(SAVED_DETAILS);
      }
    } catch {
      /* storage unavailable */
    }

    setSubmitting(true);
    const { data, error } = await publicDb().rpc("place_order", {
      p: {
        idempotency_key: idemKey,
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
      setServerError(friendlyOrderError(error));
      requestAnimationFrame(() => errorRef.current?.focus());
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

  const fieldErrorCount = Object.values(errors).filter(Boolean).length;
  const submitLabel = submitting ? (
    <>
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Placing order…
    </>
  ) : isBelowMin ? (
    `Add Rs. ${diffMin} more for delivery`
  ) : (
    `Place Order · ${formatRs(cart.subtotal)}`
  );

  return (
    <SiteLayout hideCartBar>
      <form
        onSubmit={submit}
        noValidate
        className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-4 pb-32 pt-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-8 lg:px-8 lg:py-10"
      >
        <div className="min-w-0 space-y-5">
          <h1 className="text-3xl text-foreground sm:text-4xl">Checkout</h1>

          {openNow === false && (
            <Notice icon={<Clock className="h-5 w-5" aria-hidden />} title="We're closed right now">
              You can still place your order. We'll confirm it when we open at {shop.opensLabel}.
            </Notice>
          )}
          {!shop.acceptingOrders && (
            <Notice
              icon={<AlertCircle className="h-5 w-5" aria-hidden />}
              title="Online orders are paused"
            >
              The restaurant has paused online orders for now. Please call {shop.phone} to order.
            </Notice>
          )}

          {fieldErrorCount > 0 && (
            <p
              role="alert"
              className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm font-semibold text-destructive"
            >
              {fieldErrorCount === 1
                ? "1 field needs attention."
                : `${fieldErrorCount} fields need attention.`}
            </p>
          )}

          <Section title="Delivery or pickup">
            <RadioChips
              label="Delivery or pickup"
              value={type}
              onValueChange={(v) => cart.setOrderType(v)}
              className="grid-cols-2"
              options={[
                {
                  value: "delivery",
                  label: "Delivery",
                  sub: "Doorstep delivery",
                  icon: <Bike className="h-5 w-5 shrink-0" aria-hidden />,
                },
                {
                  value: "collection",
                  label: "Pickup",
                  sub: "Store collection",
                  icon: <Store className="h-5 w-5 shrink-0" aria-hidden />,
                },
              ]}
            />
            {type === "collection" && (
              <div className="mt-3 flex items-start gap-2.5 rounded-xl bg-surface p-3.5 text-sm">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary-text" aria-hidden />
                <div>
                  <p className="font-semibold text-foreground">Pickup from YUMBOX</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{shop.address}</p>
                  {/* Payment wording kept as configured; see owner decision on payment policy. */}
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Service: Takeaway / Store Pickup (Cash only)
                  </p>
                  <p className="mt-1 text-xs font-semibold text-foreground">Open {shop.hours}</p>
                </div>
              </div>
            )}
          </Section>

          <Section title="Your details">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="field-full_name" label="Full name" required error={errors["full_name"]}>
                <Input
                  id="field-full_name"
                  value={form.full_name}
                  onChange={set("full_name")}
                  autoComplete="name"
                  placeholder="Muhammad Ali"
                  aria-required="true"
                  aria-invalid={!!errors["full_name"]}
                  aria-describedby={errors["full_name"] ? "err-full_name" : undefined}
                />
              </Field>
              <Field
                id="field-phone"
                label="Mobile number"
                required
                error={errors["phone"]}
                hint="We'll call this number to confirm."
              >
                <Input
                  id="field-phone"
                  type="tel"
                  value={form.phone}
                  onChange={set("phone")}
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="0321-2719719"
                  aria-required="true"
                  aria-invalid={!!errors["phone"]}
                  aria-describedby={errors["phone"] ? "err-phone" : "hint-phone"}
                />
              </Field>
              {isDelivery && (
                <Field
                  id="field-address"
                  label="Delivery address"
                  required
                  error={errors["address"]}
                  className="sm:col-span-2"
                >
                  <Input
                    id="field-address"
                    value={form.address}
                    onChange={set("address")}
                    autoComplete="street-address"
                    placeholder="House / Street #, Sector / Colony, Peshawar"
                    aria-required="true"
                    aria-invalid={!!errors["address"]}
                    aria-describedby={errors["address"] ? "err-address" : undefined}
                  />
                </Field>
              )}
              <Field
                id="field-email"
                label="Email (optional)"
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
              <Field
                id="field-instructions"
                label="Instructions (optional)"
                className="sm:col-span-2"
              >
                <Textarea
                  id="field-instructions"
                  value={form.instructions}
                  onChange={set("instructions")}
                  maxLength={500}
                  rows={2}
                  placeholder="Cooking requests or directions for the rider"
                />
              </Field>
              <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-foreground sm:col-span-2">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="h-5 w-5 cursor-pointer accent-[var(--primary-cta)]"
                />
                Remember my details on this device
              </label>
            </div>
          </Section>

          <Section
            title="Payment"
            hint="You pay when your order arrives or at pickup. No advance payment."
          >
            <RadioChips
              label="Payment method"
              value={method}
              onValueChange={setMethod}
              className="grid-cols-2 sm:grid-cols-4"
              itemClassName="justify-center text-center"
              showTick={false}
              options={[
                { value: "cash", label: "Cash" },
                { value: "jazzcash", label: "JazzCash" },
                { value: "easypaisa", label: "EasyPaisa" },
                { value: "card", label: "Card" },
              ]}
            />
            <p className="mt-3 text-xs text-muted-foreground">
              {method === "cash"
                ? isDelivery
                  ? "Pay cash to the rider at your door."
                  : "Pay cash at the pickup counter."
                : method === "card"
                  ? "Pay by card when the rider arrives or at the counter."
                  : `Pay via ${method === "jazzcash" ? "JazzCash" : "EasyPaisa"} on delivery or pickup. We share the account or QR when we confirm your order.`}
            </p>
          </Section>
        </div>

        <aside className="h-fit min-w-0 rounded-2xl border border-border bg-card shadow-card lg:sticky lg:top-24">
          <button
            type="button"
            className="flex w-full items-center justify-between gap-3 p-5 text-left lg:pointer-events-none"
            aria-expanded={summaryOpen}
            aria-controls="order-summary-list"
            onClick={() => setSummaryOpen((v) => !v)}
          >
            <span>
              <span className="block font-display text-lg text-foreground">Order summary</span>
              <span className="text-xs text-muted-foreground">
                {cart.count} {cart.count === 1 ? "item" : "items"} · {formatRs(cart.subtotal)}
              </span>
            </span>
            <ChevronDown
              className={cn(
                "h-5 w-5 text-muted-foreground transition-transform lg:hidden",
                summaryOpen && "rotate-180",
              )}
              aria-hidden
            />
          </button>
          <div id="order-summary-list" className={cn("px-5", !summaryOpen && "hidden lg:block")}>
            <ul className="divide-y divide-border border-t border-border">
              {cart.lines.map((l) => (
                <CartItem key={l.key} line={l} />
              ))}
            </ul>
          </div>

          <div className="space-y-3 border-t border-border p-5">
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between text-subtle">
                <dt>Subtotal</dt>
                <dd className="font-price">{formatRs(cart.subtotal)}</dd>
              </div>
              {isDelivery && (
                <div className="flex justify-between gap-3 text-subtle">
                  <dt>Delivery</dt>
                  <dd className="text-right font-semibold text-foreground">
                    {freeDelivery ? "Free" : `From Rs. ${DELIVERY_FEE_FROM}, confirmed by phone`}
                  </dd>
                </div>
              )}
              <div className="flex justify-between border-t border-border/60 pt-2 text-lg">
                <dt className="font-bold">{totalLabel}</dt>
                <dd className="font-price text-foreground">{formatRs(cart.subtotal)}</dd>
              </div>
            </dl>
            {feePending && (
              <p className="rounded-xl bg-surface p-3 text-xs text-muted-foreground">
                The delivery charge depends on your location. We'll tell you the exact amount when
                we call to confirm, before anything is prepared.
              </p>
            )}

            {isBelowMin && (
              <div className="rounded-xl border border-warning/40 bg-warning/10 p-3 text-xs text-foreground">
                <p className="font-semibold">Minimum delivery order is Rs. {MIN_ORDER_DELIVERY}.</p>
                <p className="mt-1">
                  Add Rs. {diffMin} more, or{" "}
                  <button
                    type="button"
                    onClick={() => cart.setOrderType("collection")}
                    className="inline-flex min-h-6 cursor-pointer items-center font-bold text-primary-link underline"
                  >
                    switch to pickup (no minimum)
                  </button>
                  .
                </p>
              </div>
            )}

            {serverError && (
              <div
                ref={errorRef}
                tabIndex={-1}
                role="alert"
                className="rounded-xl border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive focus:outline-none"
              >
                {serverError}
              </div>
            )}

            <Button
              type="submit"
              variant="pill"
              size="lg"
              className="hidden min-h-12 w-full text-base font-bold lg:inline-flex"
              disabled={submitting || isBelowMin}
            >
              {submitLabel}
            </Button>
          </div>
        </aside>

        {/* Phones and tablets: the order button is always in reach */}
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-lift backdrop-blur lg:hidden">
          <div className="mx-auto flex max-w-2xl items-center gap-3">
            <div className="min-w-0 shrink-0">
              <p className="text-[11px] font-semibold text-muted-foreground">{totalLabel}</p>
              <p className="font-price text-lg text-foreground">{formatRs(cart.subtotal)}</p>
            </div>
            <Button
              type="submit"
              variant="pill"
              size="lg"
              className="min-h-12 flex-1 whitespace-normal text-sm font-bold"
              disabled={submitting || isBelowMin}
            >
              {submitting
                ? submitLabel
                : isBelowMin
                  ? `Add Rs. ${diffMin} more for delivery`
                  : "Place Order"}
            </Button>
          </div>
        </div>
      </form>
    </SiteLayout>
  );
}

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
      <h2 className="font-display text-lg normal-case tracking-normal text-foreground">{title}</h2>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Notice({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-warning/40 bg-warning/10 p-4 text-sm text-foreground">
      <span className="mt-0.5 shrink-0 text-warning-foreground">{icon}</span>
      <div>
        <p className="font-bold">{title}</p>
        <p className="mt-0.5 text-xs leading-relaxed">{children}</p>
      </div>
    </div>
  );
}

function Field({
  id,
  label,
  required = false,
  hint,
  error,
  className,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  hint?: string;
  error?: string | undefined;
  className?: string;
  children: React.ReactNode;
}) {
  const key = id.replace(/^field-/, "");
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-sm font-semibold text-foreground">
        {label}
        {required && (
          <span className="text-destructive" aria-hidden>
            {" "}
            *
          </span>
        )}
      </label>
      {children}
      {error ? (
        <p id={`err-${key}`} className="text-xs font-semibold text-destructive">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`hint-${key}`} className="text-xs text-muted-foreground">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
