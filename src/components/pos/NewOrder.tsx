import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Loader2,
  Minus,
  Plus,
  Search,
  Trash2,
  X,
  User,
  ShoppingBag,
  CreditCard,
  Banknote,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  AlertTriangle,
  Printer,
  ArrowRight,
  Pencil,
  Truck,
  Hash,
  MapPin,
  Bike,
} from "lucide-react";
import { toast } from "sonner";
import { fetchOrderByNumber, printOrder, printVoidKot } from "@/lib/print";
import { ridersQuery } from "@/lib/riders";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  dealsQuery,
  formatRs,
  menuQuery,
  orderedCategories,
  type Deal,
  type Product,
} from "@/lib/menu";
import { imageFor, dealImage, cardImage } from "@/lib/images";
import type { PosLine, QueueOrder } from "@/lib/pos";
import { cn } from "@/lib/utils";
import { isPkMobile, normalizePkMobile } from "@/lib/phone";
import { OptionsDialog } from "./OptionsDialog";
import { PosDealCard, PosProductCard } from "./PosCatalogCards";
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

function getCatEmoji(id: string, name: string): string {
  if (id === "all") return "🍽️";
  if (id === "deals" || name.toLowerCase().includes("deal")) return "🔥";
  const n = name.toLowerCase();
  if (n.includes("pizza") || n.includes("pan") || n.includes("crust") || n.includes("edge")) return "🍕";
  if (n.includes("burger")) return "🍔";
  if (n.includes("chicken") || n.includes("wing")) return "🍗";
  if (n.includes("pasta")) return "🍝";
  if (n.includes("shawarma") || n.includes("wrap")) return "🌯";
  if (n.includes("sandwich")) return "🥪";
  if (n.includes("side") || n.includes("fries")) return "🍟";
  if (n.includes("drink") || n.includes("beverage") || n.includes("cold")) return "🥤";
  if (n.includes("hot") || n.includes("tea") || n.includes("coffee")) return "☕";
  if (n.includes("dessert") || n.includes("sweet")) return "🍰";
  return "🍴";
}

export function NewOrder({
  cashierEmail = "",
  editingOrder,
  initialTableNo = "",
  onCancelEdit,
  onOrderUpdated,
}: {
  cashierEmail?: string;
  editingOrder?: QueueOrder | null;
  initialTableNo?: string;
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
  const [tableNo, setTableNo] = useState(initialTableNo || "");
  const [deliveryFormOpen, setDeliveryFormOpen] = useState(true);

  useEffect(() => {
    if (initialTableNo) {
      setSource("walk_in");
      setType("collection");
      setTableNo(initialTableNo);
    }
  }, [initialTableNo]);

  const [discountType, setDiscountType] = useState<"percent" | "fixed">("percent");
  const [discountPreset, setDiscountPreset] = useState<number | "custom">(0);
  const [customDiscount, setCustomDiscount] = useState("");
  const [discountReason, setDiscountReason] = useState("");
  const [method, setMethod] = useState<Method>("cash");
  const [paidNow, setPaidNow] = useState(true);
  const [tendered, setTendered] = useState("");
  const [feeInput, setFeeInput] = useState("");
  const [riderId, setRiderId] = useState("");
  const [riderName, setRiderName] = useState("");
  const [busy, setBusy] = useState(false);
  const [lookup, setLookup] = useState<string | null>(null);
  const [reasonDialogOpen, setReasonDialogOpen] = useState(false);
  const [voidReason, setVoidReason] = useState("");
  const [shiftDialogOpen, setShiftDialogOpen] = useState(false);

  const shiftQ = useQuery(currentShiftQuery());
  const ridersQ = useQuery(ridersQuery);
  const activeRiders = useMemo(
    () => (ridersQ.data ?? []).filter((r) => r.is_active),
    [ridersQ.data],
  );
  const hasActiveShift = !!shiftQ.data;
  const idem = useRef(crypto.randomUUID());
  const catsRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const submitRef = useRef<() => void>(() => {});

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
    setRiderId(editingOrder.rider_id || "");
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
    setPaidNow(paidSum > 0 || source === "walk_in");
    setTendered("");

    const mappedLines: PosLine[] = (editingOrder.order_items || []).map((it) => {
      const isDeal =
        !!it.deal_id || (!it.product_id && (deals || []).some((d) => d.name === it.item_name));
      const matchedProduct = (menu?.products || []).find(
        (p) => p.id === it.product_id || p.name === it.item_name,
      );
      const matchedDeal = (deals || []).find((d) => d.id === it.deal_id || d.name === it.item_name);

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
        (it.order_item_modifiers || [])
          .map((m) => m.name)
          .filter(Boolean)
          .join(" · ");

      const key =
        it.id ||
        [
          isDeal ? "deal" : "product",
          (isDeal ? matchedDeal?.id || it.deal_id : matchedProduct?.id || it.product_id) ||
            it.item_name,
          variantId || "",
          [...optionIds].sort().join(","),
        ].join("|");

      return {
        key,
        kind: isDeal ? "deal" : "product",
        id: (isDeal ? matchedDeal?.id || it.deal_id : matchedProduct?.id || it.product_id) || "",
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
      catsRef.current.scrollBy({ left: dir === "left" ? -240 : 240, behavior: "smooth" });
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

  const alreadyPaid = editingOrder
    ? (editingOrder.payments || [])
        .filter((p) => p.status === "paid")
        .reduce((sum, p) => sum + p.amount, 0)
    : 0;
  const balanceDue = Math.max(0, total - alreadyPaid);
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
    const slots = getDealConfigurableSlots(d, menu?.products, menu?.categories);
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
    const phone = normalizePkMobile(cust.phone);
    if (!isPkMobile(phone)) {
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
    setLookup(`Returning: ${data.full_name}`);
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
    setRiderId("");
    setRiderName("");
    setLookup(null);
    setPaidNow(source === "walk_in");
    idem.current = crypto.randomUUID();
  };

  const submit = async () => {
    if (!lines.length || busy) return;

    if (editingOrder) {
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
          rider_id: type === "delivery" && riderId ? riderId : null,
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
        void_items?: Array<{
          item_name: string;
          variant_name: string | null;
          void_qty: number;
          reason: string;
        }>;
      };

      if (res.excess_paid > 0) {
        toast.warning(
          `Order #${res.order_number} total updated to ${formatRs(res.new_total)}. Excess received: ${formatRs(res.excess_paid)}.`,
          { duration: 8000 },
        );
      } else if (res.balance_due > 0) {
        toast.info(
          `Order #${res.order_number} updated to ${formatRs(res.new_total)}. Balance due: ${formatRs(res.balance_due)}.`,
        );
      } else {
        toast.success(`Order #${res.order_number} updated — ${formatRs(res.new_total)}`);
      }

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
        rider_id: type === "delivery" && riderId ? riderId : null,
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

    fetchOrderByNumber(r.order_number)
      .then((o) => printOrder(o, "both"))
      .catch((e: Error) => {
        console.error("Auto-print failed:", e);
      });
  };

  submitRef.current = submit;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        submitRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const cats = [
    { id: "all", name: "All" },
    { id: "deals", name: "Deals" },
    ...(menu ? orderedCategories(menu.categories, menu.products) : []),
  ];

  const cashierDisplayName = cashierEmail ? cashierEmail.split("@")[0] : "Cashier Staff";

  return (
    <div className="flex flex-col h-full min-h-0 min-w-0 gap-2.5 font-sans">
      {/* =========================================================================
          TOP HEADER BAR (Avatar Profile, Wide Search Pill & Shift Button)
          ========================================================================= */}
      <header className="shrink-0 flex items-center justify-between gap-2.5 min-w-0">
        {/* Cashier Profile Pill */}
        <div className="flex items-center gap-2 rounded-2xl bg-card border border-border px-3 py-1.5 shrink-0 shadow-2xs">
          <div className="relative flex h-8 w-8 items-center justify-center rounded-xl bg-primary-soft text-primary-text overflow-hidden shrink-0">
            <User className="h-4 w-4" />
          </div>
          <div className="min-w-0 pr-1">
            <p className="font-heading font-bold text-xs text-foreground capitalize truncate leading-tight">
              {cashierDisplayName}
            </p>
            <div className="flex items-center gap-1 mt-0.5">
              {hasActiveShift ? (
                <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Shift Active
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setShiftDialogOpen(true)}
                  className="flex items-center gap-1 text-[10px] font-bold text-amber-700 hover:underline cursor-pointer"
                >
                  <AlertTriangle className="h-2.5 w-2.5" />
                  Start Shift
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Center: Wide Search Pill */}
        <div className="relative flex-1 min-w-0 max-w-2xl">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            ref={searchRef}
            placeholder="Search food by name, categories or SKU..."
            className="h-10 sm:h-11 pl-10 pr-9 text-xs sm:text-sm rounded-2xl bg-card border-border text-foreground placeholder:text-muted-foreground focus-visible:ring-primary focus-visible:border-primary shadow-2xs w-full"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-6 w-6 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Right: Filter / Shift Button */}
        <div className="flex items-center gap-2 shrink-0">
          <ShiftButton isOpen={shiftDialogOpen} onOpenChange={setShiftDialogOpen} />
        </div>
      </header>

      {/* Editing Order Alert Banner */}
      {editingOrder && (
        <div className="shrink-0 flex items-center justify-between rounded-2xl bg-amber-500/15 border border-amber-500/30 px-3.5 py-2 text-amber-900 shadow-2xs">
          <div className="flex items-center gap-2">
            <Pencil className="h-4 w-4 text-amber-700" />
            <span className="text-xs font-bold">
              Editing Order #{editingOrder.order_number} — Modify items and click Update.
            </span>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onCancelEdit}
            className="h-7 text-xs border-amber-500/40 text-amber-900 hover:bg-amber-500/20"
          >
            Cancel
          </Button>
        </div>
      )}

      {/* =========================================================================
          MAIN WORKSPACE GRID: CATALOG (LEFT) & COMPACT PINNED CART (RIGHT)
          ========================================================================= */}
      <div className="grid flex-1 h-full min-h-0 min-w-0 grid-cols-1 md:grid-cols-[minmax(0,1fr)_340px] lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_380px] gap-2.5 items-stretch">
        {/* =========================================================================
            LEFT COLUMN: CATEGORY PILLS & PRODUCT CARDS GRID
            ========================================================================= */}
        <section className="flex h-full min-h-0 min-w-0 flex-col gap-2.5">
          {/* Horizontal Category Chips */}
          {!search && (
            <div className="shrink-0 relative flex items-center min-w-0 w-full">
              <button
                type="button"
                onClick={() => scrollCats("left")}
                className="hidden sm:flex h-9 w-7 items-center justify-center rounded-xl bg-card border border-border text-muted-foreground hover:text-foreground mr-1 shrink-0 cursor-pointer shadow-2xs"
                aria-label="Scroll left"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div
                ref={catsRef}
                className="flex items-center gap-1.5 overflow-x-auto pb-1 min-w-0 w-full scroll-smooth no-scrollbar"
              >
                {cats.map((c) => {
                  const emoji = getCatEmoji(c.id, c.name);
                  const isSelected = cat === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCat(c.id)}
                      className={cn(
                        "inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 text-xs font-bold transition-all cursor-pointer border shrink-0",
                        isSelected
                          ? "border-primary-cta bg-primary-cta text-white shadow-xs font-black"
                          : "border-border bg-card text-muted-foreground hover:text-foreground hover:bg-surface shadow-2xs",
                      )}
                    >
                      <span className="text-xs">{emoji}</span>
                      <span>{c.name}</span>
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => scrollCats("right")}
                className="hidden sm:flex h-9 w-7 items-center justify-center rounded-xl bg-card border border-border text-muted-foreground hover:text-foreground ml-1 shrink-0 cursor-pointer shadow-2xs"
                aria-label="Scroll right"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Search Result Banner */}
          {search && (
            <div className="shrink-0 flex items-center justify-between rounded-xl bg-primary-soft border border-primary/30 px-3 py-1.5 text-xs text-primary-text">
              <span>
                Search results for &ldquo;<strong>{search}</strong>&rdquo; ({shown.length} items)
              </span>
              <button
                type="button"
                onClick={() => setSearch("")}
                className="text-xs font-bold hover:underline cursor-pointer"
              >
                Clear
              </button>
            </div>
          )}

          {/* Catalog Cards Grid */}
          <div className="grid min-h-0 min-w-0 flex-1 grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-4 content-start auto-rows-max gap-2.5 overflow-y-auto overscroll-contain pr-1 pb-4">
            {!search && cat === "deals" ? (
              deals.length === 0 ? (
                <div className="col-span-full py-12 text-center text-sm text-muted-foreground">
                  No deals currently available.
                </div>
              ) : (
                deals.map((d) => <PosDealCard key={d.id} deal={d} onClick={() => tapDeal(d)} />)
              )
            ) : shown.length === 0 ? (
              <div className="col-span-full py-12 text-center text-sm text-muted-foreground">
                No products found matching &ldquo;{search}&rdquo;.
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

        {/* =========================================================================
            RIGHT COLUMN: ORDER & CHECKOUT PANEL WITH PINNED FOOTER (NEVER CUT OFF)
            ========================================================================= */}
        <aside
          aria-label="Current Order"
          className="flex h-full min-h-0 min-w-0 flex-col rounded-2xl border border-border bg-card shadow-sm overflow-hidden"
        >
          {/* ZONE 1: TOP & SCROLLABLE CONTENT (Fulfillment Switcher + Compact Form + Items List) */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 space-y-2.5">
            {/* Fulfillment Segmented Control */}
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-surface p-1 border border-border/80">
              <button
                type="button"
                onClick={() => {
                  setSource("walk_in");
                  setType("collection");
                  setTableNo("");
                  setPaidNow(true);
                }}
                className={cn(
                  "flex h-8 items-center justify-center rounded-lg text-xs font-bold transition-all cursor-pointer",
                  source === "walk_in" && !tableNo
                    ? "bg-card text-foreground shadow-2xs font-black border border-border"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Take away
              </button>
              <button
                type="button"
                onClick={() => {
                  setSource("walk_in");
                  setType("collection");
                  if (!tableNo) setTableNo("1");
                  setPaidNow(true);
                }}
                className={cn(
                  "flex h-8 items-center justify-center rounded-lg text-xs font-bold transition-all cursor-pointer",
                  source === "walk_in" && tableNo
                    ? "bg-card text-foreground shadow-2xs font-black border border-border"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Dine in
              </button>
              <button
                type="button"
                onClick={() => {
                  setSource("phone");
                  setType("delivery");
                  setPaidNow(false);
                }}
                className={cn(
                  "flex h-8 items-center justify-center rounded-lg text-xs font-bold transition-all cursor-pointer",
                  source === "phone" && type === "delivery"
                    ? "bg-card text-foreground shadow-2xs font-black border border-border"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Delivery
              </button>
            </div>

            {/* Context Inputs: Dine-in Table (Compact 1-line) */}
            {source === "walk_in" && tableNo && (
              <div className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-surface/70 border border-border">
                <span className="text-[11px] text-muted-foreground font-semibold flex items-center gap-1">
                  <Hash className="h-3 w-3 text-primary-cta" /> Table / Token:
                </span>
                <Input
                  value={tableNo}
                  onChange={(e) => setTableNo(e.target.value)}
                  placeholder="e.g. 4"
                  className="h-7 text-xs bg-card border-border text-foreground font-bold w-20 text-center rounded-md"
                />
              </div>
            )}

            {/* Context Inputs: Delivery Details (Sleek, Collapsible Strip) */}
            {source === "phone" && type === "delivery" && (
              <div className="rounded-xl bg-surface/60 border border-border text-xs overflow-hidden">
                <div
                  onClick={() => setDeliveryFormOpen((v) => !v)}
                  className="flex items-center justify-between px-2.5 py-1.5 cursor-pointer hover:bg-surface transition-colors"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Truck className="h-3.5 w-3.5 text-primary-cta shrink-0" />
                    <span className="font-bold text-foreground truncate text-[11px]">
                      {cust.phone
                        ? `${cust.phone}${cust.full_name ? ` · ${cust.full_name}` : ""}`
                        : "Enter Delivery Address"}
                    </span>
                    {fee > 0 && (
                      <span className="text-[10px] font-bold text-primary-text bg-primary-soft px-1.5 py-0.5 rounded">
                        +Rs. {fee}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-0.5 text-[10px] font-bold text-primary-cta">
                    <span>{deliveryFormOpen ? "Hide" : "Edit"}</span>
                    <ChevronDown
                      className={cn(
                        "h-3 w-3 transition-transform",
                        deliveryFormOpen && "rotate-180",
                      )}
                    />
                  </div>
                </div>

                {deliveryFormOpen && (
                  <div className="p-2 pt-1 border-t border-border/60 space-y-1.5">
                    <div className="flex gap-1.5">
                      <Input
                        value={cust.phone}
                        onChange={(e) => setCust({ ...cust, phone: e.target.value })}
                        placeholder="Phone 03XX-XXXXXXX"
                        inputMode="tel"
                        className="h-7 text-xs bg-card border-border text-foreground flex-1 rounded-md"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={findCustomer}
                        className="h-7 px-2 text-xs font-bold border-border bg-card text-foreground hover:bg-surface"
                      >
                        Find
                      </Button>
                    </div>
                    {lookup && (
                      <p className="text-[10px] text-primary-text font-medium truncate">{lookup}</p>
                    )}
                    <Input
                      value={cust.full_name}
                      onChange={(e) => setCust({ ...cust, full_name: e.target.value })}
                      placeholder="Customer name"
                      className="h-7 text-xs bg-card border-border text-foreground rounded-md"
                    />
                    <Textarea
                      value={cust.address}
                      onChange={(e) => setCust({ ...cust, address: e.target.value })}
                      placeholder="Delivery address & landmark..."
                      rows={2}
                      className="text-xs bg-card border-border text-foreground resize-none rounded-md py-1 min-h-[40px]"
                    />
                    <div className="grid grid-cols-2 gap-1.5">
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] text-muted-foreground">Fee:</span>
                        <Input
                          value={feeInput}
                          onChange={(e) =>
                            setFeeInput(e.target.value.replace(/\D/g, "").slice(0, 5))
                          }
                          placeholder="Rs. 0"
                          className="h-7 text-xs bg-card border-border text-foreground font-bold rounded-md"
                        />
                      </div>
                      <select
                        aria-label="Select rider"
                        value={riderId || (riderName ? "__custom__" : "")}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (!val) {
                            setRiderId("");
                            setRiderName("");
                            return;
                          }
                          if (val === "__custom__") return;
                          const found = activeRiders.find((r) => r.id === val);
                          setRiderId(val);
                          setRiderName(found?.name ?? "");
                        }}
                        className="h-7 w-full rounded-md border border-border bg-card px-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                      >
                        <option value="">Unassigned (Rider)</option>
                        {activeRiders.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                        {riderName && !activeRiders.some((r) => r.id === riderId) && (
                          <option value={riderId || "__custom__"}>{riderName}</option>
                        )}
                      </select>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Items Header */}
            <div className="flex items-center justify-between pb-1.5 border-b border-border/70 pt-0.5">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-foreground tracking-tight">Items</span>
                <span className="rounded-full bg-primary-soft px-1.5 py-0.2 text-[10px] font-black text-primary-text">
                  {totalItemsCount}
                </span>
              </div>
              {lines.length > 0 && (
                <button
                  type="button"
                  onClick={reset}
                  className="text-[11px] font-semibold text-destructive hover:underline flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Clear All</span>
                </button>
              )}
            </div>

            {/* Scrollable Items List */}
            <ul className="divide-y divide-border/60 pr-0.5">
              {lines.length === 0 ? (
                <li className="py-8 text-center text-xs text-muted-foreground">
                  <ShoppingBag className="mx-auto h-7 w-7 text-muted-foreground/30 mb-1" />
                  <p className="font-semibold text-foreground/80">Cart is empty</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    Tap any item from catalog to add
                  </p>
                </li>
              ) : (
                lines.map((l) => {
                  const lineImg =
                    l.kind === "deal"
                      ? dealImage(
                          deals.find((d) => d.id === l.id || d.name === l.name)?.image_url,
                          l.name,
                          l.detail,
                        )
                      : imageFor(
                          menu?.products.find((p) => p.id === l.id || p.name === l.name)?.image_url,
                          menu?.categories.find(
                            (c) =>
                              c.id ===
                              menu?.products.find((p) => p.id === l.id || p.name === l.name)
                                ?.category_id,
                          )?.slug,
                          l.name,
                        );

                  return (
                    <li key={l.key} className="flex items-center gap-2 py-2 group">
                      {/* Food Thumbnail */}
                      <div className="h-10 w-10 rounded-lg bg-surface/60 overflow-hidden shrink-0 border border-border/60">
                        <img
                          src={cardImage(lineImg)}
                          alt={l.name}
                          className="h-full w-full object-contain p-0.5"
                        />
                      </div>

                      {/* Item Details */}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-foreground leading-tight truncate">
                          {l.name}
                        </p>
                        {l.detail && (
                          <p className="text-[10px] text-muted-foreground leading-tight truncate mt-0.5">
                            {l.detail}
                          </p>
                        )}
                        <span className="text-xs font-price font-extrabold text-primary-text mt-0.5 inline-block">
                          {formatRs(l.unit)}
                        </span>
                      </div>

                      {/* Quantity Stepper (Image 1 Style: Orange Plus) */}
                      <div className="flex items-center rounded-lg border border-border bg-surface p-0.5 shrink-0">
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
                          className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:text-foreground hover:bg-card transition-colors cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-5 text-center text-xs font-bold tabular-nums text-foreground">
                          {l.qty}
                        </span>
                        <button
                          type="button"
                          aria-label="Increase quantity"
                          onClick={() =>
                            setLines((ls) =>
                              ls.map((x) => (x.key === l.key ? { ...x, qty: x.qty + 1 } : x)),
                            )
                          }
                          className="flex h-6 w-6 items-center justify-center rounded bg-primary-cta text-white hover:bg-primary-cta-hover transition-colors cursor-pointer shadow-xs"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>

                      {/* Delete Item */}
                      <button
                        type="button"
                        aria-label="Remove item"
                        onClick={() => {
                          if (editingOrder && lines.length <= 1) {
                            toast.warning("Cannot remove the only item in the order.");
                            return;
                          }
                          setLines((ls) => ls.filter((x) => x.key !== l.key));
                        }}
                        className="flex h-7 w-7 items-center justify-center rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer shrink-0 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  );
                })
              )}
            </ul>

            {/* Quick Payment Methods Grid */}
            <div className="pt-2 border-t border-border/70 space-y-1.5">
              <div className="grid grid-cols-4 gap-1">
                {methods.map((m) => (
                  <button
                    key={m.v}
                    type="button"
                    onClick={() => setMethod(m.v)}
                    className={cn(
                      "h-7 rounded-lg border text-center text-[10px] font-bold transition-all cursor-pointer flex items-center justify-center gap-1",
                      method === m.v
                        ? "border-primary bg-primary-soft text-primary-text shadow-2xs font-black"
                        : "border-border bg-surface/50 text-muted-foreground hover:text-foreground hover:bg-surface",
                    )}
                  >
                    <span>{m.l}</span>
                  </button>
                ))}
              </div>

              {/* Tendered Cash Inline Row */}
              {method === "cash" && (
                <div className="flex items-center justify-between gap-1.5 pt-0.5">
                  <div className="flex items-center gap-1 flex-1">
                    <span className="text-[10px] text-muted-foreground shrink-0">Tendered:</span>
                    <Input
                      value={tendered}
                      onChange={(e) => setTendered(e.target.value.replace(/\D/g, ""))}
                      placeholder="Received Rs."
                      inputMode="numeric"
                      className="h-6 text-xs bg-card border-border text-foreground font-bold rounded px-1.5 flex-1"
                    />
                  </div>
                  {change !== null && (
                    <span
                      className={cn(
                        "text-[10px] font-bold font-price px-1.5 py-0.5 rounded border shrink-0",
                        change < 0
                          ? "bg-destructive/10 text-destructive border-destructive/20"
                          : "bg-emerald-500/10 text-emerald-700 border-emerald-500/20",
                      )}
                    >
                      {change < 0
                        ? `Short: ${formatRs(Math.abs(change))}`
                        : `Chg: ${formatRs(change)}`}
                    </span>
                  )}
                </div>
              )}

              {/* Discount Selector Row */}
              <div className="flex items-center justify-between gap-1 pt-0.5">
                <span className="text-[10px] text-muted-foreground font-semibold">Discount:</span>
                <div className="flex items-center gap-1">
                  {([0, 5, 10, 15] as const).map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setDiscountPreset(pct)}
                      className={cn(
                        "h-6 px-1.5 rounded border text-[10px] font-bold transition-all cursor-pointer",
                        discountPreset === pct
                          ? "border-primary-cta bg-primary-cta text-white"
                          : "border-border bg-surface text-muted-foreground hover:bg-surface/80",
                      )}
                    >
                      {pct === 0 ? "0%" : `${pct}%`}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setDiscountPreset("custom")}
                    className={cn(
                      "h-6 px-1.5 rounded border text-[10px] font-bold transition-all cursor-pointer",
                      discountPreset === "custom"
                        ? "border-primary-cta bg-primary-cta text-white"
                        : "border-border bg-surface text-muted-foreground hover:bg-surface/80",
                    )}
                  >
                    Custom
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* =========================================================================
              ZONE 2: PERMANENTLY PINNED BOTTOM CHECKOUT BAR (NEVER CUT OFF)
              ========================================================================= */}
          <div className="shrink-0 border-t border-border bg-card p-3 space-y-2 shadow-lg z-10">
            {/* Bill Summary Row */}
            <div className="flex items-baseline justify-between text-xs">
              <div className="flex items-center gap-2 text-muted-foreground text-[11px]">
                <span>Food: {formatRs(subtotal)}</span>
                {fee > 0 && <span>· Del: {formatRs(fee)}</span>}
                {discountAmount > 0 && (
                  <span className="text-emerald-700 font-semibold">
                    · Disc: -{formatRs(discountAmount)}
                  </span>
                )}
              </div>
              <div className="text-right flex items-baseline gap-1.5">
                <span className="text-xs font-bold text-muted-foreground uppercase">Total:</span>
                <span className="text-xl font-black font-price text-foreground tabular-nums tracking-tight">
                  {formatRs(total)}
                </span>
              </div>
            </div>

            {/* Bottom Actions: Print Receipt & Proceed Buttons */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  toast.info("Receipt printer ready");
                }}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-surface hover:bg-surface/80 text-foreground text-xs font-bold transition-all cursor-pointer border border-border"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print Receipt</span>
              </button>
              <button
                type="button"
                onClick={submit}
                disabled={
                  busy ||
                  !lines.length ||
                  (paidNow && change !== null && change < 0) ||
                  (!editingOrder && !hasActiveShift)
                }
                className={cn(
                  "flex h-10 items-center justify-center gap-1.5 rounded-xl text-xs font-black transition-all cursor-pointer shadow-xs",
                  !editingOrder && !hasActiveShift
                    ? "bg-amber-600/70 text-white cursor-not-allowed"
                    : editingOrder
                      ? "bg-amber-600 hover:bg-amber-700 text-white"
                      : "bg-primary-cta hover:bg-primary-cta-hover text-white",
                )}
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <span>{editingOrder ? "UPDATE ORDER" : "Proceed"}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
            </div>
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
          categories={menu?.categories}
          preselectAll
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
          <DialogContent className="max-w-md bg-card border-border text-foreground">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 font-display text-destructive">
                <AlertTriangle className="h-5 w-5" /> Reason Required for Kitchen
              </DialogTitle>
            </DialogHeader>
            <p className="text-xs text-muted-foreground">
              One or more items that were already sent to the kitchen have been removed or reduced.
              Please enter a reason for the kitchen staff before updating the order.
            </p>
            <Input
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
              placeholder="e.g. Customer cancelled item, Mistaken punch..."
              maxLength={200}
              className="text-xs bg-surface border-border text-foreground"
            />
            <DialogFooter className="gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setReasonDialogOpen(false)}
                className="border-border text-foreground hover:bg-surface"
              >
                Back to editing
              </Button>
              <Button
                size="sm"
                disabled={voidReason.trim().length < 3 || busy}
                onClick={() => {
                  setReasonDialogOpen(false);
                  submit();
                }}
                className="bg-primary-cta hover:bg-primary-cta-hover text-white font-bold"
              >
                Confirm & Update
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
