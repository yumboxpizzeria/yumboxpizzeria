/**
 * Safe client-side analytics event dispatcher for Google Analytics (gtag) and Meta Pixel (fbq).
 * Does nothing if tracking scripts are not loaded on the window.
 */

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
  }
}

export type AnalyticsEventName =
  | "view_item"
  | "add_to_cart"
  | "begin_checkout"
  | "purchase"
  | string;

export function trackEvent(name: AnalyticsEventName, payload?: Record<string, unknown>): void {
  if (typeof window === "undefined") return;

  try {
    if (typeof window.gtag === "function") {
      window.gtag("event", name, payload);
    }
  } catch {
    // Gracefully ignore analytics failures
  }

  try {
    if (typeof window.fbq === "function") {
      // Map standard GA4 events to Meta standard events when appropriate
      const metaName =
        name === "view_item"
          ? "ViewContent"
          : name === "add_to_cart"
            ? "AddToCart"
            : name === "begin_checkout"
              ? "InitiateCheckout"
              : name === "purchase"
                ? "Purchase"
                : name;
      window.fbq("track", metaName, payload);
    }
  } catch {
    // Gracefully ignore analytics failures
  }
}
