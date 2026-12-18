ALTER TABLE public.site_settings ADD COLUMN notify_new_listing boolean NOT NULL DEFAULT true;

CREATE TABLE public.souk_listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('machine','grinder')),
  brand text NOT NULL CHECK (length(btrim(brand)) BETWEEN 1 AND 60),
  model text NOT NULL DEFAULT '' CHECK (length(model) <= 80),
  groups smallint CHECK (groups BETWEEN 1 AND 4),
  condition text NOT NULL CHECK (condition IN ('like_new','good','needs_repair')),
  description text NOT NULL DEFAULT '' CHECK (length(description) <= 600),
  warranty_months smallint CHECK (warranty_months IN (1,3,6)),
  city text NOT NULL CHECK (length(btrim(city)) BETWEEN 1 AND 60),
  price_mad integer NOT NULL CHECK (price_mad BETWEEN 1 AND 100000000),
  photos text[] NOT NULL CHECK (cardinality(photos) BETWEEN 1 AND 6),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','sold','hidden_by_admin')),
  sold_at timestamptz,
  hidden_reason text CHECK (hidden_reason IS NULL OR length(hidden_reason) <= 300),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (kind = 'machine' OR groups IS NULL)
);
CREATE INDEX souk_listings_status_created_idx ON public.souk_listings (status, created_at DESC);
CREATE INDEX souk_listings_owner_created_idx ON public.souk_listings (owner_id, created_at DESC);
CREATE INDEX souk_listings_city_idx ON public.souk_listings (city);

GRANT SELECT ON public.souk_listings TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.souk_listings TO authenticated;
GRANT ALL ON public.souk_listings TO service_role;
ALTER TABLE public.souk_listings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "public reads visible listings" ON public.souk_listings FOR SELECT TO anon
  USING (status = 'active' OR (status = 'sold' AND sold_at > now() - interval '7 days'));
CREATE POLICY "members read visible, own or all as admin" ON public.souk_listings FOR SELECT TO authenticated
  USING (status = 'active' OR (status = 'sold' AND sold_at > now() - interval '7 days')
    OR owner_id = (SELECT auth.uid())
    OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "sellers add own listings" ON public.souk_listings FOR INSERT TO authenticated
  WITH CHECK (owner_id = (SELECT auth.uid()));
CREATE POLICY "sellers and admins update listings" ON public.souk_listings FOR UPDATE TO authenticated
  USING (owner_id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)))
  WITH CHECK (owner_id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "sellers and admins delete listings" ON public.souk_listings FOR DELETE TO authenticated
  USING (owner_id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

-- Counts creations even when the listing is deleted afterwards, so delete-and-repost cannot bypass the daily limit.
CREATE TABLE public.souk_listing_creations (
  owner_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX souk_listing_creations_owner_idx ON public.souk_listing_creations (owner_id, created_at DESC);
GRANT ALL ON public.souk_listing_creations TO service_role;
ALTER TABLE public.souk_listing_creations ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.souk_listing_creations IS 'Daily listing quota log; written only by souk_listings_guard().';

CREATE OR REPLACE FUNCTION public.souk_listings_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  uid uuid := auth.uid();
  is_admin boolean := uid IS NOT NULL AND public.has_role(uid, 'admin'::public.app_role);
  privileged boolean := uid IS NULL OR is_admin;
  prof record;
  is_tech boolean;
  photo text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.status := 'active'; NEW.sold_at := NULL; NEW.hidden_reason := NULL;
    NEW.created_at := now();
  ELSE
    NEW.id := OLD.id; NEW.owner_id := OLD.owner_id; NEW.created_at := OLD.created_at;
    IF NOT privileged THEN
      IF OLD.status = 'hidden_by_admin' AND NEW.status <> 'hidden_by_admin' THEN RAISE EXCEPTION 'hidden_by_admin'; END IF;
      IF NEW.status = 'hidden_by_admin' AND OLD.status <> 'hidden_by_admin' THEN RAISE EXCEPTION 'not_allowed'; END IF;
      NEW.hidden_reason := OLD.hidden_reason;
    END IF;
    IF NEW.status = 'sold' THEN
      NEW.sold_at := CASE WHEN OLD.status = 'sold' THEN OLD.sold_at ELSE now() END;
    ELSIF NEW.status = 'active' THEN
      NEW.sold_at := NULL; NEW.hidden_reason := NULL;
    END IF;
  END IF;
  NEW.updated_at := now();
  NEW.brand := btrim(NEW.brand); NEW.model := btrim(NEW.model); NEW.city := btrim(NEW.city); NEW.description := btrim(NEW.description);

  IF NEW.kind = 'grinder' THEN NEW.groups := NULL;
  ELSIF NEW.groups IS NULL THEN RAISE EXCEPTION 'groups_required'; END IF;

  SELECT account_type, profession, nullif(btrim(phone), '') AS phone INTO prof FROM public.profiles WHERE id = NEW.owner_id;
  is_tech := coalesce(prof.account_type = 'seeker'::public.account_type AND prof.profession = 'تقني آلات القهوة', false);
  IF NEW.warranty_months IS NOT NULL AND NOT is_tech THEN
    IF TG_OP = 'INSERT' OR NEW.warranty_months IS DISTINCT FROM OLD.warranty_months THEN RAISE EXCEPTION 'warranty_technician_only'; END IF;
    NEW.warranty_months := NULL;
  END IF;
  IF TG_OP = 'INSERT' AND prof.phone IS NULL THEN RAISE EXCEPTION 'phone_required'; END IF;

  FOREACH photo IN ARRAY NEW.photos LOOP
    IF photo !~ ('^' || NEW.owner_id::text || '/' || NEW.id::text || '/photo-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$') THEN
      RAISE EXCEPTION 'invalid_photo';
    END IF;
  END LOOP;
  IF (SELECT count(DISTINCT p) FROM unnest(NEW.photos) p) <> cardinality(NEW.photos) THEN RAISE EXCEPTION 'invalid_photo'; END IF;

  IF NOT privileged AND NEW.status = 'active' AND (TG_OP = 'INSERT' OR OLD.status <> 'active') THEN
    PERFORM pg_advisory_xact_lock(hashtextextended('souk_listing:' || NEW.owner_id::text, 0));
    IF (SELECT count(*) FROM public.souk_listings WHERE owner_id = NEW.owner_id AND status = 'active' AND id <> NEW.id) >= 20 THEN
      RAISE EXCEPTION 'active_limit';
    END IF;
    IF TG_OP = 'INSERT' THEN
      DELETE FROM public.souk_listing_creations WHERE created_at < now() - interval '3 days';
      IF (SELECT count(*) FROM public.souk_listing_creations WHERE owner_id = NEW.owner_id
            AND (created_at AT TIME ZONE 'Africa/Casablanca')::date = (now() AT TIME ZONE 'Africa/Casablanca')::date) >= 5 THEN
        RAISE EXCEPTION 'daily_limit';
      END IF;
      INSERT INTO public.souk_listing_creations (owner_id) VALUES (NEW.owner_id);
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER souk_listings_guard BEFORE INSERT OR UPDATE ON public.souk_listings
  FOR EACH ROW EXECUTE FUNCTION public.souk_listings_guard();

CREATE OR REPLACE FUNCTION public.souk_short_name(_name text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  SELECT CASE WHEN nullif(btrim(coalesce(_name, '')), '') IS NULL THEN 'بائع'
    ELSE split_part(btrim(_name), ' ', 1)
      || coalesce(' ' || left(nullif(split_part(regexp_replace(btrim(_name), '\s+', ' ', 'g'), ' ', 2), ''), 1) || '.', '') END;
$$;

-- Public store rows: seller identity comes from the account, never from the listing, and no number is exposed.
CREATE VIEW public.souk_public_listings AS
SELECT l.id, l.owner_id, l.kind, l.brand, l.model, l.groups, l.condition, l.description, l.city, l.price_mad,
  l.photos, l.status, l.sold_at, l.created_at, l.updated_at,
  CASE WHEN p.account_type = 'seeker'::public.account_type AND p.profession = 'تقني آلات القهوة' THEN l.warranty_months END AS warranty_months,
  public.souk_short_name(p.full_name) AS seller_name,
  CASE WHEN p.account_type = 'seeker'::public.account_type AND p.profession = 'تقني آلات القهوة' THEN 'technician'
       WHEN p.account_type = 'owner'::public.account_type THEN 'owner' ELSE 'user' END AS seller_type,
  p.city AS seller_city,
  (p.account_type = 'seeker'::public.account_type) AS seller_is_professional,
  (nullif(btrim(p.phone), '') IS NOT NULL) AS seller_has_phone
FROM public.souk_listings l JOIN public.profiles p ON p.id = l.owner_id
WHERE l.status = 'active' OR (l.status = 'sold' AND l.sold_at > now() - interval '7 days');
GRANT SELECT ON public.souk_public_listings TO anon, authenticated, service_role;

CREATE TABLE public.souk_phone_reveals (
  viewer_id uuid NOT NULL,
  seller_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  day date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (viewer_id, day, seller_id)
);
CREATE INDEX souk_phone_reveals_seller_idx ON public.souk_phone_reveals (seller_id);
GRANT ALL ON public.souk_phone_reveals TO service_role;
ALTER TABLE public.souk_phone_reveals ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.reveal_listing_phone(_listing_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  uid uuid := auth.uid();
  today date := (now() AT TIME ZONE 'Africa/Casablanca')::date;
  seller uuid; seller_phone text; used int;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'sign_in_required' USING ERRCODE = '42501'; END IF;
  SELECT l.owner_id, nullif(btrim(p.phone), '') INTO seller, seller_phone
    FROM public.souk_listings l JOIN public.profiles p ON p.id = l.owner_id
    WHERE l.id = _listing_id AND l.status = 'active';
  IF NOT FOUND OR seller_phone IS NULL THEN RAISE EXCEPTION 'phone_unavailable'; END IF;
  IF uid = seller THEN RETURN seller_phone; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('souk_reveal:' || uid::text, 0));
  IF EXISTS (SELECT 1 FROM public.souk_phone_reveals WHERE viewer_id = uid AND day = today AND seller_id = seller) THEN
    RETURN seller_phone;
  END IF;
  SELECT count(*) INTO used FROM public.souk_phone_reveals WHERE viewer_id = uid AND day = today;
  IF used >= 20 THEN RAISE EXCEPTION 'daily_limit'; END IF;
  INSERT INTO public.souk_phone_reveals (viewer_id, seller_id, day) VALUES (uid, seller, today);
  RETURN seller_phone;
END $$;
REVOKE EXECUTE ON FUNCTION public.reveal_listing_phone(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.reveal_listing_phone(uuid) TO authenticated, service_role;

CREATE TABLE public.souk_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.souk_listings(id) ON DELETE CASCADE,
  reporter_id uuid NOT NULL,
  reason text NOT NULL CHECK (reason IN ('scam','wrong_info','sold','other')),
  note text NOT NULL DEFAULT '' CHECK (length(note) <= 300),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (listing_id, reporter_id)
);
CREATE INDEX souk_reports_created_idx ON public.souk_reports (created_at DESC);
GRANT SELECT, INSERT, DELETE ON public.souk_reports TO authenticated;
GRANT ALL ON public.souk_reports TO service_role;
ALTER TABLE public.souk_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members report listings" ON public.souk_reports FOR INSERT TO authenticated
  WITH CHECK (reporter_id = (SELECT auth.uid()));
CREATE POLICY "admins read reports" ON public.souk_reports FOR SELECT TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "admins delete reports" ON public.souk_reports FOR DELETE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

CREATE OR REPLACE FUNCTION public.notify_admins_new_listing()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT COALESCE((SELECT notify_new_listing FROM site_settings WHERE id = 1), true) THEN RETURN NEW; END IF;
  INSERT INTO notifications(user_id, title, body, url)
  SELECT r.user_id, 'إعلان جديد فالسوق',
    left(NEW.brand || ' ' || NEW.model, 80) || ' — ' || NEW.price_mad || ' درهم — ' || NEW.city, '/admin/moderation'
  FROM user_roles r WHERE r.role = 'admin' AND r.user_id <> NEW.owner_id;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN RETURN NEW;
END $$;
CREATE TRIGGER souk_listings_notify_admins AFTER INSERT ON public.souk_listings
  FOR EACH ROW EXECUTE FUNCTION public.notify_admins_new_listing();

CREATE OR REPLACE FUNCTION public.notify_admins_new_report()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT COALESCE((SELECT notify_new_listing FROM site_settings WHERE id = 1), true) THEN RETURN NEW; END IF;
  INSERT INTO notifications(user_id, title, body, url)
  SELECT r.user_id, 'تبليغ على إعلان فالسوق',
    CASE NEW.reason WHEN 'scam' THEN 'نصب' WHEN 'wrong_info' THEN 'معلومات غالطة' WHEN 'sold' THEN 'تباعت' ELSE 'آخر' END,
    '/admin/moderation'
  FROM user_roles r WHERE r.role = 'admin' AND r.user_id <> NEW.reporter_id;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN RETURN NEW;
END $$;
CREATE TRIGGER souk_reports_notify_admins AFTER INSERT ON public.souk_reports
  FOR EACH ROW EXECUTE FUNCTION public.notify_admins_new_report();

CREATE OR REPLACE FUNCTION public.admin_moderate_listing(_id uuid, _action text, _reason text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  uid uuid := auth.uid();
  l record;
  reason text := left(btrim(coalesce(_reason, '')), 300);
BEGIN
  IF uid IS NULL OR NOT public.has_role(uid, 'admin'::public.app_role) THEN RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501'; END IF;
  SELECT * INTO l FROM public.souk_listings WHERE id = _id;
  IF NOT FOUND THEN RETURN false; END IF;
  IF _action = 'unhide' THEN
    UPDATE public.souk_listings SET status = 'active' WHERE id = _id;
    RETURN true;
  END IF;
  IF _action NOT IN ('hide', 'delete') THEN RAISE EXCEPTION 'invalid_action'; END IF;
  IF reason = '' THEN RAISE EXCEPTION 'reason_required'; END IF;
  IF _action = 'hide' THEN
    UPDATE public.souk_listings SET status = 'hidden_by_admin', hidden_reason = reason WHERE id = _id;
  ELSE
    DELETE FROM public.souk_listings WHERE id = _id;
  END IF;
  IF l.owner_id <> uid THEN
    INSERT INTO public.notifications(user_id, title, body, url)
    VALUES (l.owner_id,
      CASE _action WHEN 'hide' THEN 'تخبّى الإعلان ديالك فالسوق' ELSE 'تحذف الإعلان ديالك من السوق' END,
      left(l.brand || ' ' || l.model, 80) || ' — السبب: ' || reason, '/account#souk');
  END IF;
  RETURN true;
END $$;
REVOKE EXECUTE ON FUNCTION public.admin_moderate_listing(uuid, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_moderate_listing(uuid, text, text) TO authenticated, service_role;

CREATE POLICY "souk photos read own or admin" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'souk-photos' AND ((storage.foldername(name))[1] = (SELECT auth.uid())::text OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))));
CREATE POLICY "souk photos upload own or admin" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'souk-photos' AND ((storage.foldername(name))[1] = (SELECT auth.uid())::text OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))));
CREATE POLICY "souk photos delete own or admin" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'souk-photos' AND ((storage.foldername(name))[1] = (SELECT auth.uid())::text OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))));