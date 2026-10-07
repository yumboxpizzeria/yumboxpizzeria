import { useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Minus, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { fetchOrderByNumber, printOrder } from "@/lib/print";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { dealsQuery, formatRs, menuQuery, type Product } from "@/lib/menu";
import type { PosLine } from "@/lib/pos";
import { cn } from "@/lib/utils";
import { OptionsDialog } from "./OptionsDialog";

const methods = [{ v: "cash", l: "Cash" }, { v: "jazzcash", l: "JazzCash" }, { v: "easypaisa", l: "EasyPaisa" }, { v: "card", l: "Card" }] as const;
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
    const prods = (menu?.products ?? []).filter((p) => q ? p.name.toLowerCase().includes(q) : p.category_id === cat);
    return prods;
  }, [menu, cat, search]);

  const subtotal = lines.reduce((s, l) => s + l.unit * l.qty, 0);
  const fee = source === "phone" && type === "delivery" ? Math.min(Number(feeInput || 0), 10000) : 0;
  const total = subtotal + fee;
  const change = tendered ? Number(tendered) - total : null;

  const addLine = (l: Omit<PosLine, "key" | "qty">) => {
    const key = [l.kind, l.id, l.variantId ?? "", [...l.optionIds].sort().join(",")].join("|");
    setLines((ls) => ls.some((x) => x.key === key) ? ls.map((x) => x.key === key ? { ...x, qty: x.qty + 1 } : x) : [...ls, { ...l, key, qty: 1 }]);
  };
  const tapProduct = (p: Product) => {
    if (p.variants.length || p.modifiers.length) return setPicking(p);
    if (p.base_price != null) addLine({ kind: "product", id: p.id, optionIds: [], name: p.name, detail: "", unit: p.base_price });
  };
  const onPicked = (p: Product, variantId: string | undefined, optionIds: string[]) => {
    const v = p.variants.find((x) => x.id === variantId);
    const os = p.modifiers.flatMap((m) => m.options).filter((o) => optionIds.includes(o.id));
    addLine({ kind: "product", id: p.id, variantId, optionIds, name: p.name, detail: [v?.name, ...os.map((o) => o.name)].filter(Boolean).join(" · "),
      unit: (v?.price ?? p.base_price ?? 0) + os.reduce((s, o) => s + o.price, 0) });
    setPicking(null);
  };

  const findCustomer = async () => {
    const phone = cust.phone.replace(/[\s-]/g, "").replace(/^\+92/, "0");
    if (!/^03\d{9}$/.test(phone)) { setLookup("Enter a valid mobile number first"); return; }
    const { data } = await supabase.from("customers").select("full_name,address,area_id").eq("phone", phone).maybeSingle();
    if (!data) { setLookup("New customer"); return; }
    setCust((c) => ({ ...c, phone, full_name: data.full_name, address: data.address ?? c.address }));
    setLookup(`Returning customer: ${data.full_name}`);
  };

  const reset = () => {
    setLines([]); setCust({ full_name: "", phone: "", address: "", instructions: "" }); setTendered(""); setFeeInput(""); setLookup(null);
    setPaidNow(source === "walk_in"); idem.current = crypto.randomUUID();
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
        items: lines.map((l) => l.kind === "deal" ? { deal_id: l.id, quantity: l.qty } : { product_id: l.id, variant_id: l.variantId ?? null, modifier_option_ids: l.optionIds, quantity: l.qty }),
        payment: { paid: paidNow, amount_tendered: paidNow && method === "cash" && tendered ? Number(tendered) : null },
      },
    });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    const r = data as { order_number: string; total: number };
    toast.success(`Order ${r.order_number} saved — ${formatRs(r.total)}`);
    qc.invalidateQueries({ queryKey: ["pos-queue"] });
    reset();

    // Automatically trigger ONE print job (KOT + Receipt) for the saved order
    fetchOrderByNumber(r.order_number)
      .then((o) => printOrder(o, "both"))
      .catch((e: Error) => {
        console.error("Auto-print failed:", e);
        toast.warning(
          `Order ${r.order_number} saved, but printing failed. You can print it from the Order Queue.`,
          { duration: 8000 }
        );
      });
  };

  const cats = [{ id: "deals", name: "Deals" }, ...(menu?.categories ?? [])];

  return (
    <div className="grid h-full gap-4 lg:grid-cols-[1fr_400px]">
      <section className="flex min-h-0 flex-col gap-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search items…" className="pl-9" />
        </div>
        {!search && (
          <div className="flex flex-wrap gap-2">
            {cats.map((c) => (
              <button key={c.id} type="button" onClick={() => setCat(c.id)}
                className={cn("rounded-lg border px-4 py-2 text-sm font-semibold", cat === c.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-surface")}>{c.name}</button>
            ))}
          </div>
        )}
        <div className="grid grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3 xl:grid-cols-4">
          {!search && cat === "deals" ? deals.map((d) => (
            <Tile key={d.id} name={d.name} price={formatRs(d.price)} onClick={() => addLine({ kind: "deal", id: d.id, optionIds: [], name: d.name, detail: "Deal", unit: d.price })} />
          )) : shown.map((p) => (
            <Tile key={p.id} name={p.name}
              price={p.variants.length ? `from ${formatRs(Math.min(...p.variants.map((v) => v.price)))}` : p.base_price != null ? formatRs(p.base_price) : "—"}
              onClick={() => tapProduct(p)} />
          ))}
        </div>
      </section>

      <aside className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
        <div className="grid grid-cols-2 gap-2">
          {(["walk_in", "phone"] as const).map((s) => (
            <button key={s} type="button" onClick={() => { setSource(s); setPaidNow(s === "walk_in"); }}
              className={cn("rounded-lg border py-2.5 text-sm font-bold", source === s ? "border-primary bg-primary text-primary-foreground" : "border-border")}>
              {s === "walk_in" ? "Walk-in" : "Phone / WhatsApp"}
            </button>
          ))}
        </div>

        {source === "phone" ? (
          <div className="space-y-2">
            <div className="flex gap-2">
              <Input value={cust.phone} onChange={(e) => setCust({ ...cust, phone: e.target.value })} placeholder="03XX-XXXXXXX" inputMode="tel" />
              <Button type="button" variant="outline" onClick={findCustomer}>Find</Button>
            </div>
            {lookup && <p className="text-xs text-muted-foreground">{lookup}</p>}
            <Input value={cust.full_name} onChange={(e) => setCust({ ...cust, full_name: e.target.value })} placeholder="Customer name" />
            <div className="grid grid-cols-2 gap-2">
              {(["collection", "delivery"] as const).map((t) => (
                <button key={t} type="button" onClick={() => setType(t)} className={cn("rounded-lg border py-2 text-sm font-semibold capitalize", type === t ? "border-primary bg-primary/10 text-primary" : "border-border")}>{t}</button>
              ))}
            </div>
            {type === "delivery" && <>
              <Input value={cust.address} onChange={(e) => setCust({ ...cust, address: e.target.value })} placeholder="Delivery address" />
              <label className="flex items-center gap-2 text-sm font-medium">
                <span className="whitespace-nowrap">Delivery charges (Rs.)</span>
                <Input value={feeInput} onChange={(e) => setFeeInput(e.target.value.replace(/\D/g, "").slice(0, 5))} placeholder="0" inputMode="numeric" />
              </label>
            </>}
          </div>
        ) : (
          <Input value={cust.full_name} onChange={(e) => setCust({ ...cust, full_name: e.target.value })} placeholder="Customer name (optional)" />
        )}

        <ul className="min-h-24 flex-1 divide-y divide-border overflow-y-auto">
          {lines.length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">Tap items to add them</li>}
          {lines.map((l) => (
            <li key={l.key} className="flex items-center gap-2 py-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{l.name}</p>
                {l.detail && <p className="truncate text-xs text-muted-foreground">{l.detail}</p>}
              </div>
              <button type="button" aria-label="Less" onClick={() => setLines((ls) => ls.map((x) => x.key === l.key ? { ...x, qty: Math.max(1, x.qty - 1) } : x))} className="rounded border border-border p-1"><Minus className="h-3 w-3" /></button>
              <span className="w-5 text-center text-sm font-bold">{l.qty}</span>
              <button type="button" aria-label="More" onClick={() => setLines((ls) => ls.map((x) => x.key === l.key ? { ...x, qty: x.qty + 1 } : x))} className="rounded border border-border p-1"><Plus className="h-3 w-3" /></button>
              <span className="w-20 text-right text-sm font-semibold">{formatRs(l.unit * l.qty)}</span>
              <button type="button" aria-label="Remove" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} className="text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>

        <Textarea value={cust.instructions} onChange={(e) => setCust({ ...cust, instructions: e.target.value })} placeholder="Notes for kitchen (optional)" rows={2} maxLength={500} />

        <div className="grid grid-cols-4 gap-1.5">
          {methods.map((m) => (
            <button key={m.v} type="button" onClick={() => setMethod(m.v)} className={cn("rounded-lg border py-2 text-xs font-semibold", method === m.v ? "border-primary bg-primary/10 text-primary" : "border-border")}>{m.l}</button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={paidNow} onChange={(e) => setPaidNow(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" /> Payment received now
        </label>
        {paidNow && method === "cash" && (
          <div className="flex items-center gap-2">
            <Input value={tendered} onChange={(e) => setTendered(e.target.value.replace(/\D/g, ""))} placeholder="Cash received" inputMode="numeric" />
            <span className={cn("whitespace-nowrap text-sm font-semibold", change !== null && change < 0 ? "text-destructive" : "")}>
              {change === null ? "" : change < 0 ? "Short" : `Change ${formatRs(change)}`}
            </span>
          </div>
        )}

        <dl className="space-y-1 border-t border-border pt-2 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatRs(subtotal)}</dd></div>
          {source === "phone" && type === "delivery" && <div className="flex justify-between"><dt>Delivery charges</dt><dd>{formatRs(fee)}</dd></div>}
          <div className="flex justify-between text-lg font-bold"><dt>Total</dt><dd className="text-primary">{formatRs(total)}</dd></div>
        </dl>
        <Button size="lg" onClick={submit} disabled={busy || !lines.length || (paidNow && change !== null && change < 0)}>
          {busy && <Loader2 className="animate-spin" />} Save order
        </Button>
      </aside>
      <OptionsDialog product={picking} onClose={() => setPicking(null)} onAdd={onPicked} />
    </div>
  );
}

function Tile({ name, price, onClick }: { name: string; price: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
      className="flex min-h-20 flex-col justify-between rounded-lg border border-border bg-card p-3 text-left transition-colors hover:border-primary active:scale-[0.98]">
      <span className="text-sm font-semibold leading-tight">{name}</span>
      <span className="text-sm font-bold text-primary">{price}</span>
    </button>
  );
}
