import heroOg from "@/assets/hero/hero-1280.webp";

/** Public site origin. Set VITE_SITE_URL per environment; production is the default. */
export const SITE_URL = (
  (import.meta.env["VITE_SITE_URL"] as string | undefined) || "https://www.yumboxpizzeria.com"
).replace(/\/$/, "");

const absolute = (path: string) => (/^https?:\/\//.test(path) ? path : `${SITE_URL}${path}`);

/**
 * CDN caching for public pages (menu, deals, landing pages). Their HTML is the same for every
 * visitor (cart and "open now" are worked out in the browser), so Vercel's edge can serve it in
 * milliseconds instead of rebuilding it in the function region for each ad click.
 * Fresh for 60s, then served stale while a new copy is built in the background (max 10 min).
 * Prices are always re-checked by the database when an order is placed.
 */
export const PUBLIC_PAGE_CACHE = {
  "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=600",
} as const;

/**
 * Title, description, Open Graph/Twitter tags and exactly one canonical link for a route.
 * Private or per-visitor pages pass `noindex` and get no canonical.
 */
export function pageHead({
  path,
  title,
  description,
  noindex = false,
  image = heroOg,
}: {
  path: string;
  title: string;
  description: string;
  noindex?: boolean;
  image?: string;
}) {
  const url = absolute(path);
  const meta: Array<Record<string, string>> = [
    { title },
    { name: "description", content: description },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { property: "og:url", content: url },
    { property: "og:image", content: absolute(image) },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: title },
    { name: "twitter:description", content: description },
  ];
  if (noindex) meta.push({ name: "robots", content: "noindex" });
  const links: Array<Record<string, string>> = noindex ? [] : [{ rel: "canonical", href: url }];
  return { meta, links };
}
