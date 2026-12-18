-- Read-only checks against the live profile join; run with the database read tool.
-- Each result must be true; a missing public fixture is not a passing check.
SELECT 'seller name comes from the listing owner profile without abbreviation' AS rule,
  count(*) > 0 AND bool_and(v.seller_name = coalesce(nullif(btrim(p.full_name), ''), 'بائع')) AS passed
FROM public.souk_public_listings v JOIN public.profiles p ON p.id = v.owner_id
UNION ALL
SELECT 'seller profession comes from the listing owner profile',
  count(*) > 0 AND bool_and(v.seller_profession IS NOT DISTINCT FROM p.profession)
FROM public.souk_public_listings v JOIN public.profiles p ON p.id = v.owner_id
UNION ALL
SELECT 'seller city comes from the listing owner profile',
  count(*) > 0 AND bool_and(v.seller_city IS NOT DISTINCT FROM p.city)
FROM public.souk_public_listings v JOIN public.profiles p ON p.id = v.owner_id
UNION ALL
SELECT 'public store does not expose seller phone numbers',
  NOT EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'souk_public_listings'
      AND column_name ILIKE '%phone%' AND column_name <> 'seller_has_phone');