// Real food photography (Pexels License, see docs/image-credits.md), cropped 4:3.
import burgers from "@/assets/photos/burger.webp";
import wings from "@/assets/photos/wings.webp";
import friedChicken from "@/assets/photos/fried-chicken.webp";
import wraps from "@/assets/photos/wrap.webp";
import shawarma from "@/assets/photos/shawarma.webp";
import fries from "@/assets/photos/fries.webp";
import pasta from "@/assets/photos/pasta.webp";
import sandwich from "@/assets/photos/sandwich.webp";
import pizzas from "@/assets/photos/pizza-pepperoni.webp";
import pizzaPan from "@/assets/photos/pizza-pan.webp";
import pizzaStuffed from "@/assets/photos/pizza-stuffed-edge.webp";
import pizzaCrown from "@/assets/photos/pizza-crown-crust.webp";
import pizzaThin from "@/assets/photos/pizza-thin-crust.webp";
import pizzaDecker from "@/assets/photos/pizza-double-decker.webp";
import burgerFries from "@/assets/photos/burger-fries-combo.webp";
// Existing cut-out illustrations that have no photo replacement yet
import sides from "@/assets/cat-sides-t.webp";
import drinks from "@/assets/cat-drinks-t.webp";
import combos from "@/assets/cat-combos-t.webp";
import deal from "@/assets/deal-t.webp";
import yumboxLogo from "@/assets/yumbox-logo-dark.webp";

// 480px-wide copies for menu cards and thumbnails (cards are at most ~300px wide on screen).
const fullFiles = import.meta.glob<string>(
  ["../assets/photos/*.webp", "../assets/cat-*-t.webp", "../assets/deal-t.webp"],
  { eager: true, import: "default" },
);
const cardFiles = import.meta.glob<string>(
  ["../assets/photos/card/*-480.webp", "../assets/thumbs/*-480.webp"],
  { eager: true, import: "default" },
);
const CARD_BY_FULL = new Map<string, string>();
for (const [path, url] of Object.entries(fullFiles)) {
  const name = path
    .split("/")
    .pop()!
    .replace(/\.webp$/, "");
  const card = Object.entries(cardFiles).find(([p]) => p.endsWith(`/${name}-480.webp`));
  if (card) CARD_BY_FULL.set(url, card[1]);
}

/**
 * Smaller version of a bundled food image for cards and thumbnails. Staff-uploaded photos
 * (Supabase URLs) are returned unchanged.
 */
export const cardImage = (src: string): string => CARD_BY_FULL.get(src) ?? src;

/** True for the full-frame food photographs (they fill the frame; cut-outs are letterboxed). */
const PHOTOS = new Set<string>([
  burgers,
  wings,
  friedChicken,
  wraps,
  shawarma,
  fries,
  pasta,
  sandwich,
  pizzas,
  pizzaPan,
  pizzaStuffed,
  pizzaCrown,
  pizzaThin,
  pizzaDecker,
  burgerFries,
]);
export const isPhotoAsset = (src: string) =>
  PHOTOS.has(src) || [...PHOTOS].some((p) => CARD_BY_FULL.get(p) === src);

const byCategory: Record<string, string> = {
  burgers,
  pizzas,
  wraps,
  chicken: wings,
  sides,
  drinks,
  combos,
  pasta,
  sandwich,
  fries,
};

/** Uses the product's own photo when set by staff, otherwise resolves the category photo by slug and name. */
export function imageFor(
  imageUrl: string | null | undefined,
  categorySlug?: string,
  productName?: string,
) {
  if (imageUrl) return imageUrl;
  return categoryFoodImage(categorySlug, productName);
}

/**
 * Deal photo. Staff-uploaded `image_url` always wins. Otherwise we only show a stock photo when it
 * truthfully matches the deal; combos with no matching photo get the neutral YUMBOX logo instead of
 * a misleading picture. Upload real photos in Admin > Deals to replace these.
 */
export const dealImage = (url?: string | null, name?: string, description?: string): string => {
  if (url) return url;
  const text = `${name || ""} ${description || ""}`.toLowerCase();
  const hasPizza = text.includes("pizza") || text.includes("crust");

  // Pizza + roll/wrap + fries + drink: the combo photo shows exactly that spread
  if (text.includes("roll") || text.includes("shawarma") || text.includes("wrap")) return deal;
  // Mixed combos (pizza with wings or burgers): no photo shows these together
  if (hasPizza && (text.includes("wing") || text.includes("zinger") || text.includes("burger"))) {
    return yumboxLogo;
  }
  if (text.includes("stuffed crust")) return pizzaStuffed;
  if (hasPizza) return text.includes("night") ? pizzaPan : pizzas;
  // Burgers combined with chicken pieces/strips: no photo shows both, so stay neutral
  if (
    (text.includes("burger") || text.includes("zinger")) &&
    /chicken|strips|wings|fried/.test(text)
  ) {
    return yumboxLogo;
  }
  // Burgers with fries and nothing else that is missing from the photo
  if (text.includes("burger") && text.includes("fries")) return burgerFries;
  if (text.includes("burger") || text.includes("zinger")) return burgers;
  if (text.includes("crispy") || text.includes("chicken")) return friedChicken;
  return yumboxLogo;
};

/** Resolves an authentic food photo for any category by slug or name */
export function categoryFoodImage(slug?: string, name?: string): string {
  const s = (slug || "").toLowerCase().trim();
  const n = (name || "").toLowerCase().trim();

  // 1. PRIMARY: Match strictly by Category Slug first (Highest Priority)
  if (s) {
    if (s.includes("burger")) return burgers;
    if (s.includes("shawarma")) return shawarma;
    if (s.includes("wrap") || s.includes("roll")) return wraps;
    if (s.includes("crispy") || s.includes("piece")) return friedChicken;
    if (s.includes("wing") || s.includes("chicken")) return wings;
    if (s.includes("fries") || s.includes("fry")) return fries;
    if (s.includes("pasta") || s.includes("macaroni")) return pasta;
    if (s.includes("sandwich") || s.includes("panini")) return sandwich;
    if (s.includes("drink") || s.includes("beverage")) return drinks;
    if (s.includes("side") || s.includes("dip") || s.includes("sauce") || s.includes("extra"))
      return sides;
    // Pizza sub-categories each get their own photo (order matters: "edge" before "thin")
    if (s.includes("edge")) return pizzaStuffed;
    if (s.includes("thin")) return pizzaThin;
    if (s.includes("crown")) return pizzaCrown;
    if (s.includes("decker")) return pizzaDecker;
    if (s.includes("pan")) return pizzaPan;
    if (s.includes("crust") || s.includes("pizza")) return pizzas;
    if (byCategory[s]) return byCategory[s];
  }

  // 2. SECONDARY: Fallback to Item Name Matching (only when category slug is unknown or generic)
  // Check core food item types FIRST so flavor words like "tikka", "ranch", or "kabab" never misclassify a burger, wrap, or sandwich as pizza
  if (n.includes("burger") || n.includes("zinger")) return burgers;
  if (n.includes("shawarma")) return shawarma;
  if (n.includes("wrap") || n.includes("roll")) return wraps;
  if (n.includes("sandwich") || n.includes("panini")) return sandwich;
  if (n.includes("wing")) return wings;
  if (
    n.includes("nugget") ||
    n.includes("crispy piece") ||
    n.includes("fried piece") ||
    n.includes("chicken piece")
  ) {
    return friedChicken;
  }
  if (n.includes("fries") || n.includes("curly")) return fries;
  if (n.includes("pasta") || n.includes("macaroni")) return pasta;
  if (
    n.includes("pepsi") ||
    n.includes("coke") ||
    n.includes("drink") ||
    n.includes("water") ||
    n.includes("1.5l") ||
    n.includes("litre")
  ) {
    return drinks;
  }
  if (n.includes("dip") || n.includes("sauce") || n.includes("mayo")) return sides;

  // 3. Pizza Specialty Flavors (only when item is confirmed not a burger/wrap/sandwich/side)
  if (
    n.includes("pizza") ||
    n.includes("crust") ||
    n.includes("pan") ||
    n.includes("crown") ||
    n.includes("edge") ||
    n.includes("tikka") ||
    n.includes("fajita") ||
    n.includes("ranch") ||
    n.includes("blast") ||
    n.includes("kabab")
  ) {
    return pizzas;
  }

  return pizzas;
}

/** Short display taglines under category headings (copy only, not business data). */
export const categoryTagline: Record<string, string> = {
  burgers: "Juicy. Fresh. Unforgettable.",
  pizzas: "Hot from the oven, loaded with cheese.",
  wraps: "Fresh wraps. Big flavour.",
  chicken: "Crispy, saucy, seriously good.",
  sides: "The perfect add-ons to your meal.",
  drinks: "Ice cold, every time.",
  combos: "More food. More value.",
  pasta: "Rich, creamy, Italian flavour.",
  sandwich: "Grilled to perfection.",
  fries: "Crispy golden perfection.",
  "the-ultimate-pan": "Pan pizza. Loaded and baked hot.",
  "the-thin-edge": "Stuffed crust, sauce-filled edge.",
  "crown-crust": "Sauce-ring crown, extra loaded bite.",
  "yum-thin-crust": "Crisp thin crust, big flavour.",
  "double-decker-series": "Two layers. Double the pizza.",
  "yum-wraps": "Fresh wraps. Big flavour.",
  "yum-burgers": "Crispy fillets, toasted buns.",
  wings: "Crispy, saucy, seriously good.",
  "side-line": "The perfect add-ons to your meal.",
  "crispy-fried-piece": "Crispy fried chicken, made to share.",
  shawarma: "Rolled hot, garlic and spice.",
};
