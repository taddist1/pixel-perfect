ALTER TABLE public.souk_listings ADD COLUMN phone_consent boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN public.souk_listings.phone_consent IS 'Seller with a hidden profile number accepted that buyers of this listing may request it.';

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
    -- Only the seller can give or withdraw consent for their own number.
    IF uid IS DISTINCT FROM OLD.owner_id THEN NEW.phone_consent := OLD.phone_consent; END IF;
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

  SELECT account_type, profession, nullif(btrim(phone), '') AS phone, hide_phone INTO prof FROM public.profiles WHERE id = NEW.owner_id;
  is_tech := coalesce(prof.account_type = 'seeker'::public.account_type AND prof.profession = 'تقني آلات القهوة', false);
  IF NEW.warranty_months IS NOT NULL AND NOT is_tech THEN
    IF TG_OP = 'INSERT' OR NEW.warranty_months IS DISTINCT FROM OLD.warranty_months THEN RAISE EXCEPTION 'warranty_technician_only'; END IF;
    NEW.warranty_months := NULL;
  END IF;
  IF TG_OP = 'INSERT' AND prof.phone IS NULL THEN RAISE EXCEPTION 'phone_required'; END IF;
  IF TG_OP = 'INSERT' AND coalesce(prof.hide_phone, false) AND NOT NEW.phone_consent THEN RAISE EXCEPTION 'phone_consent_required'; END IF;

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

CREATE OR REPLACE VIEW public.souk_public_listings AS
SELECT l.id, l.owner_id, l.kind, l.brand, l.model, l.groups, l.condition, l.description, l.city, l.price_mad,
  l.photos, l.status, l.sold_at, l.created_at, l.updated_at,
  CASE WHEN p.account_type = 'seeker'::public.account_type AND p.profession = 'تقني آلات القهوة' THEN l.warranty_months END AS warranty_months,
  public.souk_short_name(p.full_name) AS seller_name,
  CASE WHEN p.account_type = 'seeker'::public.account_type AND p.profession = 'تقني آلات القهوة' THEN 'technician'
       WHEN p.account_type = 'owner'::public.account_type THEN 'owner' ELSE 'user' END AS seller_type,
  p.city AS seller_city,
  (p.account_type = 'seeker'::public.account_type) AS seller_is_professional,
  (nullif(btrim(p.phone), '') IS NOT NULL AND (NOT p.hide_phone OR l.phone_consent)) AS seller_has_phone
FROM public.souk_listings l JOIN public.profiles p ON p.id = l.owner_id
WHERE l.status = 'active' OR (l.status = 'sold' AND l.sold_at > now() - interval '7 days');

CREATE OR REPLACE FUNCTION public.reveal_listing_phone(_listing_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  uid uuid := auth.uid();
  today date := (now() AT TIME ZONE 'Africa/Casablanca')::date;
  seller uuid; seller_phone text; used int;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'sign_in_required' USING ERRCODE = '42501'; END IF;
  SELECT l.owner_id, CASE WHEN l.owner_id = uid OR NOT p.hide_phone OR l.phone_consent THEN nullif(btrim(p.phone), '') END
    INTO seller, seller_phone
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

-- Tells the seller when an admin edits their listing or makes it visible again; hide and delete notices carry the reason.
CREATE OR REPLACE FUNCTION public.notify_seller_admin_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE uid uuid := auth.uid();
BEGIN
  IF uid IS NULL OR uid = NEW.owner_id OR NOT public.has_role(uid, 'admin'::public.app_role) THEN RETURN NEW; END IF;
  IF NEW.status = 'hidden_by_admin' THEN RETURN NEW; END IF;
  INSERT INTO public.notifications(user_id, title, body, url)
  VALUES (NEW.owner_id,
    CASE WHEN OLD.status = 'hidden_by_admin' THEN 'الإعلان ديالك رجع ظاهر فالسوق' ELSE 'الإدارة عدّلات الإعلان ديالك فالسوق' END,
    left(NEW.brand || ' ' || NEW.model, 80), '/account#souk');
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN RETURN NEW;
END $$;
CREATE TRIGGER souk_listings_notify_seller AFTER UPDATE ON public.souk_listings
  FOR EACH ROW EXECUTE FUNCTION public.notify_seller_admin_change();