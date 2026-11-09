import heroOg from "@/assets/hero/hero-1280.webp";

/** Public site origin. Set VITE_SITE_URL per environment; production is the default. */
export const SITE_URL = (
  (import.meta.env["VITE_SITE_URL"] as string | undefined) || "https://www.yumboxpizzeria.com"
).replace(/\/$/, "");

const absolute = (path: string) => (/^https?:\/\//.test(path) ? path : `${SITE_URL}${path}`);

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
