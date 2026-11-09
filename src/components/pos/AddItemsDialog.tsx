import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Minus, Trash2, UtensilsCrossed, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { menuQuery, dealsQuery, formatRs, type Product, type Deal } from "@/lib/menu";
import type { QueueOrder, PosLine } from "@/lib/pos";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { OptionsDialog } from "./OptionsDialog";
import { DealOptionsDialog } from "@/components/site/DealOptionsDialog";
import { getDealConfigurableSlots } from "@/lib/dealsConfig";
import { printOrder } from "@/lib/print";

export function AddItemsDialog({
  order,
  open,
  onOpenChange,
}: {
  order: QueueOrder | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const qc = useQueryClient();
  const { data: menu } = useQuery(menuQuery);
  const { data: deals = [] } = useQuery(dealsQuery);
  const [cat, setCat] = useState<string>("all");
  const [lines, setLines] = useState<PosLine[]>([]);
  const [picking, setPicking] = useState<Product | null>(null);
  const [pickingDeal, setPickingDeal] = useState<Deal | null>(null);
  const [busy, setBusy] = useState(false);

  if (!order) return null;

  const cats = [
    { id: "all", name: "All" },
    { id: "deals", name: "🔥 Deals" },
    ...(menu?.categories ?? []),
  ];

  const shown = (menu?.products ?? []).filter((p) => {
    if (cat === "all") return true;
    return p.category_id === cat;
  });

  const addLine = (l: Omit<PosLine, "key" | "qty">) => {
    const key = [l.kind, l.id, l.variantId ?? "", [...l.optionIds].sort().join(",")].join("|");
    setLines((ls) =>
      ls.some((x) => x.key === key)
        ? ls.map((x) => (x.key === key ? { ...x, qty: x.qty + 1 } : x))
        : [...ls, { ...l, key, qty: 1 }],
    );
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

  const tapDeal = (d: Deal) => {
    const slots = getDealConfigurableSlots(d, menu?.products);
    if (slots.length > 0) {
      setPickingDeal(d);
    } else {
      addLine({
        kind: "deal",
        id: d.id,
        optionIds: [],
        name: d.name,
        detail: d.description,
        unit: d.price,
      });
    }
  };

  const addedSubtotal = lines.reduce((s, l) => s + l.unit * l.qty, 0);

  const submit = async () => {
    if (!lines.length || busy) return;
    setBusy(true);

    const itemsPayload = lines.map((l) =>
      l.kind === "deal"
        ? {
            deal_id: l.id,
            variant_name: l.detail || null,
            deal_options: l.optionIds.map((opt) => ({ name: opt, price: 0 })),
            quantity: l.qty,
          }
        : {
            product_id: l.id,
            variant_id: l.variantId ?? null,
            modifier_option_ids: l.optionIds,
            quantity: l.qty,
          },
    );

    const { data, error } = await supabase.rpc("add_items_to_order" as any, {
      p: {
        order_id: order.id,
        items: itemsPayload,
      },
    });

    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }

    const r = data as { batch_no: number; new_total: number; added_subtotal: number };
    toast.success(`Batch #${r.batch_no} added to Order #${order.order_number} (+${formatRs(r.added_subtotal)})`);
    qc.invalidateQueries({ queryKey: ["pos-queue"] });

    // Print KOT for the order
    try {
      await printOrder(
        {
          ...order,
          order_items: lines.map((l) => ({
            item_name: l.name,
            variant_name: l.detail ? `(Add-on #${r.batch_no}) ${l.detail}` : `(Add-on #${r.batch_no})`,
            quantity: l.qty,
            line_total: l.unit * l.qty,
            order_item_modifiers: [],
          })),
        },
        "kot",
      );
      await supabase.rpc("mark_kot_printed" as any, { _order_id: order.id, _batch_no: r.batch_no });
    } catch (err) {
      console.error("KOT print error:", err);
    }

    setLines([]);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[92vh] flex flex-col p-0 overflow-hidden">
        <DialogHeader className="p-4 sm:p-5 border-b border-border/80 bg-surface/50">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary-text">
            <UtensilsCrossed className="h-4 w-4" />
            <span>Add Running Items</span>
          </div>
          <DialogTitle className="text-lg font-heading font-bold text-foreground mt-0.5 flex items-center justify-between">
            <span>Order #{order.order_number}</span>
            <span className="text-xs font-mono font-medium text-muted-foreground">
              {order.table_number ? `Table: ${order.table_number}` : order.customer_name || "Dine-in"}
            </span>
          </DialogTitle>
          <p className="text-xs text-muted-foreground">
            Current bill total: <b className="text-foreground">{formatRs(order.total)}</b>. Newly added items will dispatch an incremental KOT to the kitchen.
          </p>
        </DialogHeader>

        <div className="grid grid-cols-1 md:grid-cols-[1fr_320px] flex-1 min-h-0 overflow-hidden">
          {/* Left Column: Menu Items Selection */}
          <div className="flex flex-col min-h-0 border-r border-border/60 p-4 space-y-3 overflow-hidden">
            {/* Category Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 shrink-0 no-scrollbar">
              {cats.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCat(c.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer border ${
                    cat === c.id
                      ? "border-primary bg-primary-cta text-primary-foreground"
                      : "border-border/80 bg-card text-muted-foreground hover:bg-surface"
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>

            {/* Items Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 overflow-y-auto pr-1 flex-1 content-start">
              {cat === "deals" ? (
                deals.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => tapDeal(d)}
                    className="flex flex-col justify-between p-2.5 rounded-xl border border-border/80 bg-card hover:border-primary/60 hover:bg-surface/50 text-left transition-all cursor-pointer h-24"
                  >
                    <div>
                      <p className="text-xs font-bold text-foreground line-clamp-1">{d.name}</p>
                      <p className="text-[10px] text-muted-foreground line-clamp-2">{d.description}</p>
                    </div>
                    <span className="text-xs font-bold font-price text-primary-text">{formatRs(d.price)}</span>
                  </button>
                ))
              ) : (
                shown.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => tapProduct(p)}
                    className="flex flex-col justify-between p-2.5 rounded-xl border border-border/80 bg-card hover:border-primary/60 hover:bg-surface/50 text-left transition-all cursor-pointer h-24"
                  >
                    <p className="text-xs font-bold text-foreground line-clamp-2">{p.name}</p>
                    <span className="text-xs font-bold font-price text-primary-text">
                      {p.base_price ? formatRs(p.base_price) : "Options"}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Right Column: Running Items to Add */}
          <div className="flex flex-col min-h-0 p-4 space-y-3 bg-surface/30">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              New Running Items ({lines.reduce((s, l) => s + l.qty, 0)})
            </h4>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {lines.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-10">
                  Select items from the left to append to this bill
                </p>
              ) : (
                lines.map((l) => (
                  <div key={l.key} className="flex items-center justify-between gap-2 p-2 rounded-lg border border-border/60 bg-card text-xs">
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-foreground truncate">{l.name}</p>
                      {l.detail && <p className="text-[10px] text-muted-foreground truncate">{l.detail}</p>}
                      <p className="font-price font-semibold text-primary-text">{formatRs(l.unit)} each</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setLines((ls) =>
                            ls.map((x) => (x.key === l.key ? { ...x, qty: Math.max(1, x.qty - 1) } : x)),
                          )
                        }
                        className="p-1 hover:text-primary-text rounded border border-border"
                      >
                        <Minus className="h-2.5 w-2.5" />
                      </button>
                      <span className="w-4 text-center font-bold">{l.qty}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setLines((ls) => ls.map((x) => (x.key === l.key ? { ...x, qty: x.qty + 1 } : x)))
                        }
                        className="p-1 hover:text-primary-text rounded border border-border"
                      >
                        <Plus className="h-2.5 w-2.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}
                        className="p-1 hover:text-destructive text-muted-foreground ml-1"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="pt-2 border-t border-border/70 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Additional Items:</span>
                <span className="font-price font-bold">{formatRs(addedSubtotal)}</span>
              </div>
              <div className="flex justify-between font-bold text-sm">
                <span>New Bill Total:</span>
                <span className="font-price text-primary-text">{formatRs(order.total + addedSubtotal)}</span>
              </div>
            </div>
          </div>
        </div>

        <DialogFooter className="p-3.5 sm:p-4 border-t border-border/80 bg-surface/50">
          <Button
            type="button"
            variant="default"
            size="lg"
            disabled={!lines.length || busy}
            className="w-full font-bold"
            onClick={submit}
          >
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Send Additional Items to Kitchen ({formatRs(addedSubtotal)})
          </Button>
        </DialogFooter>

        {/* Product and Deal Option Modals */}
        <OptionsDialog product={picking} onClose={() => setPicking(null)} onAdd={onPicked} />
        <DealOptionsDialog
          deal={pickingDeal}
          open={!!pickingDeal}
          onOpenChange={(o) => !o && setPickingDeal(null)}
          products={menu?.products}
          onConfirm={(choices, summary, options) => {
            if (!pickingDeal) return;
            addLine({
              kind: "deal",
              id: pickingDeal.id,
              optionIds: options,
              name: pickingDeal.name,
              detail: summary,
              unit: pickingDeal.price,
            });
            setPickingDeal(null);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
