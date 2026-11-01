import React from "react";
import { motion, useReducedMotion } from "framer-motion";

interface FadeInOnScrollProps {
  children: React.ReactNode;
  delay?: number;
  direction?: "up" | "down" | "left" | "right" | "none";
  distance?: number;
  duration?: number;
  className?: string;
  once?: boolean;
}

/**
 * Gentle slide-in as content enters the viewport.
 *
 * Content is ALWAYS fully opaque: only a small transform is animated. If
 * JavaScript, hydration or IntersectionObserver fails (or in SSR/screenshots),
 * the content is still visible and in its final position (offset is small).
 * Respects prefers-reduced-motion by rendering without any animation.
 */
export function FadeInOnScroll({
  children,
  delay = 0,
  direction = "up",
  distance = 16,
  duration = 0.45,
  className = "",
  once = true,
}: FadeInOnScrollProps) {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion || direction === "none") {
    return <div className={className}>{children}</div>;
  }

  const offset =
    direction === "up"
      ? { x: 0, y: distance }
      : direction === "down"
        ? { x: 0, y: -distance }
        : direction === "left"
          ? { x: distance, y: 0 }
          : { x: -distance, y: 0 };

  return (
    <motion.div
      initial={offset}
      whileInView={{ x: 0, y: 0 }}
      viewport={{ once, margin: "0px 0px -40px 0px" }}
      transition={{ duration, delay, ease: [0.25, 0.1, 0.25, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
