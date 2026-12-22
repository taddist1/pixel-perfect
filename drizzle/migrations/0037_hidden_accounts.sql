CREATE TABLE public.hidden_accounts (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  hidden_at timestamptz NOT NULL DEFAULT now(),
  hidden_by uuid
);
GRANT SELECT, INSERT, DELETE ON public.hidden_accounts TO authenticated;
GRANT ALL ON public.hidden_accounts TO service_role;
ALTER TABLE public.hidden_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read hidden accounts" ON public.hidden_accounts FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "admins hide accounts" ON public.hidden_accounts FOR INSERT TO authenticated
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "admins restore accounts" ON public.hidden_accounts FOR DELETE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

CREATE FUNCTION public.is_account_hidden(_user_id uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
  AS $$ SELECT EXISTS (SELECT 1 FROM public.hidden_accounts WHERE user_id = _user_id) $$;
REVOKE EXECUTE ON FUNCTION public.is_account_hidden(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.is_account_hidden(uuid) TO anon, authenticated, service_role;

-- Talents list and everything built on it.
CREATE OR REPLACE VIEW public.public_seekers AS
 SELECT id, full_name, city, profession, experience_years, avatar_url, created_at,
        CASE WHEN (btrim(profession) = ANY (ARRAY['موزع القهوة'::text, 'موزّع القهوة'::text])) THEN phone ELSE NULL::text END AS phone,
    is_available, skills, company_name, distribution_products, distribution_brands, distribution_areas, order_terms, product_photos,
    (NULLIF(btrim(phone), ''::text) IS NOT NULL) AS has_phone,
    ((NULLIF(btrim(phone), ''::text) IS NOT NULL) AND ((btrim(profession) = ANY (ARRAY['موزع القهوة'::text, 'موزّع القهوة'::text])) OR (NOT hide_phone))) AS can_contact
   FROM public.profiles
  WHERE account_type = 'seeker'::public.account_type AND NOT public.is_account_hidden(id);

-- Store.
CREATE OR REPLACE VIEW public.souk_public_listings AS
 SELECT l.id, l.owner_id, l.kind, l.brand, l.model, l.groups, l.condition, l.description, l.city, l.price_mad, l.photos, l.status, l.sold_at, l.created_at, l.updated_at,
        CASE WHEN ((p.account_type = 'seeker'::public.account_type) AND (p.profession = 'تقني آلات القهوة'::text)) THEN l.warranty_months ELSE NULL::smallint END AS warranty_months,
    COALESCE(NULLIF(btrim(p.full_name), ''::text), 'بائع'::text) AS seller_name,
        CASE
            WHEN ((p.account_type = 'seeker'::public.account_type) AND (p.profession = 'تقني آلات القهوة'::text)) THEN 'technician'::text
            WHEN (p.account_type = 'owner'::public.account_type) THEN 'owner'::text
            ELSE 'user'::text
        END AS seller_type,
    p.city AS seller_city,
    (p.account_type = 'seeker'::public.account_type) AS seller_is_professional,
    ((NULLIF(btrim(p.phone), ''::text) IS NOT NULL) AND ((NOT p.hide_phone) OR l.phone_consent)) AS seller_has_phone,
    p.profession AS seller_profession
   FROM public.souk_listings l JOIN public.profiles p ON p.id = l.owner_id
  WHERE ((l.status = 'active'::text) OR ((l.status = 'sold'::text) AND (l.sold_at > (now() - '7 days'::interval))))
    AND NOT public.is_account_hidden(l.owner_id);

DROP POLICY "public reads visible listings" ON public.souk_listings;
CREATE POLICY "public reads visible listings" ON public.souk_listings FOR SELECT TO anon
  USING (((status = 'active') OR (status = 'sold' AND sold_at > (now() - '7 days'::interval)))
    AND NOT public.is_account_hidden(owner_id));
DROP POLICY "members read visible, own or all as admin" ON public.souk_listings;
CREATE POLICY "members read visible, own or all as admin" ON public.souk_listings FOR SELECT TO authenticated
  USING ((((status = 'active') OR (status = 'sold' AND sold_at > (now() - '7 days'::interval)))
      AND NOT public.is_account_hidden(owner_id))
    OR owner_id = (select auth.uid())
    OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));

-- Jobs: the owner still sees their own.
DROP POLICY "jobs public read" ON public.jobs;
CREATE POLICY "jobs public read" ON public.jobs FOR SELECT TO anon, authenticated
  USING (owner_id = (select auth.uid()) OR NOT public.is_account_hidden(owner_id));

-- Phone numbers of a hidden account cannot be requested by others.
CREATE OR REPLACE FUNCTION public.reveal_listing_phone(_listing_id uuid)
 RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  uid uuid := auth.uid();
  today date := (now() AT TIME ZONE 'Africa/Casablanca')::date;
  seller uuid; seller_phone text; used int;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'sign_in_required' USING ERRCODE = '42501'; END IF;
  SELECT l.owner_id, CASE WHEN l.owner_id = uid OR NOT p.hide_phone OR l.phone_consent THEN nullif(btrim(p.phone), '') END
    INTO seller, seller_phone
    FROM public.souk_listings l JOIN public.profiles p ON p.id = l.owner_id
    WHERE l.id = _listing_id AND l.status = 'active'
      AND (l.owner_id = uid OR NOT public.is_account_hidden(l.owner_id));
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
END $function$;

CREATE OR REPLACE FUNCTION public.reveal_seeker_phone(_seeker_id uuid)
 RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  uid uuid := auth.uid();
  today date := (now() AT TIME ZONE 'Africa/Casablanca')::date;
  p record;
  used int;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'sign_in_required' USING ERRCODE = '42501'; END IF;
  SELECT nullif(btrim(phone), '') AS phone, btrim(profession) IN ('موزع القهوة','موزّع القهوة') AS distributor, hide_phone
    INTO p FROM public.profiles WHERE id = _seeker_id AND account_type = 'seeker'::public.account_type
      AND (id = uid OR NOT public.is_account_hidden(id));
  IF NOT FOUND OR p.phone IS NULL OR (p.hide_phone AND NOT coalesce(p.distributor, false) AND uid <> _seeker_id) THEN
    RAISE EXCEPTION 'phone_unavailable';
  END IF;
  IF uid = _seeker_id OR coalesce(p.distributor, false) THEN RETURN p.phone; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('phone_reveal:' || uid::text, 0));
  IF EXISTS (SELECT 1 FROM public.phone_reveals WHERE viewer_id = uid AND day = today AND seeker_id = _seeker_id) THEN
    RETURN p.phone;
  END IF;
  SELECT count(*) INTO used FROM public.phone_reveals WHERE viewer_id = uid AND day = today;
  IF used >= 20 THEN RAISE EXCEPTION 'daily_limit'; END IF;
  INSERT INTO public.phone_reveals (viewer_id, seeker_id, day) VALUES (uid, _seeker_id, today);
  RETURN p.phone;
END $function$;