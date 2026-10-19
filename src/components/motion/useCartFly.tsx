import { useState, useCallback } from "react";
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

export function useCartFly() {
  const [flights, setFlights] = useState<Flight[]>([]);
  const prefersReduced = useReducedMotion();

  const triggerFly = useCallback(
    (startElement: HTMLElement | null, image?: string) => {
      if (prefersReduced || !startElement || typeof window === "undefined") return;

      const startRect = startElement.getBoundingClientRect();
      const startX = startRect.left + startRect.width / 2;
      const startY = startRect.top + startRect.height / 2;

      // Identify destination: mobile bottom bar if visible, else top global cart icon
      const mobileBar = document.getElementById("mobile-cart-bar");
      const globalIcon = document.getElementById("global-cart-icon");

      let targetEl = globalIcon;
      if (window.innerWidth < 768 && mobileBar) {
        const mRect = mobileBar.getBoundingClientRect();
        if (mRect.top < window.innerHeight && mRect.bottom > 0) {
          targetEl = mobileBar;
        }
      }

      if (!targetEl && globalIcon) {
        targetEl = globalIcon;
      }

      const targetRect = targetEl?.getBoundingClientRect();
      const targetX = targetRect ? targetRect.left + targetRect.width / 2 : window.innerWidth - 45;
      const targetY = targetRect ? targetRect.top + targetRect.height / 2 : 35;

      const deltaX = targetX - startX;
      const deltaY = targetY - startY;

      const flightId = Date.now() + Math.random();
      setFlights((prev) => [...prev, { id: flightId, startX, startY, deltaX, deltaY, image }]);
    },
    [prefersReduced],
  );

  const removeFlight = useCallback((id: number) => {
    setFlights((prev) => prev.filter((f) => f.id !== id));
  }, []);

  const FlyingParticles = () => {
    if (flights.length === 0 || typeof document === "undefined") return null;

    return createPortal(
      <div
        className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden"
        aria-hidden="true"
      >
        <AnimatePresence>
          {flights.map((f) => {
            // Calculate a natural parabolic toss apex
            const midY = f.deltaY < 0 ? f.deltaY * 0.5 - 50 : -60;

            return (
              <motion.div
                key={f.id}
                initial={{
                  x: 0,
                  y: 0,
                  scale: 0.8,
                  opacity: 0,
                }}
                animate={{
                  x: f.deltaX,
                  y: [0, midY, f.deltaY],
                  scale: [0.8, 1.05, 0.28],
                  opacity: [0, 1, 0.95, 0],
                }}
                transition={{
                  duration: 0.65,
                  ease: [0.22, 1, 0.36, 1] as const,
                  times: [0, 0.1, 0.85, 1],
                }}
                onAnimationComplete={() => removeFlight(f.id)}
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
                  <img
                    src={f.image}
                    alt=""
                    className="h-full w-full rounded-full object-cover"
                    loading="eager"
                  />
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
  };

  return { triggerFly, FlyingParticles };
}
