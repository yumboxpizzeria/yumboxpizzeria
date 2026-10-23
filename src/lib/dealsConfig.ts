import type { Deal, Product } from "@/lib/menu";

export type DealSlot = {
  id: string;
  title: string;
  options: string[];
  defaultChoice?: string | undefined;
};

const DEFAULT_PAN_FLAVOURS = [
  "Chicken Tikka",
  "Chicken Fajita",
  "Creamy Ranch",
  "Bihari Kabab Pizza",
  "Creamy Blast",
  "Peri Peri Blast",
  "Fire Strom Pizza",
  "Chicken Supreme",
  "BBQ Buzz",
  "Beef Pepperoni",
];

const DEFAULT_STUFFED_FLAVOURS = [
  "Ranch Royal",
  "Creamy Rush",
  "Super Supreme",
  "The Hot Spicy Pizza",
  "Peri Peri Rush",
  "Tikka Flame",
  "Smoky BBQ",
  "Fajita Fiesta",
  "Beef Peprooni",
];

const STANDARD_DRINKS = ["Coke", "Sprite", "Fanta", "Diet Coke"];
const LITRE_DRINKS = ["1-Litre Coke", "1-Litre Sprite", "1-Litre Fanta"];
const LARGE_DRINKS = ["1.5-Litre Coke", "1.5-Litre Sprite", "1.5-Litre Fanta"];

/**
 * Extract available flavours from live menu products if present, or fallback to standard official flavours
 */
export function getPizzaFlavours(products?: Product[]): {
  pan: string[];
  stuffed: string[];
} {
  if (!products || !products.length) {
    return { pan: DEFAULT_PAN_FLAVOURS, stuffed: DEFAULT_STUFFED_FLAVOURS };
  }

  const pan = products
    .filter((p) => p.slug.includes("pan") || p.description?.toLowerCase().includes("pan") || DEFAULT_PAN_FLAVOURS.includes(p.name))
    .map((p) => p.name);

  const stuffed = products
    .filter((p) => p.slug.includes("thin-edge") || p.slug.includes("stuffed") || DEFAULT_STUFFED_FLAVOURS.includes(p.name))
    .map((p) => p.name);

  return {
    pan: pan.length ? Array.from(new Set(pan)) : DEFAULT_PAN_FLAVOURS,
    stuffed: stuffed.length ? Array.from(new Set(stuffed)) : DEFAULT_STUFFED_FLAVOURS,
  };
}

/**
 * Returns the configurable slots for a deal (e.g. Pizza 1 Flavour, Pizza 2 Flavour, Drink).
 * Returns empty array if deal does not require configuration.
 */
export function getDealConfigurableSlots(deal: Deal, products?: Product[]): DealSlot[] {
  const { pan, stuffed } = getPizzaFlavours(products);
  const text = `${deal.name} ${deal.description}`.toLowerCase();
  const slug = deal.slug.toLowerCase();

  const slots: DealSlot[] = [];

  // Night Bite: 1 large pizza, 1 medium pizza, 1.5-liter drink
  if (slug === "night-bite" || (text.includes("1 large pizza") && text.includes("1 medium pizza"))) {
    slots.push({
      id: "pizza_1",
      title: "Large Pizza Flavour",
      options: pan,
      defaultChoice: pan[0] ?? "Chicken Fajita",
    });
    slots.push({
      id: "pizza_2",
      title: "Medium Pizza Flavour",
      options: pan,
      defaultChoice: pan[1] ?? "Chicken Tikka",
    });
    slots.push({
      id: "drink",
      title: "Included 1.5L Drink",
      options: LARGE_DRINKS,
      defaultChoice: LARGE_DRINKS[0],
    });
    return slots;
  }

  // Stuffed crust deals (YUM Deal 4: 10" stuffed crust; YUM Deal 5: 13" stuffed crust)
  if (slug === "yum-deal-4" || text.includes("10\" stuffed crust") || text.includes("10 inch stuffed")) {
    slots.push({
      id: "pizza_1",
      title: '10" Stuffed Crust Flavour',
      options: stuffed,
      defaultChoice: stuffed[0] ?? "Ranch Royal",
    });
    slots.push({
      id: "drink",
      title: "Included 1L Drink",
      options: LITRE_DRINKS,
      defaultChoice: LITRE_DRINKS[0],
    });
    return slots;
  }

  if (slug === "yum-deal-5" || text.includes("13\" stuffed crust") || text.includes("13 inch stuffed")) {
    slots.push({
      id: "pizza_1",
      title: '13" Stuffed Crust Flavour',
      options: stuffed,
      defaultChoice: stuffed[0] ?? "Ranch Royal",
    });
    slots.push({
      id: "drink",
      title: "Included 1L Drink",
      options: LITRE_DRINKS,
      defaultChoice: LITRE_DRINKS[0],
    });
    return slots;
  }

  // Single pan pizza deals
  if (slug === "yum-deal-1" || text.includes("small pan pizza")) {
    slots.push({
      id: "pizza_1",
      title: "Small Pan Pizza Flavour",
      options: pan,
      defaultChoice: pan[0] ?? "Chicken Tikka",
    });
    slots.push({
      id: "drink",
      title: "Included Drink",
      options: STANDARD_DRINKS,
      defaultChoice: STANDARD_DRINKS[0],
    });
    return slots;
  }

  if (slug === "yum-deal-2" || text.includes("medium pan pizza")) {
    slots.push({
      id: "pizza_1",
      title: "Medium Pan Pizza Flavour",
      options: pan,
      defaultChoice: pan[0] ?? "Chicken Fajita",
    });
    slots.push({
      id: "drink",
      title: "Included Drink",
      options: STANDARD_DRINKS,
      defaultChoice: STANDARD_DRINKS[0],
    });
    return slots;
  }

  if (slug === "yum-deal-3" || text.includes("large pan pizza")) {
    slots.push({
      id: "pizza_1",
      title: "Large Pan Pizza Flavour",
      options: pan,
      defaultChoice: pan[0] ?? "Chicken Tikka",
    });
    slots.push({
      id: "drink",
      title: "Included Drink",
      options: STANDARD_DRINKS,
      defaultChoice: STANDARD_DRINKS[0],
    });
    return slots;
  }

  // Generic pizza detection
  if (text.includes("pizza")) {
    slots.push({
      id: "pizza_1",
      title: "Pizza Flavour",
      options: pan,
      defaultChoice: pan[0] ?? "Chicken Tikka",
    });
  }

  // Drink detection if drink is mentioned
  if (text.includes("1.5-liter drink") || text.includes("1.5l drink")) {
    slots.push({
      id: "drink",
      title: "Included 1.5L Drink",
      options: LARGE_DRINKS,
      defaultChoice: LARGE_DRINKS[0],
    });
  } else if (text.includes("1-liter drink") || text.includes("1l drink")) {
    slots.push({
      id: "drink",
      title: "Included 1L Drink",
      options: LITRE_DRINKS,
      defaultChoice: LITRE_DRINKS[0],
    });
  } else if (text.includes("drink")) {
    slots.push({
      id: "drink",
      title: "Included Drink",
      options: STANDARD_DRINKS,
      defaultChoice: STANDARD_DRINKS[0],
    });
  }

  return slots;
}
