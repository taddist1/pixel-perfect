ALTER TABLE public.profiles ADD COLUMN hide_phone boolean NOT NULL DEFAULT false;

CREATE OR REPLACE VIEW public.public_seekers AS
SELECT id, full_name, city, profession, experience_years, avatar_url, created_at,
  CASE WHEN btrim(profession) IN ('موزع القهوة','موزّع القهوة') THEN phone END AS phone,
  is_available, skills, company_name, distribution_products, distribution_brands, distribution_areas, order_terms, product_photos,
  (nullif(btrim(phone), '') IS NOT NULL) AS has_phone,
  (nullif(btrim(phone), '') IS NOT NULL AND (btrim(profession) IN ('موزع القهوة','موزّع القهوة') OR NOT hide_phone)) AS can_contact
FROM public.profiles
WHERE account_type = 'seeker'::public.account_type;

COMMENT ON VIEW public.public_seekers IS 'Public talent listing. phone is exposed only for coffee distributors; other numbers are fetched one at a time through reveal_seeker_phone().';

-- Raw profiles are no longer world-readable: owner or admin only.
DROP POLICY "seekers public read" ON public.profiles;
DROP POLICY "own profile select" ON public.profiles;
CREATE POLICY "own profile select" ON public.profiles FOR SELECT TO authenticated
USING ((select auth.uid()) = id OR (select public.has_role((select auth.uid()), 'admin'::public.app_role)));

CREATE TABLE public.phone_reveals (
  viewer_id uuid NOT NULL,
  seeker_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  day date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (viewer_id, day, seeker_id)
);
GRANT ALL ON public.phone_reveals TO service_role;
ALTER TABLE public.phone_reveals ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.phone_reveals IS 'Which talent numbers each account fetched per Morocco calendar day; written only by reveal_seeker_phone().';

CREATE FUNCTION public.reveal_seeker_phone(_seeker_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  today date := (now() AT TIME ZONE 'Africa/Casablanca')::date;
  p record;
  used int;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'sign_in_required' USING ERRCODE = '42501'; END IF;
  SELECT nullif(btrim(phone), '') AS phone, btrim(profession) IN ('موزع القهوة','موزّع القهوة') AS distributor, hide_phone
    INTO p FROM public.profiles WHERE id = _seeker_id AND account_type = 'seeker'::public.account_type;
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
END $$;
REVOKE EXECUTE ON FUNCTION public.reveal_seeker_phone(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.reveal_seeker_phone(uuid) TO authenticated, service_role;

CREATE TABLE public.quote_request_attempts (
  request_id uuid PRIMARY KEY,
  phone_key text NOT NULL,
  client_key text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.quote_request_attempts TO service_role;
ALTER TABLE public.quote_request_attempts ENABLE ROW LEVEL SECURITY;
CREATE INDEX quote_request_attempts_phone_idx ON public.quote_request_attempts (phone_key, created_at);
CREATE INDEX quote_request_attempts_client_idx ON public.quote_request_attempts (client_key, created_at);
COMMENT ON TABLE public.quote_request_attempts IS 'Short-lived spam throttle for guest quote requests; rows older than a day are purged on each claim.';

-- Returns 'ok', 'phone_limit' or 'client_limit'. A retry of the same request never counts twice.
CREATE FUNCTION public.claim_quote_request_slot(_request_id uuid, _phone_key text, _client_key text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE since timestamptz := now() - interval '1 hour';
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('quote_phone:' || _phone_key, 0));
  IF _client_key IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtextextended('quote_client:' || _client_key, 0));
  END IF;
  DELETE FROM public.quote_request_attempts WHERE created_at < now() - interval '1 day';
  IF EXISTS (SELECT 1 FROM public.quote_request_attempts WHERE request_id = _request_id) THEN RETURN 'ok'; END IF;
  IF (SELECT count(*) FROM public.quote_request_attempts WHERE phone_key = _phone_key AND created_at > since) >= 3 THEN
    RETURN 'phone_limit';
  END IF;
  IF _client_key IS NOT NULL AND
     (SELECT count(*) FROM public.quote_request_attempts WHERE client_key = _client_key AND created_at > since) >= 10 THEN
    RETURN 'client_limit';
  END IF;
  INSERT INTO public.quote_request_attempts (request_id, phone_key, client_key) VALUES (_request_id, _phone_key, _client_key);
  RETURN 'ok';
END $$;
REVOKE EXECUTE ON FUNCTION public.claim_quote_request_slot(uuid, text, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_quote_request_slot(uuid, text, text) TO service_role;