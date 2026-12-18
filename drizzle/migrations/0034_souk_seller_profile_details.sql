CREATE OR REPLACE VIEW public.souk_public_listings AS
SELECT l.id, l.owner_id, l.kind, l.brand, l.model, l.groups, l.condition, l.description, l.city, l.price_mad, l.photos, l.status, l.sold_at, l.created_at, l.updated_at,
CASE WHEN p.account_type = 'seeker'::public.account_type AND p.profession = 'تقني آلات القهوة' THEN l.warranty_months ELSE NULL::smallint END AS warranty_months,
COALESCE(NULLIF(btrim(p.full_name), ''), 'بائع') AS seller_name,
CASE WHEN p.account_type = 'seeker'::public.account_type AND p.profession = 'تقني آلات القهوة' THEN 'technician' WHEN p.account_type = 'owner'::public.account_type THEN 'owner' ELSE 'user' END AS seller_type,
p.city AS seller_city,
p.account_type = 'seeker'::public.account_type AS seller_is_professional,
(NULLIF(btrim(p.phone), '') IS NOT NULL AND (NOT p.hide_phone OR l.phone_consent)) AS seller_has_phone,
p.profession AS seller_profession
FROM public.souk_listings l JOIN public.profiles p ON p.id = l.owner_id
WHERE l.status = 'active' OR (l.status = 'sold' AND l.sold_at > now() - interval '7 days');