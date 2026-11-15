import React, { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** Set once the app has hydrated. Server renders and the hydration pass never animate. */
let hydrated = false;

/**
 * Soft fade between client-side page changes (CSS only, no animation library).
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
  const [animateIn] = useState(() => typeof window !== "undefined" && hydrated);

  useEffect(() => {
    hydrated = true;
  }, []);

  return (
    <div
      className={cn(
        animateIn &&
          "animate-in fade-in slide-in-from-bottom-2 duration-300 motion-reduce:animate-none",
        className,
      )}
    >
      {children}
    </div>
  );
}
