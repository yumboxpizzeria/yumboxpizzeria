import { queryOptions } from "@tanstack/react-query";
import { publicDb } from "@/integrations/supabase/public";

export type Category = {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  sort_order: number;
};
export type Variant = { id: string; name: string; price: number; sort_order: number };
export type ModOption = { id: string; name: string; price: number; sort_order: number };
export type Modifier = { id: string; name: string; max_select: number; options: ModOption[] };
export type Product = {
  id: string;
  category_id: string;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  base_price: number | null;
  sort_order: number;
  variants: Variant[];
  modifiers: Modifier[];
};
export type Deal = {
  id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  image_url: string | null;
};
export type Area = { id: string; name: string; fee: number };
export type Announcement = {
  enabled: boolean;
  text: string;
  subtext?: string;
  /** Free-delivery offer switch (Admin > Settings). Stored inside the announcement setting. */
  free_delivery?: boolean;
};
export type ShopInfo = {
  name: string;
  address: string;
  phones: string[];
  email: string;
  hours: string;
  whatsapp: string;
  accepting_orders: boolean;
};

const PUBLIC_STALE_TIME = 5 * 60_000;
const PUBLIC_GC_TIME = 30 * 60_000;

export const menuQuery = queryOptions({
  queryKey: ["menu"],
  staleTime: PUBLIC_STALE_TIME,
  gcTime: PUBLIC_GC_TIME,
  queryFn: async () => {
    const [cats, prods, mods] = await Promise.all([
      publicDb()
        .from("categories")
        .select("id,name,slug,icon,sort_order")
        .eq("is_active", true)
        .order("sort_order"),
      publicDb()
        .from("products")
        .select(
          "id,category_id,name,slug,description,image_url,base_price,sort_order,product_variants(id,name,price,sort_order),product_modifiers(modifier_id)",
        )
        .eq("is_active", true)
        .order("sort_order"),
      publicDb()
        .from("modifiers")
        .select("id,name,max_select,modifier_options(id,name,price,sort_order)")
        .eq("is_active", true),
    ]);
    if (cats.error) throw cats.error;
    if (prods.error) throw prods.error;
    if (mods.error) throw mods.error;
    const modMap = new Map<string, Modifier>(
      mods.data.map((m) => [
        m.id,
        {
          id: m.id,
          name: m.name,
          max_select: m.max_select,
          options: [...m.modifier_options].sort((a, b) => a.sort_order - b.sort_order),
        },
      ]),
    );
    const products: Product[] = prods.data.map((p) => ({
      id: p.id,
      category_id: p.category_id,
      name: p.name,
      slug: p.slug,
      description: p.description,
      image_url: p.image_url,
      base_price: p.base_price,
      sort_order: p.sort_order,
      variants: [...p.product_variants].sort((a, b) => a.sort_order - b.sort_order),
      modifiers: p.product_modifiers
        .map((pm) => modMap.get(pm.modifier_id))
        .filter((m): m is Modifier => !!m),
    }));
    return { categories: cats.data as Category[], products };
  },
});

export const dealsQuery = queryOptions({
  queryKey: ["deals"],
  staleTime: PUBLIC_STALE_TIME,
  gcTime: PUBLIC_GC_TIME,
  queryFn: async () => {
    const { data, error } = await publicDb()
      .from("deals")
      .select("id,name,slug,description,price,image_url")
      .eq("is_active", true)
      .order("sort_order");
    if (error) throw error;
    return data as Deal[];
  },
});

export const areasQuery = queryOptions({
  queryKey: ["areas"],
  staleTime: PUBLIC_STALE_TIME,
  gcTime: PUBLIC_GC_TIME,
  queryFn: async () => {
    const { data, error } = await publicDb()
      .from("delivery_areas")
      .select("id,name,fee")
      .eq("is_active", true)
      .order("sort_order")
      .order("name");
    if (error) throw error;
    return data as Area[];
  },
});

export const settingsQuery = queryOptions({
  queryKey: ["settings"],
  staleTime: PUBLIC_STALE_TIME,
  gcTime: PUBLIC_GC_TIME,
  queryFn: async () => {
    const { data, error } = await publicDb()
      .from("settings")
      .select("key,value")
      .in("key", ["announcement", "shop"]);
    if (error) throw error;
    const get = (k: string) => data.find((r) => r.key === k)?.value;
    return {
      announcement: (get("announcement") ?? null) as Announcement | null,
      shop: (get("shop") ?? null) as ShopInfo | null,
    };
  },
});

/** Pizza sub-categories shown together under one "Pizza" group in menu navigation. */
export const PIZZA_SLUGS = [
  "pizzas",
  "the-ultimate-pan",
  "the-thin-edge",
  "crown-crust",
  "yum-thin-crust",
  "double-decker-series",
];

export const isPizzaCategory = (slug: string) => PIZZA_SLUGS.includes(slug);

/**
 * The one category order used by the menu page, its tabs, the homepage and the POS:
 * pizza ranges first (they are the core product), then everything else in the order staff set
 * in Admin. Categories with no active products are left out so no tab leads to an empty page.
 */
export function orderedCategories(categories: Category[], products?: Product[]): Category[] {
  const visible = products
    ? categories.filter((c) => products.some((p) => p.category_id === c.id))
    : categories;
  return [...visible].sort((a, b) => {
    const pa = isPizzaCategory(a.slug);
    const pb = isPizzaCategory(b.slug);
    if (pa !== pb) return pa ? -1 : 1;
    return a.sort_order - b.sort_order || a.name.localeCompare(b.name);
  });
}

/**
 * Homepage picks without invented popularity data: the first item (by staff sort order) of each
 * category, preferring items that have their own uploaded photo.
 */
export function onePerCategory(categories: Category[], products: Product[]): Product[] {
  return orderedCategories(categories, products)
    .map((c) => {
      const items = products.filter((p) => p.category_id === c.id);
      return items.find((p) => p.image_url) ?? items[0];
    })
    .filter((p): p is Product => !!p);
}

export const formatRs = (n: number) => `Rs. ${n.toLocaleString("en-PK")}`;

export function productFromPrice(p: Product): number | null {
  if (p.variants.length) return Math.min(...p.variants.map((x) => x.price));
  return p.base_price;
}
