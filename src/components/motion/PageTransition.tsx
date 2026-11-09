import React, { useEffect, useState } from "react";
import { motion, useReducedMotion, type Variants } from "framer-motion";

const pageVariants: Variants = {
  initial: { opacity: 0, y: 8 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.28, ease: [0.25, 0.1, 0.25, 1] },
  },
};

/** Set once the app has hydrated. Server renders and the hydration pass never animate. */
let hydrated = false;

/**
 * Soft fade between client-side page changes.
 *
 * The first, server-rendered page is never animated: its HTML must be visible before any
 * JavaScript runs (fast first paint, crawlers, and no blank page if a script fails).
 */
export function PageTransition({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const shouldReduceMotion = useReducedMotion();
  const [animateIn] = useState(() => typeof window !== "undefined" && hydrated);

  useEffect(() => {
    hydrated = true;
  }, []);

  if (shouldReduceMotion || !animateIn) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div variants={pageVariants} initial="initial" animate="animate" className={className}>
      {children}
    </motion.div>
  );
}
