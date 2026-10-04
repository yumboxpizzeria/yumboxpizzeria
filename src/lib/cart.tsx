import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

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
  setOpen: (v: boolean) => void;
  add: (line: Omit<CartLine, "key" | "quantity">, qty?: number) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
};

const Ctx = createContext<CartCtx | null>(null);
const STORAGE = "yumbox-cart-v1";

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE);
      if (raw) setLines(JSON.parse(raw));
    } catch { /* ignore corrupt cart */ }
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (loaded) localStorage.setItem(STORAGE, JSON.stringify(lines));
  }, [lines, loaded]);

  const value = useMemo<CartCtx>(() => ({
    lines,
    count: lines.reduce((s, l) => s + l.quantity, 0),
    subtotal: lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0),
    open,
    setOpen,
    add: (line, qty = 1) => {
      const key = [line.kind, line.id, line.variantId ?? "", [...line.optionIds].sort().join(",")].join("|");
      setLines((prev) => {
        const ex = prev.find((l) => l.key === key);
        if (ex) return prev.map((l) => (l.key === key ? { ...l, quantity: Math.min(50, l.quantity + qty) } : l));
        return [...prev, { ...line, key, quantity: qty }];
      });
    },
    setQty: (key, qty) =>
      setLines((prev) => (qty <= 0 ? prev.filter((l) => l.key !== key) : prev.map((l) => (l.key === key ? { ...l, quantity: Math.min(50, qty) } : l)))),
    remove: (key) => setLines((prev) => prev.filter((l) => l.key !== key)),
    clear: () => setLines([]),
  }), [lines, open]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useCart must be used inside CartProvider");
  return c;
}
