import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://nlxrxcxlfzmvixwwkwcl.supabase.co";
const SUPABASE_SERVICE_ROLE_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5seHJ4Y3hsZnptdml4d3drd2NsIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5MjE2NjI0MywiZXhwIjoyMTA3NzQyMjQzfQ.ekpxpIMMkJtOn8qWIeViET6rFr88_cu2ouAyjxsZdQ4";

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

function slugify(text) {
  return text
    .toString()
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

async function run() {
  console.log("Starting menu sync...");

  // 1. Categories definition
  const categoryDefs = [
    { name: "THE ULTIMATE PAN", slug: "the-ultimate-pan", sort_order: 1 },
    { name: "THE THIN EDGE(STUFF CRUST)", slug: "the-thin-edge-stuff-crust", sort_order: 2 },
    { name: "YUM THIN CRUST", slug: "yum-thin-crust", sort_order: 3 },
    { name: "CROWN CRUST", slug: "crown-crust", sort_order: 4 },
    { name: "DOUBLE DECKER SERIES", slug: "double-decker-series", sort_order: 5 },
    { name: "YUM WRAPS", slug: "yum-wraps", sort_order: 6 },
    { name: "YUM BURGERS", slug: "yum-burgers", sort_order: 7 },
    { name: "WINGS", slug: "wings", sort_order: 8 },
    { name: "SIDE LINE", slug: "side-line", sort_order: 9 },
    { name: "PASTA", slug: "pasta", sort_order: 10 },
    { name: "SANDWICH", slug: "sandwich", sort_order: 11 },
    { name: "FRIES", slug: "fries", sort_order: 12 },
    { name: "CRISPY FRIED PIECE", slug: "crispy-fried-piece", sort_order: 13 },
    { name: "SHAWARMA", slug: "shawarma", sort_order: 14 },
    { name: "DRINK", slug: "drink", sort_order: 15 },
  ];

  const categoryMap = new Map();

  for (const cat of categoryDefs) {
    const { data: existing } = await supabase
      .from("categories")
      .select("id, name, slug")
      .eq("slug", cat.slug)
      .maybeSingle();

    if (existing) {
      categoryMap.set(cat.name, existing.id);
      console.log(`Category exists: ${cat.name} (${existing.id})`);
    } else {
      const { data: created, error } = await supabase
        .from("categories")
        .insert({
          name: cat.name,
          slug: cat.slug,
          sort_order: cat.sort_order,
          is_active: true,
        })
        .select("id")
        .single();
      if (error) {
        console.error(`Error inserting category ${cat.name}:`, error);
      } else {
        categoryMap.set(cat.name, created.id);
        console.log(`Created category: ${cat.name} (${created.id})`);
      }
    }
  }

  // 2. Menu Items & Variants definition
  const menuItems = [
    // 1. THE ULTIMATE PAN (Pizzas with sizes)
    {
      category: "THE ULTIMATE PAN",
      name: "CREAMY RANCH (SPECIAL)",
      base_price: null,
      variants: [
        { name: "Small", price: 600, sort_order: 1 },
        { name: "Medium", price: 1100, sort_order: 2 },
        { name: "Large", price: 1550, sort_order: 3 },
        { name: "Extra Large", price: 1999, sort_order: 4 },
      ],
    },
    {
      category: "THE ULTIMATE PAN",
      name: "BIHARI KABAB (SPECIAL)",
      base_price: null,
      variants: [
        { name: "Small", price: 600, sort_order: 1 },
        { name: "Medium", price: 1100, sort_order: 2 },
        { name: "Large", price: 1650, sort_order: 3 },
        { name: "Extra Large", price: 1999, sort_order: 4 },
      ],
    },
    {
      category: "THE ULTIMATE PAN",
      name: "CREAMY BLAST (SPECIAL)",
      base_price: null,
      variants: [
        { name: "Small", price: 600, sort_order: 1 },
        { name: "Medium", price: 1100, sort_order: 2 },
        { name: "Large", price: 1650, sort_order: 3 },
        { name: "Extra Large", price: 1999, sort_order: 4 },
      ],
    },
    {
      category: "THE ULTIMATE PAN",
      name: "PERI PERI BLAST",
      base_price: null,
      variants: [
        { name: "Small", price: 550, sort_order: 1 },
        { name: "Medium", price: 1050, sort_order: 2 },
        { name: "Large", price: 1550, sort_order: 3 },
        { name: "Extra Large", price: 1999, sort_order: 4 },
      ],
    },
    {
      category: "THE ULTIMATE PAN",
      name: "CHICKEN TIKKA",
      base_price: null,
      variants: [
        { name: "Small", price: 550, sort_order: 1 },
        { name: "Medium", price: 1050, sort_order: 2 },
        { name: "Large", price: 1550, sort_order: 3 },
        { name: "Extra Large", price: 1999, sort_order: 4 },
      ],
    },
    {
      category: "THE ULTIMATE PAN",
      name: "CHICKEN FAJITA",
      base_price: null,
      variants: [
        { name: "Medium", price: 1050, sort_order: 2 },
        { name: "Large", price: 1550, sort_order: 3 },
        { name: "Extra Large", price: 1999, sort_order: 4 },
      ],
    },

    // 2. THE THIN EDGE(STUFF CRUST)
    {
      category: "THE THIN EDGE(STUFF CRUST)",
      name: "Chicken Wrap",
      base_price: 349,
      variants: [{ name: "Extra Large", price: 1999, sort_order: 1 }],
    },
    {
      category: "THE THIN EDGE(STUFF CRUST)",
      name: "Beef Wrap",
      base_price: 399,
      variants: [{ name: "Extra Large", price: 1999, sort_order: 1 }],
    },
    {
      category: "THE THIN EDGE(STUFF CRUST)",
      name: "Zinger Wrap",
      base_price: 399,
      variants: [{ name: "Extra Large", price: 1999, sort_order: 1 }],
    },
    {
      category: "THE THIN EDGE(STUFF CRUST)",
      name: "Tandoori Wrap",
      base_price: 379,
      variants: [{ name: "Extra Large", price: 1999, sort_order: 1 }],
    },
    {
      category: "THE THIN EDGE(STUFF CRUST)",
      name: "Chicken Shawarma",
      base_price: 299,
      variants: [{ name: "Extra Large", price: 1999, sort_order: 1 }],
    },
    {
      category: "THE THIN EDGE(STUFF CRUST)",
      name: "Beef Shawarma",
      base_price: 349,
      variants: [{ name: "Extra Large", price: 1999, sort_order: 1 }],
    },

    // 3. YUM THIN CRUST
    {
      category: "YUM THIN CRUST",
      name: "Burger Combo",
      base_price: 599,
      variants: [{ name: "Extra Large", price: 1999, sort_order: 1 }],
    },
    {
      category: "YUM THIN CRUST",
      name: "Zinger Combo",
      base_price: 649,
      variants: [{ name: "Extra Large", price: 1999, sort_order: 1 }],
    },
    {
      category: "YUM THIN CRUST",
      name: "Family Deal",
      base_price: 1499,
      variants: [{ name: "Extra Large", price: 1999, sort_order: 1 }],
    },
    {
      category: "YUM THIN CRUST",
      name: "Loaded Fries Combo",
      base_price: 499,
      variants: [{ name: "Extra Large", price: 1999, sort_order: 1 }],
    },
    {
      category: "YUM THIN CRUST",
      name: "Student Deal",
      base_price: 499,
      variants: [{ name: "Extra Large", price: 1999, sort_order: 1 }],
    },

    // 5. DOUBLE DECKER SERIES
    { category: "DOUBLE DECKER SERIES", name: "Classic Beef Burger", base_price: 299 },
    { category: "DOUBLE DECKER SERIES", name: "Chicken Fillet Burger", base_price: 349 },
    { category: "DOUBLE DECKER SERIES", name: "Zinger Burger", base_price: 399 },
    { category: "DOUBLE DECKER SERIES", name: "Cheese Burger", base_price: 449 },
    { category: "DOUBLE DECKER SERIES", name: "Double Beef Burger", base_price: 599 },
    { category: "DOUBLE DECKER SERIES", name: "Mighty Zinger", base_price: 499 },

    // 6. YUM WRAPS
    { category: "YUM WRAPS", name: "Hot Wings 6 pcs", base_price: 449 },
    { category: "YUM WRAPS", name: "Hot Wings 12 pcs", base_price: 799 },
    { category: "YUM WRAPS", name: "Chicken Chilli Dry", base_price: 699 },
    { category: "YUM WRAPS", name: "Chicken Nuggets 9 pcs", base_price: 399 },
    { category: "YUM WRAPS", name: "Chicken Strips", base_price: 449 },

    // 7. YUM BURGERS
    { category: "YUM BURGERS", name: "French Fries Regular", base_price: 199 },
    { category: "YUM BURGERS", name: "French Fries Large", base_price: 299 },
    { category: "YUM BURGERS", name: "Loaded Fries", base_price: 399 },
    { category: "YUM BURGERS", name: "Mozzarella Sticks", base_price: 349 },
    { category: "YUM BURGERS", name: "Onion Rings", base_price: 249 },
    { category: "YUM BURGERS", name: "Garlic Bread", base_price: 299 },

    // 8. WINGS
    { category: "WINGS", name: "250ml Can", base_price: 120 },
    { category: "WINGS", name: "500ml Bottle", base_price: 180 },
    { category: "WINGS", name: "1 Litre Bottle", base_price: 280 },
    { category: "WINGS", name: "1.5 Litre Bottle", base_price: 380 },
  ];

  const pizzaProductIds = [];

  for (let i = 0; i < menuItems.length; i++) {
    const item = menuItems[i];
    const catId = categoryMap.get(item.category);
    if (!catId) {
      console.warn(`Category not found for item: ${item.name} (${item.category})`);
      continue;
    }

    const itemSlug = `${slugify(item.name)}-${slugify(item.category)}`;

    // Check if product exists by name & category
    const { data: existing } = await supabase
      .from("products")
      .select("id, name")
      .eq("name", item.name)
      .eq("category_id", catId)
      .maybeSingle();

    let productId;
    if (existing) {
      productId = existing.id;
      console.log(`Product already exists: ${item.name} (${productId})`);
      // Update base price
      await supabase
        .from("products")
        .update({
          base_price: item.base_price,
          is_active: true,
          sort_order: i + 1,
        })
        .eq("id", productId);
    } else {
      const { data: created, error } = await supabase
        .from("products")
        .insert({
          category_id: catId,
          name: item.name,
          slug: itemSlug,
          base_price: item.base_price,
          is_active: true,
          sort_order: i + 1,
        })
        .select("id")
        .single();

      if (error) {
        console.error(`Error inserting product ${item.name}:`, error);
        continue;
      }
      productId = created.id;
      console.log(`Inserted product: ${item.name} (${productId})`);
    }

    if (item.category === "THE ULTIMATE PAN") {
      pizzaProductIds.push(productId);
    }

    // Insert or update variants
    if (item.variants && item.variants.length > 0) {
      for (const v of item.variants) {
        const { data: existingVar } = await supabase
          .from("product_variants")
          .select("id")
          .eq("product_id", productId)
          .eq("name", v.name)
          .maybeSingle();

        if (existingVar) {
          await supabase
            .from("product_variants")
            .update({ price: v.price, sort_order: v.sort_order })
            .eq("id", existingVar.id);
        } else {
          await supabase.from("product_variants").insert({
            product_id: productId,
            name: v.name,
            price: v.price,
            sort_order: v.sort_order,
          });
          console.log(`  Added variant ${v.name} (Rs. ${v.price}) for ${item.name}`);
        }
      }
    }
  }

  // 3. Deals definition
  const deals = [
    {
      name: "WOW DEAL 1",
      slug: "wow-deal-1",
      price: 799,
      description: "Small Pizza + 4pc Hot Wings + 1.5L Drink",
      sort_order: 1,
    },
    {
      name: "WOW DEAL 2",
      slug: "wow-deal-2",
      price: 1499,
      description: "1 Medium Pizza + 4 Piece Bihari Roll + Regular Fries + 1 Litre Drink",
      sort_order: 2,
    },
    {
      name: "Deal 3",
      slug: "deal-3",
      price: 2199,
      description: "Large Pizza + 6pc Hot Wings + 2 Shawarma + Fries + 1L Drink",
      sort_order: 3,
    },
    {
      name: "Deal 4",
      slug: "deal-4",
      price: 1549,
      description: '10" Stuffed Crust Pizza + 1.5L Drink',
      sort_order: 4,
    },
    {
      name: "Deal 5",
      slug: "deal-5",
      price: 2249,
      description: "4 Zinger + Stuffed Crust Pizza + 1.5L Drink",
      sort_order: 5,
    },
    {
      name: "Deal 6",
      slug: "deal-6",
      price: 2449,
      description: "4 Zinger + Stuffed Crust Pizza + 1.5L Drink + Fries",
      sort_order: 6,
    },
  ];

  for (const d of deals) {
    const { data: existing } = await supabase
      .from("deals")
      .select("id")
      .eq("name", d.name)
      .maybeSingle();

    if (existing) {
      await supabase
        .from("deals")
        .update({
          price: d.price,
          description: d.description,
          is_active: true,
          sort_order: d.sort_order,
        })
        .eq("id", existing.id);
      console.log(`Updated deal: ${d.name}`);
    } else {
      await supabase.from("deals").insert({
        name: d.name,
        slug: d.slug,
        price: d.price,
        description: d.description,
        is_active: true,
        sort_order: d.sort_order,
      });
      console.log(`Created deal: ${d.name} (Rs. ${d.price})`);
    }
  }

  // 4. Modifiers (Pizza Extras)
  let modifierId;
  const { data: existingMod } = await supabase
    .from("modifiers")
    .select("id")
    .eq("name", "Pizza Extras")
    .maybeSingle();

  if (existingMod) {
    modifierId = existingMod.id;
  } else {
    const { data: createdMod, error } = await supabase
      .from("modifiers")
      .insert({
        name: "Pizza Extras",
        is_active: true,
        is_required: false,
        min_selections: 0,
        max_selections: 5,
      })
      .select("id")
      .single();
    if (!error && createdMod) modifierId = createdMod.id;
  }

  if (modifierId) {
    const extras = [
      { name: "Extra Cheese", price: 80, sort_order: 1 },
      { name: "Extra Chicken", price: 120, sort_order: 2 },
      { name: "Extra Sauce", price: 40, sort_order: 3 },
      { name: "Cold Drink", price: 120, sort_order: 4 },
    ];

    for (const opt of extras) {
      const { data: existingOpt } = await supabase
        .from("modifier_options")
        .select("id")
        .eq("modifier_id", modifierId)
        .eq("name", opt.name)
        .maybeSingle();

      if (existingOpt) {
        await supabase
          .from("modifier_options")
          .update({ price: opt.price, sort_order: opt.sort_order })
          .eq("id", existingOpt.id);
      } else {
        await supabase.from("modifier_options").insert({
          modifier_id: modifierId,
          name: opt.name,
          price: opt.price,
          sort_order: opt.sort_order,
        });
        console.log(`Added modifier option: ${opt.name} (Rs. ${opt.price})`);
      }
    }

    // Link modifier to all pizza products
    for (const pid of pizzaProductIds) {
      const { data: linked } = await supabase
        .from("product_modifiers")
        .select("product_id")
        .eq("product_id", pid)
        .eq("modifier_id", modifierId)
        .maybeSingle();

      if (!linked) {
        await supabase.from("product_modifiers").insert({
          product_id: pid,
          modifier_id: modifierId,
        });
      }
    }
  }

  console.log("Menu sync completed successfully!");
}

run().catch((err) => {
  console.error("Fatal error during sync:", err);
  process.exit(1);
});
