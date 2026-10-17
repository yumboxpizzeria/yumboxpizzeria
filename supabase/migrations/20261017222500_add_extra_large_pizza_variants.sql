-- Migration: Add Extra Large (XL) pizza variants
-- Safely inserts 'Extra Large' variant for all pizza products that don't already have one

INSERT INTO public.product_variants (product_id, name, price, sort_order)
SELECT p.id, 'Extra Large', 1999, 4
FROM public.products p
JOIN public.categories c ON c.id = p.category_id AND (
  c.slug = 'pizzas' OR 
  c.slug = 'crown-crust' OR 
  c.name ILIKE '%pan%' OR 
  c.name ILIKE '%pizza%' OR 
  c.name ILIKE '%crust%'
)
WHERE NOT EXISTS (
  SELECT 1 FROM public.product_variants pv
  WHERE pv.product_id = p.id AND (pv.name ILIKE '%extra%' OR pv.name ILIKE '%xl%')
);
