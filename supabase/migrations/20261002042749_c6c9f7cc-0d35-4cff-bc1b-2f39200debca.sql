ALTER TYPE public.order_source ADD VALUE IF NOT EXISTS 'walk_in';
ALTER TYPE public.order_source ADD VALUE IF NOT EXISTS 'phone';
ALTER TYPE public.order_source ADD VALUE IF NOT EXISTS 'website';
ALTER TYPE public.order_type ADD VALUE IF NOT EXISTS 'walk_in';
ALTER TYPE public.order_status ADD VALUE IF NOT EXISTS 'accepted' AFTER 'pending';