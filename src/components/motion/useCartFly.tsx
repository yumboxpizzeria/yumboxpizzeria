import { useCallback } from "react";

/**
 * "Added to cart" animation: a small food thumbnail arcs from the tapped button to the cart.
 *
 * Uses the browser's built-in Web Animations API (no animation library), so it adds no
 * JavaScript to the page bundle and never delays the first tap. Skipped entirely for people
 * who prefer reduced motion.
 */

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

export function flyToCart(startElement: HTMLElement | null, image?: string) {
  if (typeof window === "undefined" || !startElement) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const s = startElement.getBoundingClientRect();
  const startX = s.left + s.width / 2;
  const startY = s.top + s.height / 2;
  const t = targetPoint();
  const dx = t.x - startX;
  const dy = t.y - startY;
  const midY = dy < 0 ? dy * 0.5 - 50 : -60;

  const el = document.createElement("div");
  el.setAttribute("aria-hidden", "true");
  el.className =
    "pointer-events-none fixed z-[9999] flex h-11 w-11 items-center justify-center rounded-full bg-white p-1 shadow-2xl ring-2 ring-primary";
  el.style.left = `${startX - 22}px`;
  el.style.top = `${startY - 22}px`;
  if (image) {
    const img = document.createElement("img");
    img.src = image;
    img.alt = "";
    img.className = "h-full w-full rounded-full object-cover";
    el.appendChild(img);
  } else {
    const dot = document.createElement("div");
    dot.className = "h-4 w-4 rounded-full bg-primary";
    el.appendChild(dot);
  }
  document.body.appendChild(el);

  const anim = el.animate(
    [
      { transform: "translate(0px, 0px) scale(0.8)", opacity: 0 },
      {
        transform: `translate(${dx * 0.1}px, ${midY * 0.4}px) scale(1.05)`,
        opacity: 1,
        offset: 0.1,
      },
      {
        transform: `translate(${dx * 0.85}px, ${dy * 0.85}px) scale(0.4)`,
        opacity: 0.95,
        offset: 0.85,
      },
      { transform: `translate(${dx}px, ${dy}px) scale(0.28)`, opacity: 0 },
    ],
    { duration: 650, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
  );
  const cleanup = () => el.remove();
  anim.onfinish = cleanup;
  anim.oncancel = cleanup;
}

/** Hook form kept for existing callers. */
export function useCartFly() {
  const triggerFly = useCallback(flyToCart, []);
  return { triggerFly };
}
