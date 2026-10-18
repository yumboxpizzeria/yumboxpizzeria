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

/** Uses the product's own photo when set by staff, otherwise the category photo. */
export function imageFor(imageUrl: string | null | undefined, categorySlug?: string) {
  return imageUrl || (categorySlug && byCategory[categorySlug]) || combos;
}

export const dealImage = (url: string | null) => url || deal;

/** Resolves an authentic food photo for any category by slug or name */
export function categoryFoodImage(slug?: string, name?: string): string {
  const s = (slug || "").toLowerCase().trim();
  const n = (name || "").toLowerCase().trim();

  if (s === "burgers" || n.includes("burger")) return burgers;
  if (s === "wraps" || n.includes("wrap") || n.includes("shawarma")) return wraps;
  if (s === "chicken" || n.includes("chicken") || n.includes("wing") || n.includes("strip"))
    return chicken;
  if (s === "fries" || n.includes("fries")) return fries;
  if (s === "pasta" || n.includes("pasta")) return pasta;
  if (s === "sandwich" || n.includes("sandwich")) return sandwich;
  if (s === "sides" || n.includes("side") || n.includes("snack") || n.includes("appetizer"))
    return sides;
  if (
    s === "drinks" ||
    s === "beverages" ||
    n.includes("drink") ||
    n.includes("beverage") ||
    n.includes("can") ||
    n.includes("bottle")
  )
    return drinks;
  if (
    s === "combos" ||
    s === "deals" ||
    n.includes("combo") ||
    n.includes("deal") ||
    n.includes("feast")
  )
    return combos;
  if (
    s === "pizzas" ||
    n.includes("pizza") ||
    n.includes("crust") ||
    n.includes("pan") ||
    n.includes("crown") ||
    n.includes("edge") ||
    n.includes("decker")
  )
    return pizzas;

  return byCategory[s] || pizzas;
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
};
