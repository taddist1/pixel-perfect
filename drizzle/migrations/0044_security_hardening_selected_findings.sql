-- 1. Hidden-account check moves out of the API-exposed schema (policies and views keep working: they reference it by OID).
CREATE SCHEMA IF NOT EXISTS private;
GRANT USAGE ON SCHEMA private TO anon, authenticated, service_role;
ALTER FUNCTION public.is_account_hidden(uuid) SET SCHEMA private;

CREATE OR REPLACE FUNCTION public.reveal_listing_phone(_listing_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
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
      AND (l.owner_id = uid OR NOT private.is_account_hidden(l.owner_id));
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
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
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
      AND (id = uid OR NOT private.is_account_hidden(id));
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

-- 2. An admin can never hide themselves or another admin, even with a direct write.
DROP POLICY "admins hide accounts" ON public.hidden_accounts;
CREATE POLICY "admins hide accounts" ON public.hidden_accounts FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
    AND user_id <> (SELECT auth.uid())
    AND NOT public.has_role(user_id, 'admin'::public.app_role));

-- 3. An admin cannot delete the trust adjustment on their own account.
DROP POLICY "admins delete adjustments" ON public.trust_adjustments;
CREATE POLICY "admins delete adjustments" ON public.trust_adjustments FOR DELETE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)) AND seeker_id <> (SELECT auth.uid()));

-- 4. Filled jobs are read only by their owner and admins.
DROP POLICY "jobs public read" ON public.jobs;
CREATE POLICY "jobs public read" ON public.jobs FOR SELECT TO anon, authenticated
  USING (owner_id = (SELECT auth.uid())
    OR (NOT is_filled AND NOT private.is_account_hidden(owner_id)));
CREATE POLICY "admins read all jobs" ON public.jobs FOR SELECT TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

-- 5. Members may only mark their own notifications read; the push claim stays with the server.
REVOKE UPDATE ON public.notifications FROM authenticated, anon;
GRANT UPDATE (read_at) ON public.notifications TO authenticated;

-- 6. Creation dates always come from the database for direct API writes.
CREATE OR REPLACE FUNCTION public.pin_created_at() RETURNS trigger
 LANGUAGE plpgsql SET search_path TO 'public' AS $function$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN NEW.created_at := now(); ELSE NEW.created_at := OLD.created_at; END IF;
  RETURN NEW;
END $function$;
REVOKE EXECUTE ON FUNCTION public.pin_created_at() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER reviews_pin_created_at BEFORE INSERT OR UPDATE ON public.reviews FOR EACH ROW EXECUTE FUNCTION public.pin_created_at();
CREATE TRIGGER souk_reports_pin_created_at BEFORE INSERT OR UPDATE ON public.souk_reports FOR EACH ROW EXECUTE FUNCTION public.pin_created_at();
CREATE TRIGGER jobs_pin_created_at BEFORE INSERT OR UPDATE ON public.jobs FOR EACH ROW EXECUTE FUNCTION public.pin_created_at();
CREATE TRIGGER profiles_pin_created_at BEFORE INSERT OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.pin_created_at();

-- 7. The requester of an emergency call can only close it; assignment stays with accept_service_call.
CREATE OR REPLACE FUNCTION public.service_calls_owner_guard() RETURNS trigger
 LANGUAGE plpgsql SET search_path TO 'public' AS $function$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  IF NEW.status <> 'closed' OR (to_jsonb(NEW) - 'status') <> (to_jsonb(OLD) - 'status') THEN
    RAISE EXCEPTION 'only closing is allowed';
  END IF;
  RETURN NEW;
END $function$;
REVOKE EXECUTE ON FUNCTION public.service_calls_owner_guard() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER service_calls_owner_guard BEFORE UPDATE ON public.service_calls FOR EACH ROW EXECUTE FUNCTION public.service_calls_owner_guard();

-- 8. A job request is answered once: no later change of decision or reply.
CREATE OR REPLACE FUNCTION public.job_requests_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.seeker_id <> OLD.seeker_id OR NEW.owner_id <> OLD.owner_id OR NEW.message <> OLD.message OR NEW.owner_name <> OLD.owner_name OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'not allowed';
  END IF;
  IF OLD.status <> 'pending' AND (NEW.status IS DISTINCT FROM OLD.status OR NEW.reply IS DISTINCT FROM OLD.reply) THEN
    RAISE EXCEPTION 'request already answered';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status NOT IN ('accepted', 'declined') THEN
    RAISE EXCEPTION 'request already answered';
  END IF;
  IF NEW.status <> OLD.status OR NEW.reply IS DISTINCT FROM OLD.reply THEN NEW.replied_at := now(); END IF;
  RETURN NEW;
END $function$;