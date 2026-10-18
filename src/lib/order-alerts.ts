import { useEffect, useRef, useState } from "react";

const KEY = "yumbox-order-alerts";
let ctx: AudioContext | null = null;

function getCtx() {
  if (!ctx) {
    const AC =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  return ctx;
}

/** Short two-tone POS chime generated with Web Audio (no audio file). */
export function playBeep() {
  const c = getCtx();
  if (!c || c.state !== "running") return;
  const t = c.currentTime;
  [880, 1320].forEach((f, i) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = "sine";
    o.frequency.value = f;
    const s = t + i * 0.16;
    g.gain.setValueAtTime(0.0001, s);
    g.gain.exponentialRampToValueAtTime(0.25, s + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, s + 0.14);
    o.connect(g).connect(c.destination);
    o.start(s);
    o.stop(s + 0.15);
  });
}

/**
 * Beeps once per refresh when pending website orders appear that this page hasn't seen yet.
 * Orders present on the first load are only recorded, never beeped.
 */
export function useNewOrderAlerts(
  orders: { id: string; status: string; source: string }[] | undefined,
) {
  const [enabled, setEnabled] = useState(false);
  const seen = useRef<Set<string> | null>(null);

  // Restore preference; audio can only resume after a click if the browser blocks it.
  useEffect(() => {
    if (localStorage.getItem(KEY) !== "on") return;
    const c = getCtx();
    if (!c) return;
    c.resume()
      .then(() => setEnabled(c.state === "running"))
      .catch(() => setEnabled(false));
    const unlock = () => {
      c.resume().then(() => setEnabled(c.state === "running"));
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);

  useEffect(() => {
    if (!orders) return;
    const ids = orders
      .filter((o) => o.status === "pending" && (o.source === "website" || o.source === "online"))
      .map((o) => o.id);
    if (seen.current === null) {
      seen.current = new Set(orders.map((o) => o.id));
      return;
    }
    const fresh = ids.filter((id) => !seen.current!.has(id));
    orders.forEach((o) => seen.current!.add(o.id));
    if (fresh.length > 0 && enabled) playBeep();
  }, [orders, enabled]);

  const toggle = async () => {
    if (enabled) {
      localStorage.setItem(KEY, "off");
      setEnabled(false);
      return;
    }
    const c = getCtx();
    if (!c) return;
    await c.resume().catch(() => {});
    const on = c.state === "running";
    setEnabled(on);
    if (on) {
      localStorage.setItem(KEY, "on");
      playBeep();
    }
  };

  return { enabled, toggle };
}
