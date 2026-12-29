CREATE OR REPLACE FUNCTION public.souk_store_counts()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  SELECT jsonb_build_object(
    'used', (SELECT count(*) FROM public.souk_public_listings WHERE status = 'active'),
    'new', (SELECT count(*) FROM public.souk_new_public_listings),
    'coffee', CASE
      WHEN public.can_see_coffee_products() THEN (SELECT count(*) FROM public.souk_coffee_public_products)
      ELSE 0
    END
  );
$function$;

REVOKE ALL ON FUNCTION public.souk_store_counts() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.souk_store_counts() TO anon, authenticated;