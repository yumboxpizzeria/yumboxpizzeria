import { useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Loader2,
  Minus,
  Plus,
  Search,
  Trash2,
  X,
  Phone,
  User,
  MapPin,
  Truck,
  ShoppingBag,
  Sparkles,
  CreditCard,
  Banknote,
  Receipt,
  RotateCcw,
} from "lucide-react";
import { toast } from "sonner";
import { fetchOrderByNumber, printOrder } from "@/lib/print";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { dealsQuery, formatRs, menuQuery, type Deal, type Product } from "@/lib/menu";
import { imageFor, dealImage } from "@/lib/images";
import type { PosLine } from "@/lib/pos";
import { cn } from "@/lib/utils";
import { OptionsDialog } from "./OptionsDialog";

const methods = [
  { v: "cash", l: "Cash", icon: Banknote },
  { v: "jazzcash", l: "JazzCash", icon: CreditCard },
  { v: "easypaisa", l: "EasyPaisa", icon: CreditCard },
  { v: "card", l: "Card", icon: CreditCard },
] as const;
type Method = (typeof methods)[number]["v"];

export function NewOrder() {
  const qc = useQueryClient();
  const { data: menu } = useQuery(menuQuery);
  const { data: deals = [] } = useQuery(dealsQuery);
  const [cat, setCat] = useState<string>("deals");
  const [search, setSearch] = useState("");
  const [picking, setPicking] = useState<Product | null>(null);
  const [lines, setLines] = useState<PosLine[]>([]);
  const [source, setSource] = useState<"walk_in" | "phone">("walk_in");
  const [type, setType] = useState<"delivery" | "collection">("collection");
  const [cust, setCust] = useState({ full_name: "", phone: "", address: "", instructions: "" });
  const [method, setMethod] = useState<Method>("cash");
  const [paidNow, setPaidNow] = useState(true);
  const [tendered, setTendered] = useState("");
  const [feeInput, setFeeInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [lookup, setLookup] = useState<string | null>(null);
  const idem = useRef(crypto.randomUUID());

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    const prods = (menu?.products ?? []).filter((p) =>
      q ? p.name.toLowerCase().includes(q) : p.category_id === cat,
    );
    return prods;
  }, [menu, cat, search]);

  const subtotal = lines.reduce((s, l) => s + l.unit * l.qty, 0);
  const fee =
    source === "phone" && type === "delivery" ? Math.min(Number(feeInput || 0), 10000) : 0;
  const total = subtotal + fee;
  const change = tendered ? Number(tendered) - total : null;
  const totalItemsCount = lines.reduce((s, l) => s + l.qty, 0);

  const addLine = (l: Omit<PosLine, "key" | "qty">) => {
    const key = [l.kind, l.id, l.variantId ?? "", [...l.optionIds].sort().join(",")].join("|");
    setLines((ls) =>
      ls.some((x) => x.key === key)
        ? ls.map((x) => (x.key === key ? { ...x, qty: x.qty + 1 } : x))
        : [...ls, { ...l, key, qty: 1 }],
    );
  };

  const tapProduct = (p: Product) => {
    if (p.variants.length || p.modifiers.length) return setPicking(p);
    if (p.base_price != null) {
      addLine({
        kind: "product",
        id: p.id,
        optionIds: [],
        name: p.name,
        detail: "",
        unit: p.base_price,
      });
    }
  };

  const onPicked = (p: Product, variantId: string | undefined, optionIds: string[]) => {
    const v = p.variants.find((x) => x.id === variantId);
    const os = p.modifiers.flatMap((m) => m.options).filter((o) => optionIds.includes(o.id));
    addLine({
      kind: "product",
      id: p.id,
      variantId,
      optionIds,
      name: p.name,
      detail: [v?.name, ...os.map((o) => o.name)].filter(Boolean).join(" · "),
      unit: (v?.price ?? p.base_price ?? 0) + os.reduce((s, o) => s + o.price, 0),
    });
    setPicking(null);
  };

  const findCustomer = async () => {
    const phone = cust.phone.replace(/[\s-]/g, "").replace(/^\+92/, "0");
    if (!/^03\d{9}$/.test(phone)) {
      setLookup("Enter a valid 11-digit mobile number");
      return;
    }
    const { data } = await supabase
      .from("customers")
      .select("full_name,address,area_id")
      .eq("phone", phone)
      .maybeSingle();

    if (!data) {
      setLookup("New customer (not found in database)");
      return;
    }
    setCust((c) => ({
      ...c,
      phone,
      full_name: data.full_name,
      address: data.address ?? c.address,
    }));
    setLookup(`Returning customer: ${data.full_name}`);
  };

  const reset = () => {
    setLines([]);
    setCust({ full_name: "", phone: "", address: "", instructions: "" });
    setTendered("");
    setFeeInput("");
    setLookup(null);
    setPaidNow(source === "walk_in");
    idem.current = crypto.randomUUID();
  };

  const submit = async () => {
    if (!lines.length || busy) return;
    setBusy(true);
    const { data, error } = await supabase.rpc("pos_place_order", {
      p: {
        idempotency_key: idem.current,
        source,
        order_type: source === "walk_in" ? "walk_in" : type,
        payment_method: method,
        delivery_fee: fee,
        customer: { ...cust, area_id: null },
        items: lines.map((l) =>
          l.kind === "deal"
            ? { deal_id: l.id, quantity: l.qty }
            : {
                product_id: l.id,
                variant_id: l.variantId ?? null,
                modifier_option_ids: l.optionIds,
                quantity: l.qty,
              },
        ),
        payment: {
          paid: paidNow,
          amount_tendered: paidNow && method === "cash" && tendered ? Number(tendered) : null,
        },
      },
    });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    const r = data as { order_number: string; total: number };
    toast.success(`Order ${r.order_number} saved — ${formatRs(r.total)}`);
    qc.invalidateQueries({ queryKey: ["pos-queue"] });
    reset();

    // Automatically trigger print job (KOT + Receipt) for the saved order
    fetchOrderByNumber(r.order_number)
      .then((o) => printOrder(o, "both"))
      .catch((e: Error) => {
        console.error("Auto-print failed:", e);
        toast.warning(
          `Order ${r.order_number} saved, but printing failed. You can print it from the Order Queue.`,
          { duration: 8000 },
        );
      });
  };

  const cats = [{ id: "deals", name: "🔥 Deals" }, ...(menu?.categories ?? [])];

  return (
    <div className="grid h-full gap-5 lg:grid-cols-[1fr_420px] xl:grid-cols-[1fr_450px] items-start">
      {/* Left Column: Catalog, Categories & Search */}
      <section className="flex min-h-0 flex-col gap-4">
        {/* Search Bar & Fast Filter */}
        <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search food by name (e.g. tikka, burger, wings, loaded)..."
              className="h-11 pl-10 pr-9 text-sm rounded-xl bg-card border-border/80 shadow-2xs"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Categories Horizontal Navigation Bar */}
        {!search && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1.5 no-scrollbar">
            {cats.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCat(c.id)}
                className={cn(
                  "whitespace-nowrap rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold transition-all cursor-pointer border",
                  cat === c.id
                    ? "border-primary bg-primary text-white shadow-xs font-bold"
                    : "border-border/80 bg-card text-muted-foreground hover:text-foreground hover:bg-surface",
                )}
              >
                {c.name}
              </button>
            ))}
          </div>
        )}

        {/* Search Result Banner */}
        {search && (
          <div className="flex items-center justify-between rounded-xl bg-primary/10 border border-primary/20 px-3.5 py-2">
            <span className="text-xs font-semibold text-primary">
              Search results for <strong>&ldquo;{search}&rdquo;</strong> ({shown.length}{" "}
              {shown.length === 1 ? "item" : "items"})
            </span>
            <button
              type="button"
              onClick={() => setSearch("")}
              className="text-xs font-bold text-primary hover:underline cursor-pointer"
            >
              Clear Search
            </button>
          </div>
        )}

        {/* Product and Deal Cards Grid */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 overflow-y-auto max-h-[calc(100vh-210px)] pr-1 pb-10">
          {!search && cat === "deals" ? (
            deals.length === 0 ? (
              <div className="col-span-full py-12 text-center text-sm text-muted-foreground">
                No deals currently available.
              </div>
            ) : (
              deals.map((d) => (
                <PosDealCard
                  key={d.id}
                  deal={d}
                  onClick={() =>
                    addLine({
                      kind: "deal",
                      id: d.id,
                      optionIds: [],
                      name: d.name,
                      detail: "Special Deal",
                      unit: d.price,
                    })
                  }
                />
              ))
            )
          ) : shown.length === 0 ? (
            <div className="col-span-full py-12 text-center text-sm text-muted-foreground">
              No products found. Try a different search term.
            </div>
          ) : (
            shown.map((p) => {
              const catSlug = menu?.categories.find((c) => c.id === p.category_id)?.slug;
              return (
                <PosProductCard
                  key={p.id}
                  product={p}
                  categorySlug={catSlug}
                  onClick={() => tapProduct(p)}
                />
              );
            })
          )}
        </div>
      </section>

      {/* Right Column: Active Order Summary & Checkout Panel */}
      <aside className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-card p-4 sm:p-5 shadow-xs sticky top-3 max-h-[calc(100vh-100px)] overflow-y-auto">
        {/* Source Segmented Switch: Walk-in vs Phone/WhatsApp */}
        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-surface p-1 border border-border/80">
          <button
            type="button"
            onClick={() => {
              setSource("walk_in");
              setPaidNow(true);
            }}
            className={cn(
              "rounded-lg py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer",
              source === "walk_in"
                ? "bg-card text-foreground shadow-2xs font-bold"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            Walk-in Customer
          </button>
          <button
            type="button"
            onClick={() => {
              setSource("phone");
              setPaidNow(false);
            }}
            className={cn(
              "rounded-lg py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer",
              source === "phone"
                ? "bg-card text-foreground shadow-2xs font-bold"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            Phone / WhatsApp
          </button>
        </div>

        {/* Customer Information Section */}
        {source === "phone" ? (
          <div className="space-y-2 rounded-xl bg-surface/40 p-3 border border-border/70">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Phone className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  value={cust.phone}
                  onChange={(e) => setCust({ ...cust, phone: e.target.value })}
                  placeholder="03XX-XXXXXXX"
                  inputMode="tel"
                  className="pl-8 text-xs h-9 bg-card"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={findCustomer}
                className="h-9 px-3 text-xs font-semibold"
              >
                Find
              </Button>
            </div>

            {lookup && (
              <p
                className={cn(
                  "text-[11px] font-semibold px-2 py-0.5 rounded",
                  lookup.includes("Returning")
                    ? "text-emerald-700 bg-emerald-50 border border-emerald-200"
                    : "text-muted-foreground bg-surface",
                )}
              >
                {lookup}
              </p>
            )}

            <div className="relative">
              <User className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={cust.full_name}
                onChange={(e) => setCust({ ...cust, full_name: e.target.value })}
                placeholder="Customer full name"
                className="pl-8 text-xs h-9 bg-card"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              {(["collection", "delivery"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setType(t)}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-lg border py-1.5 text-xs font-bold capitalize transition-colors cursor-pointer",
                    type === t
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-card text-muted-foreground",
                  )}
                >
                  {t === "delivery" ? (
                    <Truck className="h-3.5 w-3.5" />
                  ) : (
                    <ShoppingBag className="h-3.5 w-3.5" />
                  )}
                  {t}
                </button>
              ))}
            </div>

            {type === "delivery" && (
              <div className="space-y-2 pt-1 border-t border-border/60">
                <div className="relative">
                  <MapPin className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                  <Textarea
                    value={cust.address}
                    onChange={(e) => setCust({ ...cust, address: e.target.value })}
                    placeholder="Full street delivery address & landmark"
                    rows={2}
                    className="pl-8 text-xs bg-card"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-foreground whitespace-nowrap">
                    Delivery fee:
                  </span>
                  <div className="relative w-32">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground">
                      Rs.
                    </span>
                    <Input
                      value={feeInput}
                      onChange={(e) => setFeeInput(e.target.value.replace(/\D/g, "").slice(0, 5))}
                      placeholder="0"
                      inputMode="numeric"
                      className="pl-8 text-xs font-price font-bold h-8.5 bg-card"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="relative">
            <User className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={cust.full_name}
              onChange={(e) => setCust({ ...cust, full_name: e.target.value })}
              placeholder="Customer name (optional)"
              className="pl-8 text-xs h-9 bg-surface/40"
            />
          </div>
        )}

        {/* Selected Items Header */}
        <div className="flex items-center justify-between border-b border-border/70 pb-1.5 pt-1">
          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Current Order ({totalItemsCount})
          </span>
          {lines.length > 0 && (
            <button
              type="button"
              onClick={reset}
              className="text-[11px] font-semibold text-destructive hover:underline cursor-pointer flex items-center gap-1"
            >
              <RotateCcw className="h-3 w-3" /> Clear
            </button>
          )}
        </div>

        {/* Selected Items List */}
        <ul className="min-h-24 max-h-56 divide-y divide-border/60 overflow-y-auto pr-1">
          {lines.length === 0 ? (
            <li className="py-8 text-center text-xs text-muted-foreground">
              <ShoppingBag className="mx-auto h-8 w-8 text-muted-foreground/40 mb-1.5" />
              Tap items on the left to add them to this order
            </li>
          ) : (
            lines.map((l) => (
              <li key={l.key} className="flex items-center gap-2 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs sm:text-sm font-bold text-foreground">{l.name}</p>
                  {l.detail && (
                    <p className="truncate text-[11px] text-muted-foreground">{l.detail}</p>
                  )}
                  <span className="text-[11px] font-price font-semibold text-primary">
                    {formatRs(l.unit)} each
                  </span>
                </div>

                {/* Stepper */}
                <div className="flex items-center rounded-lg border border-border bg-surface shrink-0">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() =>
                      setLines((ls) =>
                        ls.map((x) =>
                          x.key === l.key ? { ...x, qty: Math.max(1, x.qty - 1) } : x,
                        ),
                      )
                    }
                    className="p-1 hover:text-primary active:scale-95 cursor-pointer"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="w-5 text-center text-xs font-bold">{l.qty}</span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() =>
                      setLines((ls) =>
                        ls.map((x) => (x.key === l.key ? { ...x, qty: x.qty + 1 } : x)),
                      )
                    }
                    className="p-1 hover:text-primary active:scale-95 cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>

                <span className="w-18 text-right font-price text-xs sm:text-sm font-bold text-foreground shrink-0">
                  {formatRs(l.unit * l.qty)}
                </span>

                <button
                  type="button"
                  aria-label="Remove item"
                  onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}
                  className="text-muted-foreground hover:text-destructive p-1 cursor-pointer shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))
          )}
        </ul>

        {/* Kitchen Instructions */}
        <Textarea
          value={cust.instructions}
          onChange={(e) => setCust({ ...cust, instructions: e.target.value })}
          placeholder="Notes for kitchen (e.g. extra spicy, no onions, pack separately)..."
          rows={2}
          maxLength={500}
          className="text-xs bg-surface/30"
        />

        {/* Payment Method Selector */}
        <div className="space-y-1.5 pt-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Payment Method
          </span>
          <div className="grid grid-cols-4 gap-1.5">
            {methods.map((m) => (
              <button
                key={m.v}
                type="button"
                onClick={() => setMethod(m.v)}
                className={cn(
                  "rounded-lg border py-2 text-center text-xs font-bold transition-all cursor-pointer flex flex-col items-center gap-1",
                  method === m.v
                    ? "border-primary bg-primary/10 text-primary shadow-2xs font-bold"
                    : "border-border bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                <m.icon className="h-3.5 w-3.5" />
                <span>{m.l}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Paid Now & Tendered Controls */}
        <div className="rounded-xl border border-border/80 bg-surface/30 p-2.5 space-y-2">
          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={paidNow}
              onChange={(e) => setPaidNow(e.target.checked)}
              className="h-4 w-4 accent-primary rounded cursor-pointer"
            />
            <span>Payment received now</span>
          </label>

          {paidNow && method === "cash" && (
            <div className="flex items-center gap-2 pt-1 border-t border-border/50">
              <div className="relative flex-1">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground">
                  Rs.
                </span>
                <Input
                  value={tendered}
                  onChange={(e) => setTendered(e.target.value.replace(/\D/g, ""))}
                  placeholder="Cash received"
                  inputMode="numeric"
                  className="pl-8 text-xs font-price font-bold h-8.5 bg-card"
                />
              </div>
              <span
                className={cn(
                  "whitespace-nowrap text-xs font-bold font-price px-2 py-1 rounded",
                  change !== null && change < 0
                    ? "bg-destructive/10 text-destructive border border-destructive/20"
                    : change !== null && change >= 0
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "text-muted-foreground",
                )}
              >
                {change === null
                  ? ""
                  : change < 0
                    ? "Short amount!"
                    : `Change: ${formatRs(change)}`}
              </span>
            </div>
          )}
        </div>

        {/* Total Price Calculation Summary */}
        <dl className="space-y-1.5 border-t border-border/80 pt-3 text-xs">
          <div className="flex justify-between text-muted-foreground">
            <dt>Subtotal</dt>
            <dd className="font-price font-semibold text-foreground">{formatRs(subtotal)}</dd>
          </div>
          {source === "phone" && type === "delivery" && (
            <div className="flex justify-between text-muted-foreground">
              <dt>Delivery Charges</dt>
              <dd className="font-price font-semibold text-foreground">{formatRs(fee)}</dd>
            </div>
          )}
          <div className="flex justify-between items-baseline pt-1 border-t border-border/50">
            <dt className="text-sm font-bold text-foreground">Grand Total</dt>
            <dd className="text-xl font-extrabold text-primary font-price">{formatRs(total)}</dd>
          </div>
        </dl>

        {/* Save & Print Order Action */}
        <Button
          size="lg"
          onClick={submit}
          disabled={busy || !lines.length || (paidNow && change !== null && change < 0)}
          className="w-full min-h-12 text-sm font-bold shadow-xs cursor-pointer"
        >
          {busy ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Receipt className="mr-2 h-4 w-4" />
          )}
          Save & Print Order
        </Button>
      </aside>

      {/* Options Dialog for Pizza Variants and Modifiers */}
      <OptionsDialog product={picking} onClose={() => setPicking(null)} onAdd={onPicked} />
    </div>
  );
}

/* =========================================================================
   Polished POS Product Card Component
   ========================================================================= */
function PosProductCard({
  product,
  categorySlug,
  onClick,
}: {
  product: Product;
  categorySlug?: string | undefined;
  onClick: () => void;
}) {
  const img = imageFor(product.image_url, categorySlug);
  const minPrice = product.variants.length
    ? Math.min(...product.variants.map((v) => v.price))
    : product.base_price;
  const hasOptions = product.variants.length > 0 || product.modifiers.length > 0;

  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative flex flex-col justify-between overflow-hidden rounded-[20px] rounded-tr-[28px] rounded-bl-[24px] border border-border/80 bg-card p-2.5 sm:p-3 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-primary/40 active:scale-[0.98] cursor-pointer"
    >
      <div>
        {/* Distinctive Curved Food Image Vessel */}
        <div className="relative aspect-[16/11] w-full overflow-hidden rounded-xl rounded-tr-2xl bg-gradient-to-br from-surface via-surface/60 to-orange-50/30 flex items-center justify-center p-1.5">
          <img
            src={img}
            alt={product.name}
            loading="lazy"
            className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-105 drop-shadow-xs"
          />
          {hasOptions && (
            <span className="absolute bottom-1 right-1 rounded-full bg-black/60 px-1.5 py-0.5 text-[9px] font-bold text-white backdrop-blur-xs">
              {product.variants.length > 0 ? `${product.variants.length} Sizes` : "Options"}
            </span>
          )}
        </div>

        {/* Product Details */}
        <div className="pt-2">
          <p className="font-heading text-xs sm:text-[13px] font-bold uppercase tracking-tight text-foreground line-clamp-2 leading-tight group-hover:text-primary transition-colors">
            {product.name}
          </p>
        </div>
      </div>

      {/* Pricing & Add Action */}
      <div className="mt-2 flex items-center justify-between border-t border-border/50 pt-1.5">
        <span className="font-price text-xs sm:text-sm font-bold text-primary">
          {product.variants.length
            ? `from ${formatRs(minPrice ?? 0)}`
            : minPrice != null
              ? formatRs(minPrice)
              : "—"}
        </span>
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-primary group-hover:bg-primary group-hover:text-white transition-colors">
          <Plus className="h-3.5 w-3.5" />
        </span>
      </div>
    </button>
  );
}

/* =========================================================================
   Polished POS Deal Card Component
   ========================================================================= */
function PosDealCard({ deal, onClick }: { deal: Deal; onClick: () => void }) {
  const img = dealImage(deal.image_url);

  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative flex flex-col justify-between overflow-hidden rounded-[20px] rounded-tr-[28px] rounded-bl-[24px] border border-border/80 bg-card p-2.5 sm:p-3 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-primary/40 active:scale-[0.98] cursor-pointer"
    >
      <div>
        {/* Deal Image Vessel with Special Deal Ribbon */}
        <div className="relative aspect-[16/11] w-full overflow-hidden rounded-xl rounded-tr-2xl bg-gradient-to-br from-surface via-surface/60 to-orange-50/30 flex items-center justify-center p-1.5">
          <img
            src={img}
            alt={deal.name}
            loading="lazy"
            className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-105 drop-shadow-xs"
          />
          <span className="absolute top-1 left-1 rounded-full bg-primary px-2 py-0.5 text-[9px] font-bold text-white shadow-2xs">
            DEAL
          </span>
        </div>

        {/* Deal Details */}
        <div className="pt-2">
          <p className="font-heading text-xs sm:text-[13px] font-bold uppercase tracking-tight text-foreground line-clamp-1 leading-tight group-hover:text-primary transition-colors">
            {deal.name}
          </p>
          {deal.description && (
            <p className="mt-0.5 text-[11px] text-muted-foreground line-clamp-1">
              {deal.description}
            </p>
          )}
        </div>
      </div>

      {/* Pricing & Add Action */}
      <div className="mt-2 flex items-center justify-between border-t border-border/50 pt-1.5">
        <span className="font-price text-xs sm:text-sm font-bold text-primary">
          {formatRs(deal.price)}
        </span>
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-primary group-hover:bg-primary group-hover:text-white transition-colors">
          <Plus className="h-3.5 w-3.5" />
        </span>
      </div>
    </button>
  );
}
