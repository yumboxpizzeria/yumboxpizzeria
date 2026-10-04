import burgers from "@/assets/cat-burgers.jpg";
import pizzas from "@/assets/cat-pizzas.jpg";
import wraps from "@/assets/cat-wraps.jpg";
import chicken from "@/assets/cat-chicken.jpg";
import sides from "@/assets/cat-sides.jpg";
import drinks from "@/assets/cat-drinks.jpg";
import combos from "@/assets/cat-combos.jpg";
import deal from "@/assets/deal.jpg";

const byCategory: Record<string, string> = { burgers, pizzas, wraps, chicken, sides, drinks, combos };

/** Uses the product's own photo when set by staff, otherwise the category photo. */
export function imageFor(imageUrl: string | null | undefined, categorySlug?: string) {
  return imageUrl || (categorySlug && byCategory[categorySlug]) || combos;
}
export const dealImage = (url: string | null) => url || deal;

/** Short display taglines under category headings (copy only, not business data). */
export const categoryTagline: Record<string, string> = {
  burgers: "Juicy. Fresh. Unforgettable.",
  pizzas: "Hot from the oven, loaded with cheese.",
  wraps: "Fresh wraps. Big flavour.",
  chicken: "Crispy, saucy, seriously good.",
  sides: "The perfect add-ons to your meal.",
  drinks: "Ice cold, every time.",
  combos: "More food. More value.",
};
