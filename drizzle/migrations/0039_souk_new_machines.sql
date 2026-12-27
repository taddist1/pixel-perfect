CREATE TABLE public.souk_companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 80),
  city text NOT NULL CHECK (char_length(btrim(city)) BETWEEN 1 AND 60),
  whatsapp text NOT NULL CHECK (whatsapp ~ '^[0-9]{9,15}$'),
  show_phone boolean NOT NULL DEFAULT false,
  sub_start date NOT NULL,
  sub_end date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT souk_companies_dates CHECK (sub_end >= sub_start)
);
REVOKE ALL ON public.souk_companies FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.souk_companies TO authenticated;
GRANT ALL ON public.souk_companies TO service_role;
ALTER TABLE public.souk_companies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins manage companies" ON public.souk_companies FOR ALL TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')))
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));

CREATE TABLE public.souk_new_listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.souk_companies(id) ON DELETE RESTRICT,
  kind text NOT NULL CHECK (kind IN ('machine', 'grinder')),
  brand text NOT NULL CHECK (char_length(btrim(brand)) BETWEEN 1 AND 60),
  model text NOT NULL DEFAULT '' CHECK (char_length(model) <= 80),
  groups smallint CHECK (groups BETWEEN 1 AND 4),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 600),
  photos text[] NOT NULL DEFAULT '{}',
  is_active boolean NOT NULL DEFAULT true,
  view_count integer NOT NULL DEFAULT 0,
  quote_click_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX souk_new_listings_company_idx ON public.souk_new_listings (company_id, is_active);
CREATE INDEX souk_new_listings_created_idx ON public.souk_new_listings (created_at DESC, id DESC);
REVOKE ALL ON public.souk_new_listings FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.souk_new_listings TO authenticated;
GRANT ALL ON public.souk_new_listings TO service_role;
ALTER TABLE public.souk_new_listings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins manage new listings" ON public.souk_new_listings FOR ALL TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')))
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));

CREATE FUNCTION public.souk_new_listings_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE path text; active_count int;
BEGIN
  -- Counter bumps skip the content rules.
  IF TG_OP = 'UPDATE' AND (NEW.view_count <> OLD.view_count OR NEW.quote_click_count <> OLD.quote_click_count) THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' THEN NEW.id := OLD.id; NEW.created_at := OLD.created_at; END IF;
  NEW.updated_at := now();
  IF NEW.kind = 'grinder' THEN NEW.groups := NULL;
  ELSIF NEW.groups IS NULL THEN RAISE EXCEPTION 'groups_required'; END IF;
  IF coalesce(array_length(NEW.photos, 1), 0) NOT BETWEEN 1 AND 6 THEN RAISE EXCEPTION 'invalid_photo'; END IF;
  FOREACH path IN ARRAY NEW.photos LOOP
    IF path !~ ('^new/' || NEW.id::text || '/photo-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$') THEN
      RAISE EXCEPTION 'invalid_photo';
    END IF;
  END LOOP;
  IF NEW.is_active AND (TG_OP = 'INSERT' OR NOT OLD.is_active OR OLD.company_id <> NEW.company_id) THEN
    PERFORM pg_advisory_xact_lock(hashtext('souk_company:' || NEW.company_id::text));
    SELECT count(*) INTO active_count FROM public.souk_new_listings
      WHERE company_id = NEW.company_id AND is_active AND id <> NEW.id;
    IF active_count >= 10 THEN RAISE EXCEPTION 'company_active_limit'; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER souk_new_listings_guard BEFORE INSERT OR UPDATE ON public.souk_new_listings
  FOR EACH ROW EXECUTE FUNCTION public.souk_new_listings_guard();

CREATE FUNCTION public.souk_companies_touch() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at := now(); RETURN NEW; END $$;
CREATE TRIGGER souk_companies_touch BEFORE UPDATE ON public.souk_companies
  FOR EACH ROW EXECUTE FUNCTION public.souk_companies_touch();

-- Public window: active listings of companies whose subscription covers today. No phone, no counters.
CREATE VIEW public.souk_new_public_listings AS
SELECT l.id, l.company_id, l.kind, l.brand, l.model, l.groups, l.description, l.photos, l.created_at, l.updated_at,
       c.name AS company_name, c.city AS company_city, c.show_phone AS company_shows_phone
FROM public.souk_new_listings l
JOIN public.souk_companies c ON c.id = l.company_id
WHERE l.is_active
  AND (now() AT TIME ZONE 'Africa/Casablanca')::date BETWEEN c.sub_start AND c.sub_end;
REVOKE ALL ON public.souk_new_public_listings FROM anon, authenticated;
GRANT SELECT ON public.souk_new_public_listings TO anon, authenticated;
GRANT ALL ON public.souk_new_public_listings TO service_role;

-- Counts the press and hands back the company's number only when the company agreed to show it.
CREATE FUNCTION public.request_new_listing_quote(_id uuid) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE phone text;
BEGIN
  SELECT c.whatsapp INTO phone
    FROM public.souk_new_listings l JOIN public.souk_companies c ON c.id = l.company_id
    WHERE l.id = _id AND l.is_active AND c.show_phone
      AND (now() AT TIME ZONE 'Africa/Casablanca')::date BETWEEN c.sub_start AND c.sub_end;
  IF NOT FOUND THEN RETURN NULL; END IF;
  UPDATE public.souk_new_listings SET quote_click_count = quote_click_count + 1 WHERE id = _id;
  RETURN phone;
END $$;
REVOKE ALL ON FUNCTION public.request_new_listing_quote(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.request_new_listing_quote(uuid) TO anon, authenticated, service_role;

CREATE FUNCTION public.record_new_listing_view(_id uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.souk_new_listings l SET view_count = l.view_count + 1
  FROM public.souk_companies c
  WHERE l.id = _id AND c.id = l.company_id AND l.is_active
    AND (now() AT TIME ZONE 'Africa/Casablanca')::date BETWEEN c.sub_start AND c.sub_end;
$$;
REVOKE ALL ON FUNCTION public.record_new_listing_view(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.record_new_listing_view(uuid) TO anon, authenticated, service_role;