import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { CartItem } from "@/components/site/CartSheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useCart } from "@/lib/cart";
import { formatRs } from "@/lib/menu";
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
  phone: z.string().trim().transform((v) => v.replace(/[\s-]/g, "").replace(/^\+92/, "0")).pipe(z.string().regex(/^03\d{9}$/, "Enter a valid mobile number, e.g. 0321-2719719")),
  email: z.union([z.literal(""), z.string().trim().email("Enter a valid email").max(255)]),
  address: z.string().trim().max(300),
  area_id: z.string(),
  instructions: z.string().trim().max(500),
});

const methods = [
  { v: "cash", l: "Cash" }, { v: "jazzcash", l: "JazzCash" }, { v: "easypaisa", l: "EasyPaisa" }, { v: "card", l: "Card" },
] as const;

function Checkout() {
  const cart = useCart();
  const navigate = useNavigate();
  const [type, setType] = useState<"delivery" | "collection">("delivery");
  const [method, setMethod] = useState<(typeof methods)[number]["v"]>("cash");
  const [form, setForm] = useState({ full_name: "", phone: "", email: "", address: "", area_id: "", instructions: "" });
  const [errors, setErrors] = useState<{ [k: string]: string | undefined }>({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const idemKey = useRef<string>(crypto.randomUUID());

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  if (cart.lines.length === 0) {
    return (
      <SiteLayout>
        <div className="mx-auto max-w-md px-4 py-24 text-center">
          <h1 className="text-3xl font-bold">Your cart is empty.</h1>
          <Button asChild size="lg" className="mt-6"><Link to="/menu">Browse Menu</Link></Button>
        </div>
      </SiteLayout>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setServerError(null);
    const parsed = schema.safeParse(form);
    const errs: Record<string, string> = {};
    if (!parsed.success) parsed.error.issues.forEach((i) => { errs[String(i.path[0])] ??= i.message; });
    if (type === "delivery") {
      if (form.address.trim().length < 5) errs["address"] = "Please enter your delivery address";
    }
    setErrors(errs);
    if (Object.keys(errs).length || !parsed.success) return;

    setSubmitting(true);
    const { data, error } = await supabase.rpc("place_order", {
      p: {
        idempotency_key: idemKey.current,
        order_type: type,
        payment_method: method,
        customer: { ...parsed.data, area_id: null },
        items: cart.lines.map((l) => l.kind === "deal"
          ? { deal_id: l.id, quantity: l.quantity }
          : { product_id: l.id, variant_id: l.variantId ?? null, modifier_option_ids: l.optionIds, quantity: l.quantity }),
      },
    });
    if (error) {
      setSubmitting(false);
      setServerError(error.message || "We couldn't place your order. Please try again.");
      return;
    }
    const res = data as { tracking_token: string };
    cart.clear();
    navigate({ to: "/order-confirmation", search: { t: res.tracking_token }, replace: true });
  };

  return (
    <SiteLayout>
      <form onSubmit={submit} noValidate className="mx-auto grid max-w-6xl gap-8 px-4 py-10 lg:grid-cols-[1fr_400px]">
        <div className="space-y-5">
          <h1 className="text-4xl font-extrabold">Checkout</h1>

          <section className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
            <h2 className="mb-3 text-lg font-semibold">Order type</h2>
            <div className="grid grid-cols-2 gap-3">
              {(["delivery", "collection"] as const).map((t) => (
                <button type="button" key={t} onClick={() => setType(t)} aria-pressed={type === t}
                  className={cn("rounded-xl border p-4 text-left font-semibold capitalize transition-colors", type === t ? "border-primary bg-primary/10 text-primary" : "border-border bg-surface hover:border-foreground/30")}>
                  {t}
                </button>
              ))}
            </div>
          </section>

          <section className="grid gap-4 sm:grid-cols-2 rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
            <h2 className="text-lg font-semibold sm:col-span-2">Your details</h2>
            <Field label="Full name *" error={errors["full_name"]}><Input value={form.full_name} onChange={set("full_name")} autoComplete="name" /></Field>
            <Field label="Phone *" error={errors["phone"]}><Input value={form.phone} onChange={set("phone")} inputMode="tel" autoComplete="tel" placeholder="03XX-XXXXXXX" /></Field>
            <Field label="Email (optional)" error={errors["email"]} className="sm:col-span-2"><Input type="email" value={form.email} onChange={set("email")} autoComplete="email" /></Field>
            {type === "delivery" && (
              <>
                <Field label="Address *" error={errors["address"]} className="sm:col-span-2"><Input value={form.address} onChange={set("address")} autoComplete="street-address" /></Field>
              </>
            )}
            <Field label="Instructions (optional)" className="sm:col-span-2"><Textarea value={form.instructions} onChange={set("instructions")} maxLength={500} rows={3} /></Field>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
            <h2 className="mb-1 text-lg font-semibold">Payment method</h2>
            <p className="mb-3 text-sm text-muted-foreground">You pay when you receive your order. No online payment is taken.</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {methods.map((m) => (
                <button type="button" key={m.v} onClick={() => setMethod(m.v)} aria-pressed={method === m.v}
                  className={cn("rounded-xl border p-3 text-sm font-semibold transition-colors", method === m.v ? "border-primary bg-primary/10 text-primary" : "border-border bg-surface hover:border-foreground/30")}>
                  {m.l}
                </button>
              ))}
            </div>
          </section>
        </div>

        <aside className="h-fit rounded-2xl border border-border bg-card p-5 shadow-card lg:sticky lg:top-24">
          <h2 className="text-lg font-semibold">Order summary</h2>
          <ul className="divide-y divide-border">{cart.lines.map((l) => <CartItem key={l.key} line={l} />)}</ul>
          <dl className="space-y-2 border-t border-border pt-4 text-sm">
            <div className="flex justify-between text-subtle"><dt>Subtotal</dt><dd className="font-price">{formatRs(cart.subtotal)}</dd></div>
            {type === "delivery" && <div className="flex justify-between text-subtle"><dt>Delivery</dt><dd>Confirmed by phone</dd></div>}
            <div className="flex justify-between text-lg"><dt className="font-semibold">Total</dt><dd className="font-price text-primary">{formatRs(cart.subtotal)}</dd></div>
          </dl>
          {type === "delivery" && <p className="mt-3 rounded-lg bg-surface p-3 text-xs text-muted-foreground">We'll call to confirm your delivery charges before sending your order.</p>}
          {serverError && <p role="alert" className="mt-4 rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">{serverError}</p>}
          <Button type="submit" variant="pill" size="lg" className="mt-5 w-full" disabled={submitting}>
            {submitting ? <><Loader2 className="animate-spin" /> Placing order…</> : "Place order"}
          </Button>
          <p className="mt-3 text-center text-xs text-muted-foreground">Final prices are confirmed when your order is placed.</p>
        </aside>
      </form>
    </SiteLayout>
  );
}

function Field({ label, error, className, children }: { label: string; error?: string | undefined; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label className="block space-y-1.5"><span className="text-sm font-medium">{label}</span>{children}</label>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
