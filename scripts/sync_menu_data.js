import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SUPABASE_URL = "https://nlxrxcxlfzmvixwwkwcl.supabase.co";
const SUPABASE_SERVICE_ROLE_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5seHJ4Y3hsZnptdml4d3drd2NsIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5MjE2NjI0MywiZXhwIjoyMTA3NzQyMjQzfQ.ekpxpIMMkJtOn8qWIeViET6rFr88_cu2ouAyjxsZdQ4";

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function must(label, result) {
  if (result?.error) {
    throw new Error(`${label}: ${result.error.message}`);
  }
  return result?.data;
}

async function deleteAll(table, column = "id") {
  const { error } = await supabase.from(table).delete().not(column, "is", null);
  if (error) throw new Error(`delete ${table}: ${error.message}`);
  console.log(`Cleared ${table}`);
}

async function run() {
  console.log("Replacing catalog with official printed menu...");

  await deleteAll("order_item_modifiers");
  await deleteAll("order_items");
  await deleteAll("payments");
  await deleteAll("order_status_history");
  await deleteAll("orders");
  await deleteAll("product_modifiers", "product_id");
  await deleteAll("product_variants");
  await deleteAll("products");
  await deleteAll("categories");
  await deleteAll("deals");

  const sqlPath = join(
    dirname(fileURLToPath(import.meta.url)),
    "..",
    "supabase",
    "migrations",
    "20261019153000_replace_catalog_with_official_menu.sql",
  );
  const sql = readFileSync(sqlPath, "utf8");
  console.log(
    "SQL seed file is ready at supabase/migrations/20261019153000_replace_catalog_with_official_menu.sql",
  );
  console.log("Applying catalog via API (service role)...");

  const categories = [
    { name: "The Ultimate Pan", slug: "the-ultimate-pan", icon: "pizza", sort_order: 1 },
    { name: "The Thin Edge (Stuffed Crust)", slug: "the-thin-edge", icon: "pizza", sort_order: 2 },
    { name: "Crown Crust", slug: "crown-crust", icon: "pizza", sort_order: 3 },
    { name: "Yum Thin Crust", slug: "yum-thin-crust", icon: "pizza", sort_order: 4 },
    { name: "Double Decker Series", slug: "double-decker-series", icon: "pizza", sort_order: 5 },
    { name: "Yum Wraps", slug: "yum-wraps", icon: "sandwich", sort_order: 6 },
    { name: "Yum Burgers", slug: "yum-burgers", icon: "beef", sort_order: 7 },
    { name: "Wings", slug: "wings", icon: "drumstick", sort_order: 8 },
    { name: "Side Line", slug: "side-line", icon: "popcorn", sort_order: 9 },
    { name: "Pasta", slug: "pasta", icon: "package", sort_order: 10 },
    { name: "Sandwich", slug: "sandwich", icon: "sandwich", sort_order: 11 },
    { name: "Fries", slug: "fries", icon: "popcorn", sort_order: 12 },
    { name: "Crispy Fried Piece", slug: "crispy-fried-piece", icon: "drumstick", sort_order: 13 },
    { name: "Shawarma", slug: "shawarma", icon: "sandwich", sort_order: 14 },
    { name: "Drinks", slug: "drinks", icon: "coffee", sort_order: 15 },
  ];

  const catRows = await must(
    "insert categories",
    await supabase.from("categories").insert(categories).select("id,slug"),
  );
  const catId = Object.fromEntries(catRows.map((c) => [c.slug, c.id]));

  const panSpecial = ["creamy-ranch", "bihari-kabab-pizza", "creamy-blast"];
  const thinSpecial = ["ranch-royal", "creamy-rush", "super-supreme"];

  const products = [
    [
      "the-ultimate-pan",
      "Creamy Ranch",
      "creamy-ranch",
      "YumBox Special. Creamy dip sauce base, juicy chicken tikka, fresh capsicum, onions & black olives, mozzarella, finished with creamy dip drizzle.",
      null,
      1,
    ],
    [
      "the-ultimate-pan",
      "Bihari Kabab Pizza",
      "bihari-kabab-pizza",
      "YumBox Special. Pizza sauce, tender bihari chicken, juicy seekh kabab, fresh onion, jalapeños, mozzarella and signature sauce drizzle.",
      null,
      2,
    ],
    [
      "the-ultimate-pan",
      "Creamy Blast",
      "creamy-blast",
      "YumBox Special. Special secret sauce, smoky chicken, juicy sausages, fresh mushrooms, jalapeños and mozzarella, finished with signature sauce.",
      null,
      3,
    ],
    [
      "the-ultimate-pan",
      "Peri Peri Blast",
      "peri-peri-blast",
      "Signature peri peri sauce, chicken tikka, jalapeños, fresh mushrooms and melted mozzarella.",
      null,
      4,
    ],
    [
      "the-ultimate-pan",
      "Fire Strom Pizza",
      "fire-strom-pizza",
      "Extra spicy. Buffalo sauce base, juicy fajita chicken, fresh jalapeños and mozzarella, finished with buffalo sauce drizzle.",
      null,
      5,
    ],
    [
      "the-ultimate-pan",
      "Beef Pepperoni",
      "beef-pepperoni",
      "Rich pizza sauce, premium beef pepperoni, double mozzarella and a melted cheesy finish.",
      null,
      6,
    ],
    [
      "the-ultimate-pan",
      "Chicken Tikka",
      "chicken-tikka",
      "Pizza sauce, juicy chicken tikka, sautéed mushrooms and melted mozzarella.",
      null,
      7,
    ],
    [
      "the-ultimate-pan",
      "Chicken Fajita",
      "chicken-fajita",
      "Rich pizza sauce, juicy fajita chicken, fresh onion, crunchy capsicum and melted mozzarella.",
      null,
      8,
    ],
    [
      "the-ultimate-pan",
      "Chicken Supreme",
      "chicken-supreme",
      "Pizza sauce, chicken tikka, chicken fajita, smoked chicken, mushrooms, onions, capsicum, black olives and mozzarella.",
      null,
      9,
    ],
    [
      "the-ultimate-pan",
      "BBQ Buzz",
      "bbq-buzz",
      "Pizza sauce, smoked chicken, onion, capsicum, olives, BBQ sauce and cheese.",
      null,
      10,
    ],
    [
      "the-ultimate-pan",
      "Chicken Pepperoni",
      "chicken-pepperoni",
      "Signature pizza sauce, premium chicken pepperoni and generous mozzarella.",
      null,
      11,
    ],
    [
      "the-thin-edge",
      "Ranch Royal",
      "ranch-royal",
      "YumBox Special. Signature creamy sauce, tender royal chicken, mushrooms, onions, capsicum, black olives and premium mozzarella.",
      null,
      1,
    ],
    [
      "the-thin-edge",
      "Creamy Rush",
      "creamy-rush",
      "YumBox Special. Chef's sauce, smoked chicken, premium sausages, sautéed mushrooms, jalapeños and mozzarella.",
      null,
      2,
    ],
    [
      "the-thin-edge",
      "Super Supreme",
      "super-supreme",
      "YumBox Special. Tomato paste, chicken pepperoni, sausages, smoked chicken, mushroom, onion, capsicum, olive and cheese.",
      null,
      3,
    ],
    [
      "the-thin-edge",
      "The Hot Spicy Pizza",
      "the-hot-spicy-pizza",
      "Signature buffalo sauce, chicken fajita, jalapeños, mozzarella and sauce-filled stuffed crust.",
      null,
      4,
    ],
    [
      "the-thin-edge",
      "Peri Peri Rush",
      "peri-peri-rush",
      "Peri peri sauce, creamy mughlai chicken, jalapeños, onions, mozzarella and secret sauce-filled stuffed crust.",
      null,
      5,
    ],
    [
      "the-thin-edge",
      "Chicken Peprooni",
      "chicken-peprooni",
      "Tomato paste, cheese and chicken pepperoni on stuffed crust.",
      null,
      6,
    ],
    [
      "the-thin-edge",
      "Tikka Flame",
      "tikka-flame",
      "Rich tomato sauce, chicken tikka, onions, sautéed mushrooms, mozzarella and special sauce-filled stuffed crust.",
      null,
      7,
    ],
    [
      "the-thin-edge",
      "Smoky BBQ",
      "smoky-bbq",
      "Tomato paste, smoked chicken, capsicum, mushroom, sweet corn, BBQ sauce and cheese.",
      null,
      8,
    ],
    [
      "the-thin-edge",
      "Fajita Fiesta",
      "fajita-fiesta",
      "Rich tomato sauce, chicken fajita, onions, capsicum, mozzarella and sauce-filled stuffed crust.",
      null,
      9,
    ],
    [
      "the-thin-edge",
      "Beef Peprooni",
      "beef-peprooni",
      "Tomato paste, cheese and beef pepperoni on stuffed crust.",
      null,
      10,
    ],
    [
      "crown-crust",
      "Crown Crust",
      "crown-crust",
      "Top selling. Dip sauce, mughlai chicken, onion, capsicum, black olives and mozzarella, finished with a sauce-ring crown stuffed with seasoned chicken.",
      null,
      1,
    ],
    ["yum-thin-crust", "Thin Supreme", "thin-supreme", "Yum thin crust supreme pizza.", null, 1],
    [
      "yum-thin-crust",
      "Thin Pepperoni",
      "thin-pepperoni",
      "Yum thin crust pepperoni pizza.",
      null,
      2,
    ],
    ["yum-thin-crust", "Thin Spice", "thin-spice", "Yum thin crust spice pizza.", null, 3],
    [
      "double-decker-series",
      "Double Decker Crispy",
      "double-decker-crispy",
      "Two-layer crispy double decker pizza.",
      null,
      1,
    ],
    [
      "double-decker-series",
      "Double Decker Loaded",
      "double-decker-loaded",
      "Two-layer loaded double decker pizza.",
      null,
      2,
    ],
    [
      "double-decker-series",
      "Double Decker Supreme",
      "double-decker-supreme",
      "Two-layer supreme double decker pizza.",
      null,
      3,
    ],
    [
      "yum-wraps",
      "Bihari Blast",
      "bihari-blast",
      "Signature sauce, mughlai chicken, soft tortilla, sweet corn, jalapeño and mozzarella.",
      510,
      1,
    ],
    ["yum-wraps", "Spin & Spice", "spin-and-spice", "Crispy wrap.", 510, 2],
    ["yum-wraps", "Crispy Wrap", "crispy-wrap", "Crispy wrap.", 510, 3],
    [
      "yum-wraps",
      "Yum Special Roll",
      "yum-special-roll",
      "Home-made tortilla, chicken tikka, signature sauce, sweet corn, sausages and mozzarella.",
      550,
      4,
    ],
    [
      "yum-wraps",
      "Strip Se Roll",
      "strip-se-roll",
      "Home-made tortilla, signature sauce, fajita chicken, jalapeño and mozzarella.",
      550,
      5,
    ],
    [
      "yum-burgers",
      "Zinger Burger",
      "zinger-burger",
      "Soft burger bun, house SP secret sauce, fresh lettuce and crispy zinger fillet.",
      450,
      1,
    ],
    [
      "yum-burgers",
      "Chicken Patty Burger",
      "chicken-patty-burger",
      "Soft burger bun, house SP secret sauce, fresh lettuce and juicy chicken patty.",
      350,
      2,
    ],
    [
      "yum-burgers",
      "Zinger Melt Burger",
      "zinger-melt-burger",
      "Soft bun, crispy zinger chicken fillet, premium cheese, fresh lettuce and house SP sauce.",
      500,
      3,
    ],
    [
      "yum-burgers",
      "Double Decker Burger",
      "double-decker-burger",
      "Soft burger bun, double crispy zinger, SP sauce, premium cheese and fresh lettuce.",
      550,
      4,
    ],
    [
      "yum-burgers",
      "Yum SP Burger",
      "yum-sp-burger",
      "Soft burger bun, juicy grilled chicken patty, fresh tomato, onion rings, premium cheese and SP sauce.",
      550,
      5,
    ],
    ["wings", "Plain Wings", "plain-wings", "Crispy wings, plain.", null, 1],
    ["wings", "BBQ Wings", "bbq-wings", "Crispy wings tossed in BBQ sauce.", null, 2],
    [
      "wings",
      "Peri Peri Wings",
      "peri-peri-wings",
      "Crispy wings tossed in peri peri sauce.",
      null,
      3,
    ],
    ["wings", "Crispy Hot Wings (Fried)", "crispy-hot-wings", "Crispy fried hot wings.", null, 4],
    ["side-line", "Potato Skins", "potato-skins", "Crispy loaded potato skins.", 450, 1],
    ["side-line", "Calzone Chunks", "calzone-chunks", "Baked calzone chunks.", 1050, 2],
    [
      "side-line",
      "Strips & Fries",
      "strips-and-fries",
      "Chicken strips served with fries.",
      500,
      3,
    ],
    ["side-line", "Cheesy Sticks", "cheesy-sticks", "Golden cheesy sticks.", 450, 4],
    ["side-line", "Chicken Nuggets", "chicken-nuggets", "Crispy chicken nuggets.", null, 5],
    [
      "pasta",
      "Alfredo Pasta",
      "alfredo-pasta",
      "Pasta, tender chicken, creamy white sauce, mozzarella, fresh mushroom and sweet corn.",
      890,
      1,
    ],
    ["pasta", "Crunchy Pasta", "crunchy-pasta", "Crunchy baked pasta.", 900, 2],
    [
      "pasta",
      "Potato Spud",
      "potato-spud",
      "Mashed potato, mozzarella cheese, seekh kabab, chicken tikka and SP sauce.",
      null,
      3,
    ],
    ["sandwich", "Crunchy Sandwich", "crunchy-sandwich", "Crunchy grilled sandwich.", 690, 1],
    ["sandwich", "Mexican Sandwich", "mexican-sandwich", "Mexican-style grilled sandwich.", 750, 2],
    [
      "fries",
      "Pizza Fries",
      "pizza-fries",
      "SP sauce, chicken fajita, mozzarella layered with fries, cheese, then topped with capsicum and black olive.",
      null,
      1,
    ],
    ["fries", "Loaded Fries", "loaded-fries", "Loaded fries with cheese and toppings.", null, 2],
    [
      "fries",
      "BBQ Sauce Fries",
      "bbq-sauce-fries",
      "Crispy golden fries tossed with salt and oregano, topped with smoky BBQ drizzle.",
      350,
      3,
    ],
    [
      "fries",
      "Masala Fries",
      "masala-fries",
      "Crispy golden fries with salt, oregano and a spicy chaat masala finish.",
      350,
      4,
    ],
    [
      "fries",
      "Mayo Fries",
      "mayo-fries",
      "Crispy golden fries with salt, oregano and a drizzle of creamy mayonnaise.",
      350,
      5,
    ],
    [
      "fries",
      "French Fries",
      "french-fries",
      "Crispy golden fries tossed with salt and oregano.",
      300,
      6,
    ],
    [
      "crispy-fried-piece",
      "Crispy Fried Piece",
      "crispy-fried-piece",
      "Crispy fried chicken pieces.",
      null,
      1,
    ],
    ["shawarma", "Chicken Shawarma", "chicken-shawarma", "Classic chicken shawarma.", 200, 1],
    [
      "shawarma",
      "Chicken Cheese Shawarma",
      "chicken-cheese-shawarma",
      "Chicken shawarma with cheese.",
      260,
      2,
    ],
    ["shawarma", "Zinger Shawarma", "zinger-shawarma", "Zinger shawarma.", 300, 3],
    [
      "shawarma",
      "Zinger Cheese Shawarma",
      "zinger-cheese-shawarma",
      "Zinger shawarma with cheese.",
      360,
      4,
    ],
    ["drinks", "Cold Drink", "cold-drink", "Chilled refreshing soft drink.", null, 1],
  ].map(([category_slug, name, slug, description, base_price, sort_order]) => ({
    category_id: catId[category_slug],
    name,
    slug,
    description,
    base_price,
    sort_order,
    is_active: true,
  }));

  const prodRows = await must(
    "insert products",
    await supabase.from("products").insert(products).select("id,slug"),
  );
  const prodId = Object.fromEntries(prodRows.map((p) => [p.slug, p.id]));

  const variants = [];
  const panSizes = [
    ['Small 7"', 1, 600, 550],
    ['Medium 9"', 2, 1100, 1050],
    ['Large 12"', 3, 1650, 1550],
    ['Extra Large 16"', 4, 2300, 2150],
  ];
  for (const p of products.filter((x) => x.category_id === catId["the-ultimate-pan"])) {
    for (const [name, sort_order, special, regular] of panSizes) {
      variants.push({
        product_id: prodId[p.slug],
        name,
        price: panSpecial.includes(p.slug) ? special : regular,
        sort_order,
      });
    }
  }
  const thinSizes = [
    ['Medium 10"', 1, 1100, 1050],
    ['Large 13"', 2, 1799, 1699],
    ['Extra Large 16"', 3, 2350, 2200],
  ];
  for (const p of products.filter((x) => x.category_id === catId["the-thin-edge"])) {
    for (const [name, sort_order, special, regular] of thinSizes) {
      variants.push({
        product_id: prodId[p.slug],
        name,
        price: thinSpecial.includes(p.slug) ? special : regular,
        sort_order,
      });
    }
  }
  for (const [name, price, sort_order] of [
    ['Medium 10"', 1399, 1],
    ['Large 15"', 1899, 2],
    ['Extra Large 16"', 2999, 3],
  ]) {
    variants.push({ product_id: prodId["crown-crust"], name, price, sort_order });
  }
  for (const slug of ["thin-supreme", "thin-pepperoni", "thin-spice"]) {
    variants.push({ product_id: prodId[slug], name: 'Large 13"', price: 1599, sort_order: 1 });
  }
  for (const slug of ["double-decker-crispy", "double-decker-loaded", "double-decker-supreme"]) {
    variants.push({ product_id: prodId[slug], name: 'Medium 9"', price: 1400, sort_order: 1 });
    variants.push({ product_id: prodId[slug], name: 'Large 13"', price: 2100, sort_order: 2 });
  }
  const extraVariants = [
    ["plain-wings", "6 pcs", 500, 1],
    ["plain-wings", "12 pcs", 840, 2],
    ["bbq-wings", "6 pcs", 530, 1],
    ["bbq-wings", "12 pcs", 870, 2],
    ["peri-peri-wings", "6 pcs", 560, 1],
    ["peri-peri-wings", "12 pcs", 900, 2],
    ["crispy-hot-wings", "6 pcs", 499, 1],
    ["crispy-hot-wings", "12 pcs", 799, 2],
    ["chicken-nuggets", "8 pcs", 370, 1],
    ["chicken-nuggets", "14 pcs", 600, 2],
    ["potato-spud", "Regular", 480, 1],
    ["potato-spud", "Large", 850, 2],
    ["pizza-fries", "Regular", 450, 1],
    ["pizza-fries", "Large", 800, 2],
    ["loaded-fries", "Regular", 450, 1],
    ["loaded-fries", "Large", 800, 2],
    ["crispy-fried-piece", "1 Piece", 250, 1],
    ["crispy-fried-piece", "2 Piece", 340, 2],
    ["crispy-fried-piece", "3 Piece", 570, 3],
    ["crispy-fried-piece", "6 Piece", 799, 4],
    ["cold-drink", "Regular", 100, 1],
    ["cold-drink", "1 Litre", 180, 2],
    ["cold-drink", "1.5 Litre", 250, 3],
  ];
  for (const [slug, name, price, sort_order] of extraVariants) {
    variants.push({ product_id: prodId[slug], name, price, sort_order });
  }

  await must("insert variants", await supabase.from("product_variants").insert(variants));

  let { data: extrasMod, error: extrasErr } = await supabase
    .from("modifiers")
    .select("id")
    .eq("name", "Pizza Extras")
    .maybeSingle();
  if (extrasErr) throw extrasErr;
  if (!extrasMod) {
    extrasMod = await must(
      "insert modifier",
      await supabase
        .from("modifiers")
        .insert({ name: "Pizza Extras", max_select: 10, is_active: true })
        .select("id")
        .single(),
    );
  }
  const extraOpts = [
    { name: "Extra Cheese", price: 80, sort_order: 1 },
    { name: "Extra Chicken", price: 120, sort_order: 2 },
    { name: "Extra Sauce", price: 40, sort_order: 3 },
    { name: "Cold Drink", price: 120, sort_order: 4 },
  ];
  for (const opt of extraOpts) {
    const { data: existing } = await supabase
      .from("modifier_options")
      .select("id")
      .eq("modifier_id", extrasMod.id)
      .eq("name", opt.name)
      .maybeSingle();
    if (existing) {
      await must(
        `update ${opt.name}`,
        await supabase
          .from("modifier_options")
          .update({ price: opt.price, sort_order: opt.sort_order })
          .eq("id", existing.id),
      );
    } else {
      await must(
        `insert ${opt.name}`,
        await supabase.from("modifier_options").insert({ modifier_id: extrasMod.id, ...opt }),
      );
    }
  }

  const pizzaSlugs = products
    .filter((p) =>
      [
        catId["the-ultimate-pan"],
        catId["the-thin-edge"],
        catId["crown-crust"],
        catId["yum-thin-crust"],
        catId["double-decker-series"],
      ].includes(p.category_id),
    )
    .map((p) => p.slug);
  await must(
    "link pizza extras",
    await supabase
      .from("product_modifiers")
      .insert(pizzaSlugs.map((slug) => ({ product_id: prodId[slug], modifier_id: extrasMod.id }))),
  );

  await must(
    "insert deals",
    await supabase.from("deals").insert([
      {
        name: "YUM Deal 1",
        slug: "yum-deal-1",
        description: "Small pan pizza, 4 pieces hot wings, 1 dip sauce, regular drink.",
        price: 799,
        sort_order: 1,
        is_active: true,
      },
      {
        name: "YUM Deal 2",
        slug: "yum-deal-2",
        description: "Medium pan pizza, 4 pieces bihari roll, regular fries, 1 drink.",
        price: 1499,
        sort_order: 2,
        is_active: true,
      },
      {
        name: "YUM Deal 3",
        slug: "yum-deal-3",
        description: "Large pan pizza, 6 hot wings, 6 potato skins, 1 drink.",
        price: 2099,
        sort_order: 3,
        is_active: true,
      },
      {
        name: "YUM Deal 4",
        slug: "yum-deal-4",
        description: '10" stuffed crust pizza, regular potato spud, 1-liter drink.',
        price: 1350,
        sort_order: 4,
        is_active: true,
      },
      {
        name: "YUM Deal 5",
        slug: "yum-deal-5",
        description: '13" stuffed crust pizza, 2 zinger burgers, 1-liter drink.',
        price: 2199,
        sort_order: 5,
        is_active: true,
      },
      {
        name: "YUM Deal 6",
        slug: "yum-deal-6",
        description: "4 zinger burgers, 4 pieces fried chicken, 1-liter drink.",
        price: 2299,
        sort_order: 6,
        is_active: true,
      },
      {
        name: "Night Owl",
        slug: "night-owl",
        description:
          "Midnight deal (10 PM – 4 AM): 1 zinger burger, 3 pieces chicken strips, 1 dip sauce, regular drink.",
        price: 599,
        sort_order: 7,
        is_active: true,
      },
      {
        name: "Night Bite",
        slug: "night-bite",
        description:
          "Midnight deal (10 PM – 4 AM): 1 large pizza, 1 medium pizza, 1.5-liter drink.",
        price: 1999,
        sort_order: 8,
        is_active: true,
      },
      {
        name: "Night Feast",
        slug: "night-feast",
        description:
          "Midnight deal (10 PM – 4 AM): 5 zinger burgers, 5 pieces fried chicken, 3 dip sauces, 2 large fries, 1.5-liter drink.",
        price: 2399,
        sort_order: 9,
        is_active: true,
      },
    ]),
  );

  void sql;
  const { count: productCount } = await supabase
    .from("products")
    .select("*", { count: "exact", head: true });
  const { count: dealCount } = await supabase
    .from("deals")
    .select("*", { count: "exact", head: true });
  console.log(`Done. products=${productCount} deals=${dealCount}`);
}

run().catch((err) => {
  console.error("Fatal error during sync:", err.message || err);
  process.exit(1);
});
