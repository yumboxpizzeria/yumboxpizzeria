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
  orderType: "delivery" | "collection";
  setOrderType: (t: "delivery" | "collection") => void;
  setOpen: (v: boolean) => void;
  add: (line: Omit<CartLine, "key" | "quantity">, qty?: number) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
};

const Ctx = createContext<CartCtx | null>(null);
const STORAGE = "yumbox-cart-v1";
const TYPE_STORAGE = "yumbox-order-type-v1";

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [open, setOpen] = useState(false);
  const [orderType, setOrderTypeState] = useState<"delivery" | "collection">("delivery");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE);
      if (raw) setLines(JSON.parse(raw));
      const savedType = localStorage.getItem(TYPE_STORAGE);
      if (savedType === "delivery" || savedType === "collection") setOrderTypeState(savedType);
    } catch {
      /* ignore corrupt storage */
    }
    setLoaded(true);
  }, []);

  const setOrderType = (t: "delivery" | "collection") => {
    setOrderTypeState(t);
    try {
      localStorage.setItem(TYPE_STORAGE, t);
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    if (loaded) localStorage.setItem(STORAGE, JSON.stringify(lines));
  }, [lines, loaded]);

  const value = useMemo<CartCtx>(
    () => ({
      lines,
      count: lines.reduce((s, l) => s + l.quantity, 0),
      subtotal: lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0),
      open,
      orderType,
      setOrderType,
      setOpen,
      add: (line, qty = 1) => {
        const key = [
          line.kind,
          line.id,
          line.variantId ?? "",
          [...line.optionIds].sort().join(","),
        ].join("|");
        setLines((prev) => {
          const ex = prev.find((l) => l.key === key);
          if (ex)
            return prev.map((l) =>
              l.key === key ? { ...l, quantity: Math.min(50, l.quantity + qty) } : l,
            );
          return [...prev, { ...line, key, quantity: qty }];
        });
      },
      setQty: (key, qty) =>
        setLines((prev) =>
          qty <= 0
            ? prev.filter((l) => l.key !== key)
            : prev.map((l) => (l.key === key ? { ...l, quantity: Math.min(50, qty) } : l)),
        ),
      remove: (key) => setLines((prev) => prev.filter((l) => l.key !== key)),
      clear: () => setLines([]),
    }),
    [lines, open, orderType],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useCart must be used inside CartProvider");
  return c;
}
