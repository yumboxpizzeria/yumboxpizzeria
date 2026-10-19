import burgers from "@/assets/cat-burgers.webp";
import pizzas from "@/assets/cat-pizzas.webp";
import wraps from "@/assets/cat-wraps.webp";
import chicken from "@/assets/cat-chicken.webp";
import sides from "@/assets/cat-sides.webp";
import drinks from "@/assets/cat-drinks.webp";
import combos from "@/assets/cat-combos.webp";
import deal from "@/assets/deal.webp";
import pasta from "@/assets/cat-pasta.jpg";
import sandwich from "@/assets/cat-sandwich.jpg";
import fries from "@/assets/cat-fries.jpg";
import heroSpread from "@/assets/hero-spread.jpg";

const byCategory: Record<string, string> = {
  burgers,
  pizzas,
  wraps,
  chicken,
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

export const dealImage = (url?: string | null, name?: string, description?: string): string => {
  if (url) return url;
  const text = `${name || ""} ${description || ""}`.toLowerCase();

  // If deal combines burgers/zingers with pizza/crust (like Deals 5 & 6)
  if (text.includes("zinger") && (text.includes("pizza") || text.includes("crust"))) {
    return heroSpread;
  }
  // If deal includes roll, wrap or multiple side varieties (like Deal 2)
  if (text.includes("roll") || text.includes("shawarma") || text.includes("wrap")) {
    return combos;
  }
  // If deal is specifically pizza & wings (Deal 1, Deal 3)
  if (text.includes("wing")) {
    return deal;
  }
  // If deal is stuffed crust pizza or purely pizza + drink (Deal 4)
  if (text.includes("stuffed crust") || text.includes("pizza") || text.includes("pan")) {
    return pizzas;
  }
  // If deal is burger/zinger focused
  if (text.includes("burger") || text.includes("zinger") || text.includes("crispy")) {
    return chicken;
  }
  return deal;
};

/** Resolves an authentic food photo for any category by slug or name */
export function categoryFoodImage(slug?: string, name?: string): string {
  const s = (slug || "").toLowerCase().trim();
  const n = (name || "").toLowerCase().trim();

  // 1. PRIMARY: Match strictly by Category Slug first (Highest Priority)
  if (s) {
    if (s.includes("burger")) return burgers;
    if (s.includes("wrap") || s.includes("shawarma") || s.includes("roll")) return wraps;
    if (s.includes("wing") || s.includes("crispy") || s.includes("chicken") || s.includes("piece"))
      return chicken;
    if (s.includes("fries") || s.includes("fry")) return fries;
    if (s.includes("pasta") || s.includes("macaroni")) return pasta;
    if (s.includes("sandwich") || s.includes("panini")) return sandwich;
    if (s.includes("drink") || s.includes("beverage")) return drinks;
    if (s.includes("side") || s.includes("dip") || s.includes("sauce") || s.includes("extra"))
      return sides;
    if (
      s.includes("pan") ||
      s.includes("crust") ||
      s.includes("crown") ||
      s.includes("edge") ||
      s.includes("decker") ||
      s.includes("pizza")
    ) {
      return pizzas;
    }
    if (byCategory[s]) return byCategory[s];
  }

  // 2. SECONDARY: Fallback to Item Name Matching (only when category slug is unknown or generic)
  // Check core food item types FIRST so flavor words like "tikka", "ranch", or "kabab" never misclassify a burger, wrap, or sandwich as pizza
  if (n.includes("burger") || n.includes("zinger")) return burgers;
  if (n.includes("wrap") || n.includes("shawarma") || n.includes("roll")) return wraps;
  if (n.includes("sandwich") || n.includes("panini")) return sandwich;
  if (
    n.includes("wing") ||
    n.includes("nugget") ||
    n.includes("crispy piece") ||
    n.includes("fried piece") ||
    n.includes("chicken piece")
  ) {
    return chicken;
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
