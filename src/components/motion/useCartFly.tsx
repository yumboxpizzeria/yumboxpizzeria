import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";

interface Flight {
  id: number;
  startX: number;
  startY: number;
  deltaX: number;
  deltaY: number;
  image?: string | undefined;
}

// One shared flight list for the whole page, rendered by a single <CartFlyLayer /> in the
// site layout. Cards only call triggerFly; they no longer each own a portal and state.
let flights: Flight[] = [];
const listeners = new Set<(f: Flight[]) => void>();
const emit = () => listeners.forEach((l) => l(flights));

function targetPoint() {
  const mobileBar = document.getElementById("mobile-cart-bar");
  let target = document.getElementById("global-cart-icon");
  if (window.innerWidth < 1024 && mobileBar) {
    const r = mobileBar.getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > 0) target = mobileBar;
  }
  const r = target?.getBoundingClientRect();
  return r
    ? { x: r.left + r.width / 2, y: r.top + r.height / 2 }
    : { x: window.innerWidth - 45, y: 35 };
}

export function useCartFly() {
  const prefersReduced = useReducedMotion();
  const triggerFly = useCallback(
    (startElement: HTMLElement | null, image?: string) => {
      if (prefersReduced || !startElement || typeof window === "undefined") return;
      const s = startElement.getBoundingClientRect();
      const startX = s.left + s.width / 2;
      const startY = s.top + s.height / 2;
      const t = targetPoint();
      flights = [
        ...flights,
        {
          id: Date.now() + Math.random(),
          startX,
          startY,
          deltaX: t.x - startX,
          deltaY: t.y - startY,
          image,
        },
      ];
      emit();
    },
    [prefersReduced],
  );
  return { triggerFly };
}

/** Renders every in-flight "added to cart" animation. Mount once per page layout. */
export function CartFlyLayer() {
  const [list, setList] = useState<Flight[]>([]);
  useEffect(() => {
    listeners.add(setList);
    return () => {
      listeners.delete(setList);
    };
  }, []);
  if (list.length === 0 || typeof document === "undefined") return null;
  const done = (id: number) => {
    flights = flights.filter((f) => f.id !== id);
    emit();
  };
  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden" aria-hidden="true">
      <AnimatePresence>
        {list.map((f) => {
          const midY = f.deltaY < 0 ? f.deltaY * 0.5 - 50 : -60;
          return (
            <motion.div
              key={f.id}
              initial={{ x: 0, y: 0, scale: 0.8, opacity: 0 }}
              animate={{
                x: f.deltaX,
                y: [0, midY, f.deltaY],
                scale: [0.8, 1.05, 0.28],
                opacity: [0, 1, 0.95, 0],
              }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1], times: [0, 0.1, 0.85, 1] }}
              onAnimationComplete={() => done(f.id)}
              style={{
                position: "fixed",
                left: f.startX - 22,
                top: f.startY - 22,
                width: 44,
                height: 44,
              }}
              className="flex items-center justify-center rounded-full bg-white p-1 shadow-2xl ring-2 ring-primary"
            >
              {f.image ? (
                <img src={f.image} alt="" className="h-full w-full rounded-full object-cover" />
              ) : (
                <div className="h-4 w-4 rounded-full bg-primary" />
              )}
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>,
    document.body,
  );
}
