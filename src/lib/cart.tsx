import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { dealsQuery, menuQuery, type Deal, type Product } from "@/lib/menu";

export type CartLine = {
  key: string;
  kind: "product" | "deal";
  id: string;
  variantId?: string | undefined;
  optionIds: string[];
  name: string;
  variantName?: string | undefined;
  optionNames: string[];
  unitPrice: number; // display only — the server recalculates every price
  quantity: number;
  image: string;
};

type CartCtx = {
  lines: CartLine[];
  count: number;
  subtotal: number;
  open: boolean;
  /** False until the saved cart has been read from this device (avoids an "empty cart" flash). */
  loaded: boolean;
  orderType: "delivery" | "collection";
  setOrderType: (t: "delivery" | "collection") => void;
  setOpen: (v: boolean) => void;
  add: (line: Omit<CartLine, "key" | "quantity">, qty?: number) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  /** Polite screen-reader message for the latest add ("Zinger Burger added to cart"). */
  announcement: string;
};

const Ctx = createContext<CartCtx | null>(null);
const STORAGE = "yumbox-cart-v1";
const TYPE_STORAGE = "yumbox-order-type-v1";
export const MAX_LINE_QTY = 50;

/**
 * Identity of a cart line. Two adds merge only when they are the same item with the same
 * choices. Deals carry their flavour/drink choices as names (not option ids), so the names
 * and the variant summary are part of the key; otherwise different deal selections would
 * collapse into one line and the kitchen would get the wrong food.
 */
export function cartLineKey(
  line: Pick<CartLine, "kind" | "id" | "variantId" | "variantName" | "optionIds" | "optionNames">,
): string {
  const ids = [...line.optionIds].sort().join(",");
  const names = [...line.optionNames].sort().join(",");
  return [
    line.kind,
    line.id,
    line.variantId ?? "",
    ids,
    line.kind === "deal" ? names : "",
    line.kind === "deal" ? (line.variantName ?? "") : "",
  ].join("|");
}

/** Re-keys saved lines (older carts used a key without deal choices) and merges true duplicates. */
export function normalizeLines(raw: unknown): CartLine[] {
  if (!Array.isArray(raw)) return [];
  const out: CartLine[] = [];
  for (const r of raw as CartLine[]) {
    if (!r || typeof r.id !== "string" || typeof r.quantity !== "number") continue;
    const line: CartLine = {
      ...r,
      optionIds: Array.isArray(r.optionIds) ? r.optionIds : [],
      optionNames: Array.isArray(r.optionNames) ? r.optionNames : [],
    };
    line.key = cartLineKey(line);
    const ex = out.find((l) => l.key === line.key);
    if (ex) ex.quantity = Math.min(MAX_LINE_QTY, ex.quantity + line.quantity);
    else out.push(line);
  }
  return out;
}

/** Current menu price for a saved line, or null when the item is not on the live menu. */
export function currentUnitPrice(
  line: CartLine,
  products: Product[],
  deals: Deal[],
): number | null {
  if (line.kind === "deal") return deals.find((d) => d.id === line.id)?.price ?? null;
  const p = products.find((x) => x.id === line.id);
  if (!p) return null;
  const v = line.variantId ? p.variants.find((x) => x.id === line.variantId) : undefined;
  if (line.variantId && !v) return null;
  const base = v?.price ?? p.base_price;
  if (base == null) return null;
  const opts = p.modifiers.flatMap((m) => m.options).filter((o) => line.optionIds.includes(o.id));
  if (opts.length !== line.optionIds.length) return null;
  return base + opts.reduce((s, o) => s + o.price, 0);
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [open, setOpen] = useState(false);
  const [orderType, setOrderTypeState] = useState<"delivery" | "collection">("delivery");
  const [loaded, setLoaded] = useState(false);
  const [repriced, setRepriced] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE);
      if (raw) setLines(normalizeLines(JSON.parse(raw)));
      const savedType = localStorage.getItem(TYPE_STORAGE);
      if (savedType === "delivery" || savedType === "collection") setOrderTypeState(savedType);
    } catch {
      /* ignore corrupt storage */
    }
    setLoaded(true);
  }, []);

  // A saved cart can be days old. Refresh its display prices from the live menu once, so the
  // cart and checkout never show a stale price (the server always charges the current one).
  const needsMenu = loaded && !repriced && lines.length > 0;
  const menu = useQuery({ ...menuQuery, enabled: needsMenu });
  const deals = useQuery({ ...dealsQuery, enabled: needsMenu });
  useEffect(() => {
    if (!needsMenu || !menu.data || !deals.data) return;
    let changed = 0;
    const next = lines.map((l) => {
      const price = currentUnitPrice(l, menu.data.products, deals.data);
      if (price == null || price === l.unitPrice) return l;
      changed++;
      return { ...l, unitPrice: price };
    });
    setRepriced(true);
    if (changed) {
      setLines(next);
      toast.info("Cart prices updated to today's menu prices.");
    }
  }, [needsMenu, menu.data, deals.data, lines]);

  const setOrderType = (t: "delivery" | "collection") => {
    setOrderTypeState(t);
    try {
      localStorage.setItem(TYPE_STORAGE, t);
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(STORAGE, JSON.stringify(lines));
    } catch {
      /* storage full or blocked: the cart still works for this visit */
    }
  }, [lines, loaded]);

  const value = useMemo<CartCtx>(
    () => ({
      lines,
      count: lines.reduce((s, l) => s + l.quantity, 0),
      subtotal: lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0),
      open,
      loaded,
      orderType,
      setOrderType,
      setOpen,
      announcement,
      add: (line, qty = 1) => {
        const key = cartLineKey(line);
        // A trailing zero-width space alternates so repeating the same item is announced again.
        setAnnouncement(
          (prev) =>
            `${qty > 1 ? `${qty} × ` : ""}${line.name} added to cart${prev.endsWith("\u200b") ? "" : "\u200b"}`,
        );
        setLines((prev) => {
          const ex = prev.find((l) => l.key === key);
          if (ex)
            return prev.map((l) =>
              l.key === key ? { ...l, quantity: Math.min(MAX_LINE_QTY, l.quantity + qty) } : l,
            );
          return [...prev, { ...line, key, quantity: Math.min(MAX_LINE_QTY, qty) }];
        });
      },
      setQty: (key, qty) =>
        setLines((prev) =>
          qty <= 0
            ? prev.filter((l) => l.key !== key)
            : prev.map((l) =>
                l.key === key ? { ...l, quantity: Math.min(MAX_LINE_QTY, qty) } : l,
              ),
        ),
      remove: (key) => setLines((prev) => prev.filter((l) => l.key !== key)),
      clear: () => setLines([]),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lines, open, orderType, loaded, announcement],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useCart must be used inside CartProvider");
  return c;
}
