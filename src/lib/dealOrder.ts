import type { CartLine } from "@/lib/cart";
import type { Category, Deal, Product } from "@/lib/menu";
import { getDealConfigurableSlots, type DealSlot } from "@/lib/dealsConfig";
import { dealImage } from "@/lib/images";

/** Search params a deal landing form sends to /checkout (works even before JavaScript runs). */
export type DealAddParams = { add?: string; o0?: string; o1?: string; o2?: string };
export const CHOICE_KEYS = ["o0", "o1", "o2"] as const;

/** "Pizza Flavour: Chicken Tikka" — the same text the cart, kitchen ticket and receipt show. */
export const choiceLabel = (slot: DealSlot, option: string) => `${slot.title}: ${option}`;

/**
 * Checks the submitted choices against the deal's real options and returns the cart line,
 * or null when a choice is missing or not one of the deal's options.
 */
export function dealLineFromChoices(
  deal: Deal,
  products: Product[] | undefined,
  categories: Category[] | undefined,
  choices: Array<string | undefined>,
): Omit<CartLine, "key" | "quantity"> | null {
  const slots = getDealConfigurableSlots(deal, products, categories);
  const picked: string[] = [];
  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i]!;
    const value = choices[i];
    const valid = slot.options.map((o) => choiceLabel(slot, o));
    if (!value || !valid.includes(value)) return null;
    picked.push(value);
  }
  return {
    kind: "deal",
    id: deal.id,
    optionIds: [],
    optionNames: picked,
    name: deal.name,
    variantName: picked.length ? picked.join(" · ") : deal.description,
    unitPrice: deal.price,
    image: dealImage(deal.image_url, deal.name, deal.description),
  };
}
