import { useEffect, useMemo, useRef, useState } from "react";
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
  ChevronLeft,
  ChevronRight,
  Bike,
  Store,
  Hash,
  Tag,
  Pencil,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import { fetchOrderByNumber, printOrder, printVoidKot } from "@/lib/print";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { dealsQuery, formatRs, menuQuery, type Deal, type Product } from "@/lib/menu";
import { imageFor, dealImage } from "@/lib/images";
import type { PosLine, QueueOrder } from "@/lib/pos";
import { cn } from "@/lib/utils";
import { OptionsDialog } from "./OptionsDialog";
import { DealOptionsDialog } from "@/components/site/DealOptionsDialog";
import { getDealConfigurableSlots } from "@/lib/dealsConfig";
import { currentShiftQuery, ShiftButton } from "./ShiftButton";

const methods = [
  { v: "cash", l: "Cash", icon: Banknote },
  { v: "jazzcash", l: "JazzCash", icon: CreditCard },
  { v: "easypaisa", l: "EasyPaisa", icon: CreditCard },
  { v: "card", l: "Card", icon: CreditCard },
] as const;
type Method = (typeof methods)[number]["v"];

export function NewOrder({
  editingOrder,
  onCancelEdit,
  onOrderUpdated,
}: {
  editingOrder?: QueueOrder | null;
  onCancelEdit?: () => void;
  onOrderUpdated?: () => void;
} = {}) {
  const qc = useQueryClient();
  const { data: menu } = useQuery(menuQuery);
  const { data: deals = [] } = useQuery(dealsQuery);
  const [cat, setCat] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [picking, setPicking] = useState<Product | null>(null);
  const [pickingDeal, setPickingDeal] = useState<Deal | null>(null);
  const [lines, setLines] = useState<PosLine[]>([]);
  const [source, setSource] = useState<"walk_in" | "phone">("walk_in");
  const [type, setType] = useState<"delivery" | "collection">("collection");
  const [cust, setCust] = useState({ full_name: "", phone: "", address: "", instructions: "" });
  const [tableNo, setTableNo] = useState("");
  const [discountType, setDiscountType] = useState<"percent" | "fixed">("percent");
  const [discountPreset, setDiscountPreset] = useState<number | "custom">(0);
  const [customDiscount, setCustomDiscount] = useState("");
  const [discountReason, setDiscountReason] = useState("");
  const [method, setMethod] = useState<Method>("cash");
  const [paidNow, setPaidNow] = useState(true);
  const [tendered, setTendered] = useState("");
  const [feeInput, setFeeInput] = useState("");
  const [riderName, setRiderName] = useState("");
  const [busy, setBusy] = useState(false);
  const [lookup, setLookup] = useState<string | null>(null);
  const [reasonDialogOpen, setReasonDialogOpen] = useState(false);
  const [voidReason, setVoidReason] = useState("");
  const [shiftDialogOpen, setShiftDialogOpen] = useState(false);
  const shiftQ = useQuery(currentShiftQuery());
  const hasActiveShift = !!shiftQ.data;
  const idem = useRef(crypto.randomUUID());
  const catsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!editingOrder) return;

    setSource(editingOrder.source === "walk_in" ? "walk_in" : "phone");
    setType(editingOrder.order_type === "delivery" ? "delivery" : "collection");
    setCust({
      full_name: editingOrder.customer_name || "",
      phone: editingOrder.customer_phone || "",
      address: editingOrder.address || "",
      instructions: editingOrder.instructions || "",
    });
    setTableNo(editingOrder.table_number || "");
    setFeeInput(editingOrder.delivery_fee ? String(editingOrder.delivery_fee) : "");
    setRiderName(editingOrder.rider_name || "");

    if (editingOrder.discount_amount) {
      setDiscountPreset("custom");
      setDiscountType("fixed");
      setCustomDiscount(String(editingOrder.discount_amount));
      setDiscountReason(editingOrder.discount_reason || "");
    } else {
      setDiscountPreset(0);
      setCustomDiscount("");
      setDiscountReason("");
    }

    const paidSum = (editingOrder.payments || [])
      .filter((p) => p.status === "paid")
      .reduce((sum, p) => sum + p.amount, 0);

    const pay = editingOrder.payments?.[0];
    if (pay) {
      setMethod(pay.method as Method);
    }
    // If order was already paid, default paidNow to true so it auto-settles to the updated total
    setPaidNow(paidSum > 0 || source === "walk_in");
    setTendered("");

    const mappedLines: PosLine[] = (editingOrder.order_items || []).map((it) => {
      const isDeal = !!it.deal_id || (!it.product_id && (deals || []).some((d) => d.name === it.item_name));
      const matchedProduct = (menu?.products || []).find(
        (p) => p.id === it.product_id || p.name === it.item_name,
      );
      const matchedDeal = (deals || []).find(
        (d) => d.id === it.deal_id || d.name === it.item_name,
      );

      const variantId =
        it.variant_id ||
        matchedProduct?.variants.find((v) => v.name === it.variant_name)?.id ||
        undefined;

      const optionIds: string[] = [];
      if (it.order_item_modifiers && it.order_item_modifiers.length > 0) {
        for (const m of it.order_item_modifiers) {
          if (m.modifier_option_id) {
            optionIds.push(m.modifier_option_id);
          } else if (matchedProduct) {
            const found = matchedProduct.modifiers
              .flatMap((mod) => mod.options)
              .find((o) => o.name === m.name);
            if (found) optionIds.push(found.id);
            else optionIds.push(m.name);
          } else {
            optionIds.push(m.name);
          }
        }
      }

      const unit =
        it.unit_price != null && it.unit_price > 0
          ? it.unit_price
          : Math.round(it.line_total / (it.quantity || 1));

      const detail =
        it.variant_name ||
        (it.order_item_modifiers || []).map((m) => m.name).filter(Boolean).join(" · ");

      const key =
        it.id ||
        [
          isDeal ? "deal" : "product",
          (isDeal ? (matchedDeal?.id || it.deal_id) : (matchedProduct?.id || it.product_id)) || it.item_name,
          variantId || "",
          [...optionIds].sort().join(","),
        ].join("|");

      return {
        key,
        kind: isDeal ? "deal" : "product",
        id:
          (isDeal ? (matchedDeal?.id || it.deal_id) : (matchedProduct?.id || it.product_id)) ||
          "",
        variantId,
        optionIds,
        name: it.item_name,
        detail: detail || "",
        unit,
        qty: it.quantity,
        originalItemId: it.id,
        kotPrinted: !!it.kot_printed,
      };
    });

    setLines(mappedLines);
  }, [editingOrder, menu, deals]);

  const scrollCats = (dir: "left" | "right") => {
    if (catsRef.current) {
      catsRef.current.scrollBy({ left: dir === "left" ? -220 : 220, behavior: "smooth" });
    }
  };

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    const prods = (menu?.products ?? []).filter((p) => {
      if (q) return p.name.toLowerCase().includes(q);
      if (cat === "all") return true;
      return p.category_id === cat;
    });
    return prods;
  }, [menu, cat, search]);

  const subtotal = lines.reduce((s, l) => s + l.unit * l.qty, 0);
  const fee =
    source === "phone" && type === "delivery" ? Math.min(Number(feeInput || 0), 10000) : 0;

  const discountAmount = useMemo(() => {
    if (discountPreset !== "custom") {
      return Math.round((subtotal * discountPreset) / 100);
    }
    const val = Math.max(0, Number(customDiscount || 0));
    if (discountType === "percent") {
      return Math.round((subtotal * Math.min(val, 100)) / 100);
    }
    return Math.min(val, subtotal);
  }, [subtotal, discountPreset, discountType, customDiscount]);

  const total = Math.max(0, subtotal + fee - discountAmount);

  // Financial synchronization for editing orders
  const alreadyPaid = editingOrder
    ? (editingOrder.payments || [])
        .filter((p) => p.status === "paid")
        .reduce((sum, p) => sum + p.amount, 0)
    : 0;
  const balanceDue = Math.max(0, total - alreadyPaid);
  const excessPaid = Math.max(0, alreadyPaid - total);
  const amountPayableNow = editingOrder && alreadyPaid > 0 ? balanceDue : total;
  const change = tendered ? Number(tendered) - amountPayableNow : null;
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
    setTableNo("");
    setDiscountPreset(0);
    setCustomDiscount("");
    setDiscountReason("");
    setTendered("");
    setFeeInput("");
    setRiderName("");
    setLookup(null);
    setPaidNow(source === "walk_in");
    idem.current = crypto.randomUUID();
  };

  const submit = async () => {
    if (!lines.length || busy) return;

    if (editingOrder) {
      // 1. Kitchen void check: check if any item sent to kitchen (kot_printed=true) was removed or reduced
      const sentToKitchenReduced = (editingOrder.order_items || [])
        .filter((it) => it.kot_printed)
        .some((it) => {
          const currentQty = lines
            .filter((l) => l.name === it.item_name)
            .reduce((sum, l) => sum + l.qty, 0);
          return currentQty < it.quantity;
        });

      if (sentToKitchenReduced && (!voidReason || voidReason.trim().length < 3)) {
        setReasonDialogOpen(true);
        return;
      }

      setBusy(true);
      const { data, error } = await supabase.rpc("update_pos_order" as any, {
        p: {
          order_id: editingOrder.id,
          source,
          order_type: source === "walk_in" ? "walk_in" : type,
          delivery_fee: fee,
          discount: discountAmount,
          discount_reason: discountReason || null,
          table_number: tableNo || null,
          rider_name: type === "delivery" && riderName.trim() ? riderName.trim() : null,
          customer: { ...cust, area_id: null },
          reason: voidReason.trim() || null,
          payment_method: method,
          payment: {
            paid: paidNow,
            amount_tendered: paidNow && method === "cash" && tendered ? Number(tendered) : null,
          },
          items: lines.map((l) =>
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
          ),
        },
      });
      setBusy(false);
      if (error) {
        toast.error(error.message);
        return;
      }
      const res = data as {
        order_number: string;
        new_total: number;
        paid_total: number;
        balance_due: number;
        excess_paid: number;
        void_items?: Array<{ item_name: string; variant_name: string | null; void_qty: number; reason: string }>;
      };

      if (res.excess_paid > 0) {
        toast.warning(
          `Order #${res.order_number} total updated to ${formatRs(res.new_total)}. Excess received: ${formatRs(res.excess_paid)} — please return or credit ${formatRs(res.excess_paid)} to the customer.`,
          { duration: 8000 }
        );
      } else if (res.balance_due > 0) {
        toast.info(
          `Order #${res.order_number} updated to ${formatRs(res.new_total)}. Remaining balance due: ${formatRs(res.balance_due)}.`,
        );
      } else {
        toast.success(`Order #${res.order_number} updated successfully — ${formatRs(res.new_total)}`);
      }

      // Automatically print Void KOT for kitchen if any items were cancelled/reduced
      if (res.void_items && res.void_items.length > 0) {
        printVoidKot({
          order_number: res.order_number,
          table_number: tableNo || null,
          items: res.void_items,
          reason: voidReason.trim() || "Item removed/reduced",
        });
        toast.info("Void kitchen ticket sent to printer");
      }

      qc.invalidateQueries({ queryKey: ["pos-queue"] });
      reset();
      onOrderUpdated?.();
      return;
    }

    if (!editingOrder && !hasActiveShift) {
      toast.error("An active shift is required before creating orders. Please click Start Shift.");
      setShiftDialogOpen(true);
      return;
    }

    setBusy(true);
    const { data, error } = await supabase.rpc("pos_place_order", {
      p: {
        idempotency_key: idem.current,
        source,
        order_type: source === "walk_in" ? "walk_in" : type,
        payment_method: method,
        delivery_fee: fee,
        discount: discountAmount,
        discount_reason: discountReason || null,
        table_number: tableNo || null,
        rider_name: type === "delivery" && riderName.trim() ? riderName.trim() : null,
        customer: { ...cust, area_id: null },
        items: lines.map((l) =>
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
      if (error.message.toLowerCase().includes("shift")) {
        qc.invalidateQueries({ queryKey: ["current-shift"] });
      }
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

  const cats = [
    { id: "all", name: "All" },
    { id: "deals", name: "🔥 Deals" },
    ...(menu?.categories ?? []),
  ];

  return (
    <div className="flex flex-col gap-2.5 h-auto lg:h-full min-h-0 min-w-0">
      {!editingOrder && !hasActiveShift && (
        <div className="shrink-0 flex flex-col sm:flex-row items-start sm:items-center justify-between rounded-xl bg-amber-500/15 border-2 border-dashed border-amber-500/50 p-3 sm:px-4 sm:py-2.5 text-amber-950 dark:text-amber-200 shadow-sm gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500 text-white font-bold shrink-0 shadow-2xs">
              <AlertTriangle className="h-4 w-4" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-sm tracking-tight">
                  NO ACTIVE SHIFT — ORDER CREATION BLOCKED
                </span>
                <span className="rounded-md bg-amber-500/30 px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-900 dark:text-amber-200">
                  Required
                </span>
              </div>
              <p className="text-xs text-amber-900/80 dark:text-amber-300">
                Operational shifts run 12:00 PM to 04:00 AM (PKT). An authorized cashier must start a shift to accept new orders.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <ShiftButton isOpen={shiftDialogOpen} onOpenChange={setShiftDialogOpen} />
          </div>
        </div>
      )}
      {editingOrder && (
        <div className="shrink-0 flex items-center justify-between rounded-xl bg-amber-500/10 border border-amber-500/30 px-3.5 py-2 text-amber-700 dark:text-amber-400 shadow-2xs">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500 text-white font-black text-xs shrink-0 shadow-2xs">
              <Pencil className="h-4 w-4" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-sm tracking-tight">
                  Editing Order #{editingOrder.order_number}
                </span>
                <span className="rounded-md bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  Edit Mode
                </span>
              </div>
              <p className="text-xs opacity-90 hidden sm:block">
                All original entries restored. Modify items, change quantities, or add new food, then click <strong>UPDATE ORDER</strong>.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onCancelEdit}
              className="h-8 text-xs font-bold border-amber-500/40 hover:bg-amber-500/15"
            >
              <X className="h-3.5 w-3.5 mr-1" />
              Cancel Editing
            </Button>
          </div>
        </div>
      )}

      <div className="grid flex-1 h-auto lg:h-full min-h-0 min-w-0 grid-cols-1 items-stretch gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(360px,390px)] xl:grid-cols-[minmax(0,1fr)_420px] 2xl:grid-cols-[minmax(0,1fr)_440px]">
      {/* Left Column: Catalog, Categories & Search */}
      <section className="flex h-[500px] lg:h-full min-h-0 min-w-0 flex-col gap-2.5">
        {/* Search Bar & Fast Filter */}
        <div className="shrink-0 flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search food by name (e.g. tikka, burger, wings, loaded)..."
              className="h-10 pl-10 pr-9 text-sm rounded-xl bg-card border-border/80 shadow-2xs"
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
          <div className="shrink-0 relative flex items-center min-w-0 w-full">
            <button
              type="button"
              onClick={() => scrollCats("left")}
              className="hidden sm:flex h-8 w-8 items-center justify-center rounded-xl bg-card border border-border/80 text-muted-foreground hover:text-foreground hover:bg-surface shadow-2xs mr-1.5 shrink-0 cursor-pointer"
              aria-label="Scroll left"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div
              ref={catsRef}
              className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-1 min-w-0 w-full scroll-smooth no-scrollbar"
            >
              {cats.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCat(c.id)}
                  className={cn(
                    "whitespace-nowrap rounded-xl px-3 sm:px-4 py-2 text-xs sm:text-[13px] font-bold transition-all cursor-pointer border shrink-0",
                    cat === c.id
                      ? "border-primary bg-primary text-white shadow-xs font-bold"
                      : "border-border/80 bg-card text-muted-foreground hover:text-foreground hover:bg-surface",
                  )}
                >
                  {c.name}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => scrollCats("right")}
              className="hidden sm:flex h-8 w-8 items-center justify-center rounded-xl bg-card border border-border/80 text-muted-foreground hover:text-foreground hover:bg-surface shadow-2xs ml-1.5 shrink-0 cursor-pointer"
              aria-label="Scroll right"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Search Result Banner */}
        {search && (
          <div className="shrink-0 flex items-center justify-between rounded-xl bg-primary/10 border border-primary/20 px-3.5 py-1.5">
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
        <div className="grid min-h-0 min-w-0 flex-1 grid-cols-2 content-start auto-rows-max gap-2.5 sm:gap-3 overflow-y-auto overscroll-contain pb-4 pr-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-4">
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
                  onClick={() => tapDeal(d)}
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
      <aside className="flex h-[640px] lg:h-full min-h-0 min-w-0 flex-col rounded-2xl border border-border/80 bg-card p-3 shadow-sm overflow-hidden">
        {/* Top Pinned: Source Segmented Switch */}
        <div className="shrink-0 pb-2 border-b border-border/60">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface p-1 border border-border/70">
            <button
              type="button"
              onClick={() => {
                setSource("walk_in");
                setPaidNow(true);
              }}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition-all cursor-pointer",
                source === "walk_in"
                  ? "bg-primary/10 text-primary border border-primary/25 shadow-2xs font-extrabold"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Store className="h-3.5 w-3.5" />
              <span>Walk-in Customer</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSource("phone");
                setPaidNow(false);
              }}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition-all cursor-pointer",
                source === "phone"
                  ? "bg-primary/10 text-primary border border-primary/25 shadow-2xs font-extrabold"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Phone className="h-3.5 w-3.5" />
              <span>Phone / WhatsApp</span>
            </button>
          </div>
        </div>

        {/* Middle Scrollable Body: Customer, Items, Payment, Discount & Breakdown */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain pr-1 py-2 space-y-2.5 scrollbar-thin">
          {/* Customer & Fulfilment Context Card */}
          {source === "phone" ? (
            <div className="space-y-1.5 rounded-xl bg-surface/40 p-2.5 border border-border/70 text-xs">
              {/* Phone + Lookup */}
              <div className="flex gap-1.5">
                <div className="relative flex-1">
                  <Phone className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    value={cust.phone}
                    onChange={(e) => setCust({ ...cust, phone: e.target.value })}
                    placeholder="03XX-XXXXXXX"
                    inputMode="tel"
                    className="pl-8 text-xs h-8 bg-card"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={findCustomer}
                  className="h-8 px-2.5 text-xs font-bold shrink-0 hover:bg-card"
                >
                  Find
                </Button>
              </div>

              {lookup && (
                <p
                  className={cn(
                    "text-[11px] font-semibold px-2 py-0.5 rounded truncate",
                    lookup.includes("Returning")
                      ? "text-emerald-700 bg-emerald-50 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800/40"
                      : "text-muted-foreground bg-surface",
                  )}
                >
                  {lookup}
                </p>
              )}

              {/* Customer Name */}
              <div className="relative">
                <User className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  value={cust.full_name}
                  onChange={(e) => setCust({ ...cust, full_name: e.target.value })}
                  placeholder="Customer full name"
                  className="pl-8 text-xs h-8 bg-card"
                />
              </div>

              {/* Fulfilment Type Switch: Collection vs Delivery */}
              <div className="grid grid-cols-2 gap-1 pt-0.5">
                {(["collection", "delivery"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setType(t)}
                    className={cn(
                      "flex items-center justify-center gap-1.5 rounded-lg border py-1 text-xs font-bold capitalize transition-all cursor-pointer",
                      type === t
                        ? "border-primary/30 bg-primary/10 text-primary shadow-2xs font-extrabold"
                        : "border-border/80 bg-card text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {t === "delivery" ? (
                      <Truck className="h-3.5 w-3.5" />
                    ) : (
                      <ShoppingBag className="h-3.5 w-3.5" />
                    )}
                    <span>{t}</span>
                  </button>
                ))}
              </div>

              {/* Conditional Delivery Details */}
              {type === "delivery" && (
                <div className="space-y-1.5 pt-1 border-t border-border/60">
                  <div className="relative">
                    <MapPin className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
                    <Textarea
                      value={cust.address}
                      onChange={(e) => setCust({ ...cust, address: e.target.value })}
                      placeholder="Street address & nearby landmark"
                      rows={2}
                      className="pl-8 text-xs bg-card resize-none min-h-[46px] py-1.5"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <div className="flex items-center gap-1">
                      <span className="text-[11px] font-semibold text-muted-foreground whitespace-nowrap">
                        Fee:
                      </span>
                      <div className="relative flex-1">
                        <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[11px] font-bold text-muted-foreground">
                          Rs.
                        </span>
                        <Input
                          value={feeInput}
                          onChange={(e) => setFeeInput(e.target.value.replace(/\D/g, "").slice(0, 5))}
                          placeholder="0"
                          inputMode="numeric"
                          className="pl-7 text-xs font-price font-bold h-7.5 bg-card"
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Bike className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                      <Input
                        value={riderName}
                        onChange={(e) => setRiderName(e.target.value.slice(0, 50))}
                        placeholder="Rider name"
                        className="text-xs h-7.5 bg-card"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Conditional Collection Details */}
              {type === "collection" && (
                <div className="pt-0.5 border-t border-border/60">
                  <Input
                    value={cust.instructions}
                    onChange={(e) => setCust({ ...cust, instructions: e.target.value })}
                    placeholder="Pickup note (e.g. Waiting outside, Call when ready)"
                    className="text-xs h-7.5 bg-card"
                  />
                </div>
              )}
            </div>
          ) : (
            /* Walk-in Customer Context */
            <div className="rounded-xl bg-surface/40 p-2.5 border border-border/70 space-y-1.5">
              <div className="grid grid-cols-2 gap-1.5">
                <div className="relative">
                  <User className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    value={cust.full_name}
                    onChange={(e) => setCust({ ...cust, full_name: e.target.value })}
                    placeholder="Customer name"
                    className="pl-8 text-xs h-8 bg-card"
                  />
                </div>
                <div className="relative">
                  <Hash className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    value={tableNo}
                    onChange={(e) => setTableNo(e.target.value)}
                    placeholder="Table # / Token"
                    className="pl-8 text-xs h-8 bg-card font-semibold"
                  />
                </div>
              </div>
              <div className="relative">
                <Phone className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  value={cust.phone}
                  onChange={(e) => setCust({ ...cust, phone: e.target.value })}
                  placeholder="Mobile 03xx-xxxxxxx (optional)"
                  className="pl-8 text-xs h-8 bg-card"
                />
              </div>
            </div>
          )}

          {/* Section Divider with Header */}
          <div className="flex items-center justify-between border-b border-border/70 pb-1.5 pt-0.5">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                Current Order
              </span>
              <span className="rounded-full bg-primary/10 px-2 py-0.2 text-[11px] font-bold text-primary">
                {totalItemsCount} {totalItemsCount === 1 ? "item" : "items"}
              </span>
            </div>
            {lines.length > 0 && (
              <button
                type="button"
                onClick={reset}
                className="text-[11px] font-semibold text-muted-foreground hover:text-destructive cursor-pointer flex items-center gap-1 transition-colors"
              >
                <RotateCcw className="h-3 w-3" /> Clear
              </button>
            )}
          </div>

          {/* Selected Items List */}
          <ul className="divide-y divide-border/50">
            {lines.length === 0 ? (
              <li className="py-6 text-center text-xs text-muted-foreground">
                <ShoppingBag className="mx-auto h-7 w-7 text-muted-foreground/30 mb-1" />
                <p className="font-medium text-foreground/80">Your cart is empty</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Select menu items or deals from the catalog
                </p>
              </li>
            ) : (
              lines.map((l) => (
                <li key={l.key} className="flex items-center gap-2 py-1.5 group">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-foreground leading-snug break-words">
                      {l.name}
                    </p>
                    {l.detail && (
                      <p className="text-[11px] text-muted-foreground leading-tight break-words">
                        {l.detail}
                      </p>
                    )}
                    <span className="text-[11px] font-price font-semibold text-primary">
                      {formatRs(l.unit)}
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
                      className="p-1 hover:text-primary active:scale-95 cursor-pointer text-muted-foreground"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-5 text-center text-xs font-bold tabular-nums">{l.qty}</span>
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      onClick={() =>
                        setLines((ls) =>
                          ls.map((x) => (x.key === l.key ? { ...x, qty: x.qty + 1 } : x)),
                        )
                      }
                      className="p-1 hover:text-primary active:scale-95 cursor-pointer text-muted-foreground"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>

                  <span className="w-16 text-right font-price text-xs font-bold tabular-nums text-foreground shrink-0">
                    {formatRs(l.unit * l.qty)}
                  </span>

                  <button
                    type="button"
                    aria-label="Remove item"
                    onClick={() => {
                      if (editingOrder && lines.length <= 1) {
                        toast.warning(
                          "Cannot remove the only item in the order. Please cancel the order if needed.",
                        );
                        return;
                      }
                      setLines((ls) => ls.filter((x) => x.key !== l.key));
                    }}
                    className="text-muted-foreground/60 hover:text-destructive p-1 cursor-pointer shrink-0 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))
            )}
          </ul>

          {/* Kitchen Note - Compact */}
          <div className="pt-0.5">
            <Input
              value={cust.instructions}
              onChange={(e) => setCust({ ...cust, instructions: e.target.value })}
              placeholder="Special instructions for kitchen..."
              maxLength={500}
              className="text-xs h-7.5 bg-surface/30 border-border/70 placeholder:text-muted-foreground/70"
            />
          </div>

          {/* Payment Method Selector Grid */}
          <div className="space-y-1 pt-1 border-t border-border/70">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Payment Method
            </span>
            <div className="grid grid-cols-4 gap-1">
              {methods.map((m) => (
                <button
                  key={m.v}
                  type="button"
                  onClick={() => setMethod(m.v)}
                  className={cn(
                    "rounded-lg border py-1 px-1 text-center text-xs font-semibold transition-all cursor-pointer flex flex-col items-center gap-0.5",
                    method === m.v
                      ? "border-primary/50 bg-primary/10 text-primary shadow-2xs ring-1 ring-primary/30 font-bold"
                      : "border-border/80 bg-surface/40 text-muted-foreground hover:text-foreground hover:bg-surface",
                  )}
                >
                  <m.icon className="h-3.5 w-3.5" />
                  <span className="text-[11px] truncate max-w-full">{m.l}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Paid Now / Balance Due Controls */}
          {editingOrder && alreadyPaid > 0 && alreadyPaid >= total ? (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-xs">
              <p className="font-bold text-emerald-700">✓ Order is fully paid and will auto-settle to {formatRs(total)}.</p>
            </div>
          ) : (
            <div className="rounded-xl border border-border/70 bg-surface/30 px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={paidNow}
                  onChange={(e) => setPaidNow(e.target.checked)}
                  className="h-3.5 w-3.5 accent-primary rounded cursor-pointer"
                />
                <span className="text-foreground">
                  {editingOrder && alreadyPaid > 0
                    ? `Collect balance (${formatRs(balanceDue)}) now`
                    : "Payment received now"}
                </span>
              </label>

              {paidNow && method === "cash" && (
                <div className="flex items-center gap-1.5">
                  <div className="relative w-24">
                    <span className="absolute left-1.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-muted-foreground">
                      Rs.
                    </span>
                    <Input
                      value={tendered}
                      onChange={(e) => setTendered(e.target.value.replace(/\D/g, ""))}
                      placeholder="Received"
                      inputMode="numeric"
                      className="pl-6 text-xs font-price font-bold h-6.5 bg-card px-1"
                    />
                  </div>
                  {change !== null && (
                    <span
                      className={cn(
                        "whitespace-nowrap text-[11px] font-bold font-price px-1.5 py-0.5 rounded border",
                        change < 0
                          ? "bg-destructive/10 text-destructive border-destructive/20"
                          : "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
                      )}
                    >
                      {change < 0 ? `Short: ${formatRs(Math.abs(change))}` : `Chg: ${formatRs(change)}`}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Discount Selector Controls */}
          <div className="rounded-xl border border-border/70 bg-surface/30 p-2 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span className="flex items-center gap-1 font-bold text-foreground">
                <Tag className="h-3 w-3 text-muted-foreground" /> Discount
              </span>
              {discountAmount > 0 && (
                <span className="text-emerald-600 font-bold font-price">- {formatRs(discountAmount)}</span>
              )}
            </div>
            <div className="grid grid-cols-5 gap-1">
              {([0, 5, 10, 15] as const).map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setDiscountPreset(pct)}
                  className={cn(
                    "rounded-md border py-0.5 text-center text-xs font-bold transition-all cursor-pointer",
                    discountPreset === pct
                      ? "border-primary/50 bg-primary/10 text-primary shadow-2xs font-bold"
                      : "border-border/70 bg-card text-muted-foreground hover:bg-surface",
                  )}
                >
                  {pct === 0 ? "None" : `${pct}%`}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setDiscountPreset("custom")}
                className={cn(
                  "rounded-md border py-0.5 text-center text-xs font-bold transition-all cursor-pointer",
                  discountPreset === "custom"
                    ? "border-primary/50 bg-primary/10 text-primary shadow-2xs font-bold"
                    : "border-border/70 bg-card text-muted-foreground hover:bg-surface",
                )}
              >
                Custom
              </button>
            </div>
            {discountPreset === "custom" && (
              <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                <div className="flex items-center gap-1">
                  <Input
                    value={customDiscount}
                    onChange={(e) => setCustomDiscount(e.target.value.replace(/\D/g, ""))}
                    placeholder={discountType === "percent" ? "% (e.g. 20)" : "Rs Amount"}
                    inputMode="numeric"
                    className="text-xs h-7 bg-card font-price font-bold"
                  />
                  <button
                    type="button"
                    onClick={() => setDiscountType(discountType === "percent" ? "fixed" : "percent")}
                    className="px-2 h-7 border rounded text-xs font-bold bg-card shrink-0 hover:bg-surface"
                  >
                    {discountType === "percent" ? "%" : "Rs"}
                  </button>
                </div>
                <Input
                  value={discountReason}
                  onChange={(e) => setDiscountReason(e.target.value)}
                  placeholder="Reason (optional)"
                  className="text-xs h-7 bg-card"
                />
              </div>
            )}
          </div>

          {/* Bill Breakdown (Subtotal, Discount, Delivery) */}
          <div className="rounded-xl bg-surface/30 border border-border/60 p-2 space-y-1 text-xs">
            <div className="flex justify-between text-muted-foreground">
              <span>Food Subtotal</span>
              <span className="font-price font-semibold tabular-nums text-foreground">{formatRs(subtotal)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-emerald-600 font-semibold">
                <span>Discount {discountPreset !== "custom" && discountPreset > 0 ? `(${discountPreset}%)` : ""}</span>
                <span className="font-price tabular-nums">- {formatRs(discountAmount)}</span>
              </div>
            )}
            {source === "phone" && type === "delivery" && (
              <div className="flex justify-between text-muted-foreground">
                <span>Delivery Charges</span>
                <span className="font-price font-semibold tabular-nums text-foreground">{formatRs(fee)}</span>
              </div>
            )}
            {editingOrder && alreadyPaid > 0 && balanceDue > 0 && (
              <div className="pt-1 mt-1 border-t border-border/40 space-y-0.5">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Previously Paid:</span>
                  <span className="font-semibold text-emerald-600 font-price">{formatRs(alreadyPaid)}</span>
                </div>
                <div className="flex justify-between text-xs font-bold text-amber-600">
                  <span>Balance Due:</span>
                  <span className="font-price">{formatRs(balanceDue)}</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Pinned Footer: Total & Save/Update Order Action (ALWAYS VISIBLE) */}
        <div className="shrink-0 pt-2 border-t border-border/80 bg-card space-y-1.5">
          <div className="flex items-baseline justify-between px-0.5">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block leading-none">
                Total Payable
              </span>
              <span className="text-xs font-bold text-foreground">
                {lines.length} {lines.length === 1 ? "item" : "items"}
              </span>
            </div>
            <div className="text-right">
              <span className="text-2xl font-black text-primary font-price tabular-nums tracking-tight">
                {formatRs(total)}
              </span>
            </div>
          </div>

          <Button
            size="lg"
            onClick={submit}
            disabled={
              busy ||
              !lines.length ||
              (paidNow && change !== null && change < 0) ||
              (!editingOrder && !hasActiveShift)
            }
            className={cn(
              "w-full h-11 text-sm font-extrabold uppercase tracking-wide text-primary-foreground shadow-sm cursor-pointer",
              !editingOrder && !hasActiveShift
                ? "bg-amber-600/70 hover:bg-amber-600 text-white cursor-not-allowed"
                : editingOrder
                  ? "bg-amber-600 hover:bg-amber-700 text-white"
                  : "bg-primary hover:bg-primary/90",
            )}
          >
            {busy ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : editingOrder ? (
              <Pencil className="mr-2 h-4 w-4" />
            ) : !hasActiveShift ? (
              <AlertTriangle className="mr-2 h-4 w-4" />
            ) : (
              <Receipt className="mr-2 h-4 w-4" />
            )}
            {!editingOrder && !hasActiveShift
              ? "Start Shift to Create Orders"
              : editingOrder
                ? "UPDATE ORDER"
                : "Save & Print Order"}
          </Button>
        </div>
      </aside>

      {/* Options Dialog for Pizza Variants and Modifiers */}
      <OptionsDialog product={picking} onClose={() => setPicking(null)} onAdd={onPicked} />

      {/* Deal Options Dialog for Flavours and Drinks */}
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

      {/* Reason Dialog for Sent-to-Kitchen Items */}
      <Dialog open={reasonDialogOpen} onOpenChange={setReasonDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display text-destructive">
              <AlertTriangle className="h-5 w-5" /> Reason Required for Kitchen
            </DialogTitle>
          </DialogHeader>
          <p className="text-xs text-muted-foreground">
            One or more items that were already sent to the kitchen have been removed or reduced. Please enter a reason for the kitchen staff before updating the order.
          </p>
          <Input
            value={voidReason}
            onChange={(e) => setVoidReason(e.target.value)}
            placeholder="e.g. Customer cancelled item, Mistaken punch..."
            maxLength={200}
            className="text-xs"
          />
          <DialogFooter className="gap-2">
            <Button variant="outline" size="sm" onClick={() => setReasonDialogOpen(false)}>
              Back to editing
            </Button>
            <Button
              size="sm"
              disabled={voidReason.trim().length < 3 || busy}
              onClick={() => {
                setReasonDialogOpen(false);
                submit();
              }}
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold"
            >
              Confirm & Update Order
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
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
  const img = imageFor(product.image_url, categorySlug, product.name);
  const minPrice = product.variants.length
    ? Math.min(...product.variants.map((v) => v.price))
    : product.base_price;
  const hasOptions = product.variants.length > 0 || product.modifiers.length > 0;

  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative flex min-h-[210px] w-full flex-col justify-between overflow-hidden rounded-2xl border border-border/80 bg-card p-2 sm:p-2.5 text-left transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md hover:border-primary/50 active:scale-[0.98] cursor-pointer"
    >
      <div className="w-full">
        {/* Compact Food Image Container */}
        <div className="relative h-24 sm:h-26 w-full shrink-0 overflow-hidden rounded-xl bg-surface/60 flex items-center justify-center p-1.5">
          <img
            src={img}
            alt={product.name}
            loading="lazy"
            className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-105 drop-shadow-xs"
          />
          {hasOptions && (
            <span className="absolute bottom-1.5 right-1.5 rounded-md bg-black/80 px-1.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs">
              {product.variants.length > 0 ? `${product.variants.length} Sizes` : "Options"}
            </span>
          )}
        </div>

        {/* Product Details */}
        <div className="pt-2">
          <p className="font-heading text-xs sm:text-[13px] font-bold uppercase tracking-tight text-foreground line-clamp-2 leading-tight group-hover:text-primary transition-colors">
            {product.name}
          </p>
          {product.description && (
            <p className="mt-0.5 text-[11px] text-muted-foreground line-clamp-1">
              {product.description}
            </p>
          )}
        </div>
      </div>

      {/* Pricing & Add Action */}
      <div className="mt-2 flex shrink-0 items-center justify-between border-t border-border/50 pt-1.5 w-full">
        <span className="font-price text-xs sm:text-sm font-extrabold text-primary">
          {product.variants.length
            ? `from ${formatRs(minPrice ?? 0)}`
            : minPrice != null
              ? formatRs(minPrice)
              : "—"}
        </span>
        <span className="flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-lg bg-primary/10 text-primary group-hover:bg-primary group-hover:text-white transition-all shadow-2xs font-bold shrink-0">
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
  const img = dealImage(deal.image_url, deal.name, deal.description);

  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative flex min-h-[210px] w-full flex-col justify-between overflow-hidden rounded-2xl border border-border/80 bg-card p-2 sm:p-2.5 text-left transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md hover:border-primary/50 active:scale-[0.98] cursor-pointer"
    >
      <div className="w-full">
        {/* Deal Image Vessel with Special Deal Ribbon */}
        <div className="relative h-24 sm:h-26 w-full shrink-0 overflow-hidden rounded-xl bg-surface/60 flex items-center justify-center p-1.5">
          <img
            src={img}
            alt={deal.name}
            loading="lazy"
            className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-105 drop-shadow-xs"
          />
          <span className="absolute top-1.5 left-1.5 rounded-md bg-primary px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white shadow-2xs">
            DEAL
          </span>
        </div>

        {/* Deal Details */}
        <div className="pt-2">
          <p className="font-heading text-xs sm:text-[13px] font-bold uppercase tracking-tight text-foreground line-clamp-1 leading-tight group-hover:text-primary transition-colors">
            {deal.name}
          </p>
          {deal.description && (
            <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2 leading-tight">
              {deal.description}
            </p>
          )}
        </div>
      </div>

      {/* Pricing & Add Action */}
      <div className="mt-2 flex shrink-0 items-center justify-between border-t border-border/50 pt-1.5 w-full">
        <span className="font-price text-xs sm:text-sm font-extrabold text-primary">
          {formatRs(deal.price)}
        </span>
        <span className="flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-lg bg-primary/10 text-primary group-hover:bg-primary group-hover:text-white transition-all shadow-2xs font-bold shrink-0">
          <Plus className="h-3.5 w-3.5" />
        </span>
      </div>
    </button>
  );
}
