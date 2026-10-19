-- Testing-phase reset: hard-delete old catalog/test orders, seed official printed menu.

-- Free product/deal FKs on test orders (order children cascade from orders).
DELETE FROM public.order_item_modifiers;
DELETE FROM public.order_items;
DELETE FROM public.payments;
DELETE FROM public.order_status_history;
DELETE FROM public.orders;

DELETE FROM public.product_modifiers;
DELETE FROM public.product_variants;
DELETE FROM public.products;
DELETE FROM public.categories;
DELETE FROM public.deals;

INSERT INTO public.modifiers (name, max_select)
SELECT 'Pizza Extras', 10
WHERE NOT EXISTS (SELECT 1 FROM public.modifiers WHERE name = 'Pizza Extras');

INSERT INTO public.modifier_options (modifier_id, name, price, sort_order)
SELECT m.id, v.name, v.price, v.sort_order
FROM public.modifiers m
CROSS JOIN (
  VALUES
    ('Extra Cheese', 80, 1),
    ('Extra Chicken', 120, 2),
    ('Extra Sauce', 40, 3),
    ('Cold Drink', 120, 4)
) AS v(name, price, sort_order)
WHERE m.name = 'Pizza Extras'
  AND NOT EXISTS (
    SELECT 1 FROM public.modifier_options o
    WHERE o.modifier_id = m.id AND o.name = v.name
  );

INSERT INTO public.categories (name, slug, icon, sort_order) VALUES
  ('The Ultimate Pan', 'the-ultimate-pan', 'pizza', 1),
  ('The Thin Edge (Stuffed Crust)', 'the-thin-edge', 'pizza', 2),
  ('Crown Crust', 'crown-crust', 'pizza', 3),
  ('Yum Thin Crust', 'yum-thin-crust', 'pizza', 4),
  ('Double Decker Series', 'double-decker-series', 'pizza', 5),
  ('Yum Wraps', 'yum-wraps', 'sandwich', 6),
  ('Yum Burgers', 'yum-burgers', 'beef', 7),
  ('Wings', 'wings', 'drumstick', 8),
  ('Side Line', 'side-line', 'popcorn', 9),
  ('Pasta', 'pasta', 'package', 10),
  ('Sandwich', 'sandwich', 'sandwich', 11),
  ('Fries', 'fries', 'popcorn', 12),
  ('Crispy Fried Piece', 'crispy-fried-piece', 'drumstick', 13),
  ('Shawarma', 'shawarma', 'sandwich', 14),
  ('Drinks', 'drinks', 'coffee', 15);

INSERT INTO public.products (category_id, name, slug, description, base_price, sort_order)
SELECT c.id, v.name, v.slug, v.description, v.base_price, v.sort_order
FROM (
  VALUES
    -- The Ultimate Pan
    ('the-ultimate-pan', 'Creamy Ranch', 'creamy-ranch',
      'YumBox Special. Creamy dip sauce base, juicy chicken tikka, fresh capsicum, onions & black olives, mozzarella, finished with creamy dip drizzle.', NULL::int, 1),
    ('the-ultimate-pan', 'Bihari Kabab Pizza', 'bihari-kabab-pizza',
      'YumBox Special. Pizza sauce, tender bihari chicken, juicy seekh kabab, fresh onion, jalapeños, mozzarella and signature sauce drizzle.', NULL, 2),
    ('the-ultimate-pan', 'Creamy Blast', 'creamy-blast',
      'YumBox Special. Special secret sauce, smoky chicken, juicy sausages, fresh mushrooms, jalapeños and mozzarella, finished with signature sauce.', NULL, 3),
    ('the-ultimate-pan', 'Peri Peri Blast', 'peri-peri-blast',
      'Signature peri peri sauce, chicken tikka, jalapeños, fresh mushrooms and melted mozzarella.', NULL, 4),
    ('the-ultimate-pan', 'Fire Strom Pizza', 'fire-strom-pizza',
      'Extra spicy. Buffalo sauce base, juicy fajita chicken, fresh jalapeños and mozzarella, finished with buffalo sauce drizzle.', NULL, 5),
    ('the-ultimate-pan', 'Beef Pepperoni', 'beef-pepperoni',
      'Rich pizza sauce, premium beef pepperoni, double mozzarella and a melted cheesy finish.', NULL, 6),
    ('the-ultimate-pan', 'Chicken Tikka', 'chicken-tikka',
      'Pizza sauce, juicy chicken tikka, sautéed mushrooms and melted mozzarella.', NULL, 7),
    ('the-ultimate-pan', 'Chicken Fajita', 'chicken-fajita',
      'Rich pizza sauce, juicy fajita chicken, fresh onion, crunchy capsicum and melted mozzarella.', NULL, 8),
    ('the-ultimate-pan', 'Chicken Supreme', 'chicken-supreme',
      'Pizza sauce, chicken tikka, chicken fajita, smoked chicken, mushrooms, onions, capsicum, black olives and mozzarella.', NULL, 9),
    ('the-ultimate-pan', 'BBQ Buzz', 'bbq-buzz',
      'Pizza sauce, smoked chicken, onion, capsicum, olives, BBQ sauce and cheese.', NULL, 10),
    ('the-ultimate-pan', 'Chicken Pepperoni', 'chicken-pepperoni',
      'Signature pizza sauce, premium chicken pepperoni and generous mozzarella.', NULL, 11),

    -- The Thin Edge (Stuffed Crust)
    ('the-thin-edge', 'Ranch Royal', 'ranch-royal',
      'YumBox Special. Signature creamy sauce, tender royal chicken, mushrooms, onions, capsicum, black olives and premium mozzarella.', NULL, 1),
    ('the-thin-edge', 'Creamy Rush', 'creamy-rush',
      'YumBox Special. Chef''s sauce, smoked chicken, premium sausages, sautéed mushrooms, jalapeños and mozzarella.', NULL, 2),
    ('the-thin-edge', 'Super Supreme', 'super-supreme',
      'YumBox Special. Tomato paste, chicken pepperoni, sausages, smoked chicken, mushroom, onion, capsicum, olive and cheese.', NULL, 3),
    ('the-thin-edge', 'The Hot Spicy Pizza', 'the-hot-spicy-pizza',
      'Signature buffalo sauce, chicken fajita, jalapeños, mozzarella and sauce-filled stuffed crust.', NULL, 4),
    ('the-thin-edge', 'Peri Peri Rush', 'peri-peri-rush',
      'Peri peri sauce, creamy mughlai chicken, jalapeños, onions, mozzarella and secret sauce-filled stuffed crust.', NULL, 5),
    ('the-thin-edge', 'Chicken Peprooni', 'chicken-peprooni',
      'Tomato paste, cheese and chicken pepperoni on stuffed crust.', NULL, 6),
    ('the-thin-edge', 'Tikka Flame', 'tikka-flame',
      'Rich tomato sauce, chicken tikka, onions, sautéed mushrooms, mozzarella and special sauce-filled stuffed crust.', NULL, 7),
    ('the-thin-edge', 'Smoky BBQ', 'smoky-bbq',
      'Tomato paste, smoked chicken, capsicum, mushroom, sweet corn, BBQ sauce and cheese.', NULL, 8),
    ('the-thin-edge', 'Fajita Fiesta', 'fajita-fiesta',
      'Rich tomato sauce, chicken fajita, onions, capsicum, mozzarella and sauce-filled stuffed crust.', NULL, 9),
    ('the-thin-edge', 'Beef Peprooni', 'beef-peprooni',
      'Tomato paste, cheese and beef pepperoni on stuffed crust.', NULL, 10),

    -- Crown Crust / Thin Crust / Double Decker
    ('crown-crust', 'Crown Crust', 'crown-crust',
      'Top selling. Dip sauce, mughlai chicken, onion, capsicum, black olives and mozzarella, finished with a sauce-ring crown stuffed with seasoned chicken.', NULL, 1),
    ('yum-thin-crust', 'Thin Supreme', 'thin-supreme', 'Yum thin crust supreme pizza.', NULL, 1),
    ('yum-thin-crust', 'Thin Pepperoni', 'thin-pepperoni', 'Yum thin crust pepperoni pizza.', NULL, 2),
    ('yum-thin-crust', 'Thin Spice', 'thin-spice', 'Yum thin crust spice pizza.', NULL, 3),
    ('double-decker-series', 'Double Decker Crispy', 'double-decker-crispy', 'Two-layer crispy double decker pizza.', NULL, 1),
    ('double-decker-series', 'Double Decker Loaded', 'double-decker-loaded', 'Two-layer loaded double decker pizza.', NULL, 2),
    ('double-decker-series', 'Double Decker Supreme', 'double-decker-supreme', 'Two-layer supreme double decker pizza.', NULL, 3),

    -- Wraps
    ('yum-wraps', 'Bihari Blast', 'bihari-blast',
      'Signature sauce, mughlai chicken, soft tortilla, sweet corn, jalapeño and mozzarella.', 510, 1),
    ('yum-wraps', 'Spin & Spice', 'spin-and-spice', 'Crispy wrap.', 510, 2),
    ('yum-wraps', 'Crispy Wrap', 'crispy-wrap', 'Crispy wrap.', 510, 3),
    ('yum-wraps', 'Yum Special Roll', 'yum-special-roll',
      'Home-made tortilla, chicken tikka, signature sauce, sweet corn, sausages and mozzarella.', 550, 4),
    ('yum-wraps', 'Strip Se Roll', 'strip-se-roll',
      'Home-made tortilla, signature sauce, fajita chicken, jalapeño and mozzarella.', 550, 5),

    -- Burgers (upcoming items omitted)
    ('yum-burgers', 'Zinger Burger', 'zinger-burger',
      'Soft burger bun, house SP secret sauce, fresh lettuce and crispy zinger fillet.', 450, 1),
    ('yum-burgers', 'Chicken Patty Burger', 'chicken-patty-burger',
      'Soft burger bun, house SP secret sauce, fresh lettuce and juicy chicken patty.', 350, 2),
    ('yum-burgers', 'Zinger Melt Burger', 'zinger-melt-burger',
      'Soft bun, crispy zinger chicken fillet, premium cheese, fresh lettuce and house SP sauce.', 500, 3),
    ('yum-burgers', 'Double Decker Burger', 'double-decker-burger',
      'Soft burger bun, double crispy zinger, SP sauce, premium cheese and fresh lettuce.', 550, 4),
    ('yum-burgers', 'Yum SP Burger', 'yum-sp-burger',
      'Soft burger bun, juicy grilled chicken patty, fresh tomato, onion rings, premium cheese and SP sauce.', 550, 5),

    -- Wings
    ('wings', 'Plain Wings', 'plain-wings', 'Crispy wings, plain.', NULL, 1),
    ('wings', 'BBQ Wings', 'bbq-wings', 'Crispy wings tossed in BBQ sauce.', NULL, 2),
    ('wings', 'Peri Peri Wings', 'peri-peri-wings', 'Crispy wings tossed in peri peri sauce.', NULL, 3),
    ('wings', 'Crispy Hot Wings (Fried)', 'crispy-hot-wings', 'Crispy fried hot wings.', NULL, 4),

    -- Side line
    ('side-line', 'Potato Skins', 'potato-skins', 'Crispy loaded potato skins.', 450, 1),
    ('side-line', 'Calzone Chunks', 'calzone-chunks', 'Baked calzone chunks.', 1050, 2),
    ('side-line', 'Strips & Fries', 'strips-and-fries', 'Chicken strips served with fries.', 500, 3),
    ('side-line', 'Cheesy Sticks', 'cheesy-sticks', 'Golden cheesy sticks.', 450, 4),
    ('side-line', 'Chicken Nuggets', 'chicken-nuggets', 'Crispy chicken nuggets.', NULL, 5),

    -- Pasta (Potato Spud is printed under Pasta)
    ('pasta', 'Alfredo Pasta', 'alfredo-pasta',
      'Pasta, tender chicken, creamy white sauce, mozzarella, fresh mushroom and sweet corn.', 890, 1),
    ('pasta', 'Crunchy Pasta', 'crunchy-pasta', 'Crunchy baked pasta.', 900, 2),
    ('pasta', 'Potato Spud', 'potato-spud',
      'Mashed potato, mozzarella cheese, seekh kabab, chicken tikka and SP sauce.', NULL, 3),

    -- Sandwich
    ('sandwich', 'Crunchy Sandwich', 'crunchy-sandwich', 'Crunchy grilled sandwich.', 690, 1),
    ('sandwich', 'Mexican Sandwich', 'mexican-sandwich', 'Mexican-style grilled sandwich.', 750, 2),

    -- Fries
    ('fries', 'Pizza Fries', 'pizza-fries',
      'SP sauce, chicken fajita, mozzarella layered with fries, cheese, then topped with capsicum and black olive.', NULL, 1),
    ('fries', 'Loaded Fries', 'loaded-fries', 'Loaded fries with cheese and toppings.', NULL, 2),
    ('fries', 'BBQ Sauce Fries', 'bbq-sauce-fries',
      'Crispy golden fries tossed with salt and oregano, topped with smoky BBQ drizzle.', 350, 3),
    ('fries', 'Masala Fries', 'masala-fries',
      'Crispy golden fries with salt, oregano and a spicy chaat masala finish.', 350, 4),
    ('fries', 'Mayo Fries', 'mayo-fries',
      'Crispy golden fries with salt, oregano and a drizzle of creamy mayonnaise.', 350, 5),
    ('fries', 'French Fries', 'french-fries',
      'Crispy golden fries tossed with salt and oregano.', 300, 6),

    -- Crispy fried piece
    ('crispy-fried-piece', 'Crispy Fried Piece', 'crispy-fried-piece',
      'Crispy fried chicken pieces.', NULL, 1),

    -- Shawarma
    ('shawarma', 'Chicken Shawarma', 'chicken-shawarma', 'Classic chicken shawarma.', 200, 1),
    ('shawarma', 'Chicken Cheese Shawarma', 'chicken-cheese-shawarma', 'Chicken shawarma with cheese.', 260, 2),
    ('shawarma', 'Zinger Shawarma', 'zinger-shawarma', 'Zinger shawarma.', 300, 3),
    ('shawarma', 'Zinger Cheese Shawarma', 'zinger-cheese-shawarma', 'Zinger shawarma with cheese.', 360, 4),

    -- Drinks
    ('drinks', 'Cold Drink', 'cold-drink', 'Chilled refreshing soft drink.', NULL, 1)
) AS v(cat_slug, name, slug, description, base_price, sort_order)
JOIN public.categories c ON c.slug = v.cat_slug;

-- Ultimate Pan sizes: regular vs YumBox Special surcharge
INSERT INTO public.product_variants (product_id, name, price, sort_order)
SELECT p.id, v.size_name,
  CASE WHEN p.slug IN ('creamy-ranch', 'bihari-kabab-pizza', 'creamy-blast')
    THEN v.special_price ELSE v.regular_price END,
  v.sort_order
FROM public.products p
JOIN public.categories c ON c.id = p.category_id AND c.slug = 'the-ultimate-pan'
CROSS JOIN (
  VALUES
    ('Small 7"', 1, 600, 550),
    ('Medium 9"', 2, 1100, 1050),
    ('Large 12"', 3, 1650, 1550),
    ('Extra Large 16"', 4, 2300, 2150)
) AS v(size_name, sort_order, special_price, regular_price);

-- Thin Edge stuffed crust: no small
INSERT INTO public.product_variants (product_id, name, price, sort_order)
SELECT p.id, v.size_name,
  CASE WHEN p.slug IN ('ranch-royal', 'creamy-rush', 'super-supreme')
    THEN v.special_price ELSE v.regular_price END,
  v.sort_order
FROM public.products p
JOIN public.categories c ON c.id = p.category_id AND c.slug = 'the-thin-edge'
CROSS JOIN (
  VALUES
    ('Medium 10"', 1, 1100, 1050),
    ('Large 13"', 2, 1799, 1699),
    ('Extra Large 16"', 3, 2350, 2200)
) AS v(size_name, sort_order, special_price, regular_price);

INSERT INTO public.product_variants (product_id, name, price, sort_order)
SELECT p.id, v.size_name, v.price, v.sort_order
FROM public.products p
CROSS JOIN (
  VALUES
    ('Medium 10"', 1399, 1),
    ('Large 15"', 1899, 2),
    ('Extra Large 16"', 2999, 3)
) AS v(size_name, price, sort_order)
WHERE p.slug = 'crown-crust';

INSERT INTO public.product_variants (product_id, name, price, sort_order)
SELECT p.id, 'Large 13"', 1599, 1
FROM public.products p
WHERE p.slug IN ('thin-supreme', 'thin-pepperoni', 'thin-spice');

INSERT INTO public.product_variants (product_id, name, price, sort_order)
SELECT p.id, v.size_name, v.price, v.sort_order
FROM public.products p
CROSS JOIN (
  VALUES
    ('Medium 9"', 1400, 1),
    ('Large 13"', 2100, 2)
) AS v(size_name, price, sort_order)
WHERE p.slug IN ('double-decker-crispy', 'double-decker-loaded', 'double-decker-supreme');

INSERT INTO public.product_variants (product_id, name, price, sort_order)
SELECT p.id, v.size_name, v.price, v.sort_order
FROM public.products p
JOIN (
  VALUES
    ('plain-wings', '6 pcs', 500, 1),
    ('plain-wings', '12 pcs', 840, 2),
    ('bbq-wings', '6 pcs', 530, 1),
    ('bbq-wings', '12 pcs', 870, 2),
    ('peri-peri-wings', '6 pcs', 560, 1),
    ('peri-peri-wings', '12 pcs', 900, 2),
    ('crispy-hot-wings', '6 pcs', 499, 1),
    ('crispy-hot-wings', '12 pcs', 799, 2),
    ('chicken-nuggets', '8 pcs', 370, 1),
    ('chicken-nuggets', '14 pcs', 600, 2),
    ('potato-spud', 'Regular', 480, 1),
    ('potato-spud', 'Large', 850, 2),
    ('pizza-fries', 'Regular', 450, 1),
    ('pizza-fries', 'Large', 800, 2),
    ('loaded-fries', 'Regular', 450, 1),
    ('loaded-fries', 'Large', 800, 2),
    ('crispy-fried-piece', '1 Piece', 250, 1),
    ('crispy-fried-piece', '2 Piece', 340, 2),
    ('crispy-fried-piece', '3 Piece', 570, 3),
    ('crispy-fried-piece', '6 Piece', 799, 4),
    ('cold-drink', 'Regular', 100, 1),
    ('cold-drink', '1 Litre', 180, 2),
    ('cold-drink', '1.5 Litre', 250, 3)
) AS v(product_slug, size_name, price, sort_order) ON p.slug = v.product_slug;

INSERT INTO public.product_modifiers (product_id, modifier_id)
SELECT p.id, m.id
FROM public.products p
JOIN public.categories c ON c.id = p.category_id
JOIN public.modifiers m ON m.name = 'Pizza Extras'
WHERE c.slug IN (
  'the-ultimate-pan',
  'the-thin-edge',
  'crown-crust',
  'yum-thin-crust',
  'double-decker-series'
);

INSERT INTO public.deals (name, slug, description, price, sort_order) VALUES
  ('YUM Deal 1', 'yum-deal-1', 'Small pan pizza, 4 pieces hot wings, 1 dip sauce, regular drink.', 799, 1),
  ('YUM Deal 2', 'yum-deal-2', 'Medium pan pizza, 4 pieces bihari roll, regular fries, 1 drink.', 1499, 2),
  ('YUM Deal 3', 'yum-deal-3', 'Large pan pizza, 6 hot wings, 6 potato skins, 1 drink.', 2099, 3),
  ('YUM Deal 4', 'yum-deal-4', '10" stuffed crust pizza, regular potato spud, 1-liter drink.', 1350, 4),
  ('YUM Deal 5', 'yum-deal-5', '13" stuffed crust pizza, 2 zinger burgers, 1-liter drink.', 2199, 5),
  ('YUM Deal 6', 'yum-deal-6', '4 zinger burgers, 4 pieces fried chicken, 1-liter drink.', 2299, 6),
  ('Night Owl', 'night-owl', 'Midnight deal (10 PM – 4 AM): 1 zinger burger, 3 pieces chicken strips, 1 dip sauce, regular drink.', 599, 7),
  ('Night Bite', 'night-bite', 'Midnight deal (10 PM – 4 AM): 1 large pizza, 1 medium pizza, 1.5-liter drink.', 1999, 8),
  ('Night Feast', 'night-feast', 'Midnight deal (10 PM – 4 AM): 5 zinger burgers, 5 pieces fried chicken, 3 dip sauces, 2 large fries, 1.5-liter drink.', 2399, 9);
