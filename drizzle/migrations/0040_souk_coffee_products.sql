CREATE TABLE public.souk_coffee_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.souk_companies(id) ON DELETE RESTRICT,
  kind text NOT NULL CHECK (kind IN ('beans', 'ground', 'capsules', 'pods', 'other')),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 80),
  quantity text NOT NULL CHECK (char_length(btrim(quantity)) BETWEEN 1 AND 40),
  min_order text NOT NULL CHECK (char_length(btrim(min_order)) BETWEEN 1 AND 40),
  origin text NOT NULL DEFAULT '' CHECK (char_length(origin) <= 80),
  roast text CHECK (roast IN ('light', 'medium', 'dark')),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 600),
  photos text[] NOT NULL DEFAULT '{}',
  is_active boolean NOT NULL DEFAULT true,
  view_count integer NOT NULL DEFAULT 0,
  quote_click_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX souk_coffee_products_company_idx ON public.souk_coffee_products (company_id, is_active);
CREATE INDEX souk_coffee_products_created_idx ON public.souk_coffee_products (created_at DESC, id DESC);
REVOKE ALL ON public.souk_coffee_products FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.souk_coffee_products TO authenticated;
GRANT ALL ON public.souk_coffee_products TO service_role;
ALTER TABLE public.souk_coffee_products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins manage coffee products" ON public.souk_coffee_products FOR ALL TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')))
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));

CREATE FUNCTION public.souk_coffee_products_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE path text; active_count int;
BEGIN
  -- Pure counter bumps skip the content rules.
  IF TG_OP = 'UPDATE' AND (to_jsonb(NEW) - 'view_count' - 'quote_click_count') = (to_jsonb(OLD) - 'view_count' - 'quote_click_count') THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' THEN NEW.id := OLD.id; NEW.created_at := OLD.created_at; END IF;
  NEW.updated_at := now();
  IF coalesce(array_length(NEW.photos, 1), 0) NOT BETWEEN 1 AND 6 THEN RAISE EXCEPTION 'invalid_photo'; END IF;
  FOREACH path IN ARRAY NEW.photos LOOP
    IF path !~ ('^coffee/' || NEW.id::text || '/photo-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$') THEN
      RAISE EXCEPTION 'invalid_photo';
    END IF;
  END LOOP;
  IF NEW.is_active AND (TG_OP = 'INSERT' OR NOT OLD.is_active OR OLD.company_id <> NEW.company_id) THEN
    PERFORM pg_advisory_xact_lock(hashtext('souk_company_coffee:' || NEW.company_id::text));
    SELECT count(*) INTO active_count FROM public.souk_coffee_products
      WHERE company_id = NEW.company_id AND is_active AND id <> NEW.id;
    IF active_count >= 20 THEN RAISE EXCEPTION 'company_coffee_limit'; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER souk_coffee_products_guard BEFORE INSERT OR UPDATE ON public.souk_coffee_products
  FOR EACH ROW EXECUTE FUNCTION public.souk_coffee_products_guard();

-- Who may see coffee products: signed-in coffee distributors, machine technicians, and admins.
CREATE FUNCTION public.can_see_coffee_products() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NOT NULL AND (
    public.has_role(auth.uid(), 'admin')
    OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.profession IN ('موزع القهوة', 'تقني آلات القهوة'))
  );
$$;
REVOKE ALL ON FUNCTION public.can_see_coffee_products() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_see_coffee_products() TO authenticated, service_role;

-- The only read window: allowed viewers, active products, running subscription. No phone, no counters.
CREATE VIEW public.souk_coffee_public_products AS
SELECT p.id, p.company_id, p.kind, p.name, p.quantity, p.min_order, p.origin, p.roast, p.description, p.photos, p.created_at, p.updated_at,
       c.name AS company_name, c.city AS company_city, c.show_phone AS company_shows_phone
FROM public.souk_coffee_products p
JOIN public.souk_companies c ON c.id = p.company_id
WHERE p.is_active
  AND (now() AT TIME ZONE 'Africa/Casablanca')::date BETWEEN c.sub_start AND c.sub_end
  AND (SELECT public.can_see_coffee_products());
REVOKE ALL ON public.souk_coffee_public_products FROM anon, authenticated;
GRANT SELECT ON public.souk_coffee_public_products TO authenticated;
GRANT ALL ON public.souk_coffee_public_products TO service_role;

-- Counts the press and hands back the company's number only to allowed viewers and only with the company's consent.
CREATE FUNCTION public.request_coffee_product_quote(_id uuid) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE phone text;
BEGIN
  IF NOT public.can_see_coffee_products() THEN RETURN NULL; END IF;
  SELECT c.whatsapp INTO phone
    FROM public.souk_coffee_products p JOIN public.souk_companies c ON c.id = p.company_id
    WHERE p.id = _id AND p.is_active AND c.show_phone
      AND (now() AT TIME ZONE 'Africa/Casablanca')::date BETWEEN c.sub_start AND c.sub_end;
  IF NOT FOUND THEN RETURN NULL; END IF;
  UPDATE public.souk_coffee_products SET quote_click_count = quote_click_count + 1 WHERE id = _id;
  RETURN phone;
END $$;
REVOKE ALL ON FUNCTION public.request_coffee_product_quote(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.request_coffee_product_quote(uuid) TO authenticated, service_role;

CREATE FUNCTION public.record_coffee_product_view(_id uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.souk_coffee_products p SET view_count = p.view_count + 1
  FROM public.souk_companies c
  WHERE p.id = _id AND c.id = p.company_id AND p.is_active
    AND (now() AT TIME ZONE 'Africa/Casablanca')::date BETWEEN c.sub_start AND c.sub_end
    AND public.can_see_coffee_products();
$$;
REVOKE ALL ON FUNCTION public.record_coffee_product_view(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.record_coffee_product_view(uuid) TO authenticated, service_role;

-- Photos of a coffee product are readable only by someone who can read that product right now.
DROP POLICY "souk photos read own or admin" ON storage.objects;
CREATE POLICY "souk photos read own or admin" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'souk-photos' AND (
    (storage.foldername(name))[1] = (SELECT auth.uid())::text
    OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
    OR ((storage.foldername(name))[1] = 'coffee' AND EXISTS (
      SELECT 1 FROM public.souk_coffee_public_products v
      WHERE v.id::text = (storage.foldername(name))[2] AND name = ANY (v.photos)))
  ));