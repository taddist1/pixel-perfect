ALTER TABLE public.service_calls ALTER COLUMN owner_id DROP NOT NULL;
ALTER TABLE public.service_calls ADD COLUMN guest_token_hash text UNIQUE;
ALTER TABLE public.service_calls ADD CONSTRAINT service_calls_requester_check
  CHECK ((owner_id IS NOT NULL) <> (guest_token_hash IS NOT NULL));

CREATE TABLE public.service_call_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone_key text NOT NULL,
  client_key text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX service_call_attempts_phone_idx ON public.service_call_attempts (phone_key, created_at);
CREATE INDEX service_call_attempts_client_idx ON public.service_call_attempts (client_key, created_at);
GRANT ALL ON public.service_call_attempts TO service_role;
ALTER TABLE public.service_call_attempts ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.claim_service_call_slot(_phone_key text, _client_key text)
 RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE since timestamptz := now() - interval '24 hours';
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('service_call_phone:' || _phone_key, 0));
  IF _client_key IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtextextended('service_call_client:' || _client_key, 0));
  END IF;
  DELETE FROM public.service_call_attempts WHERE created_at < now() - interval '2 days';
  IF (SELECT count(*) FROM public.service_call_attempts WHERE phone_key = _phone_key AND created_at > since) >= 3 THEN
    RETURN 'phone_limit';
  END IF;
  IF _client_key IS NOT NULL AND
     (SELECT count(*) FROM public.service_call_attempts WHERE client_key = _client_key AND created_at > since) >= 10 THEN
    RETURN 'client_limit';
  END IF;
  INSERT INTO public.service_call_attempts (phone_key, client_key) VALUES (_phone_key, _client_key);
  RETURN 'ok';
END $function$;
REVOKE ALL ON FUNCTION public.claim_service_call_slot(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_service_call_slot(text, text) TO service_role;

CREATE OR REPLACE FUNCTION public.accept_service_call(_id uuid)
 RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE p record; n int;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not a professional'; END IF;
  SELECT full_name, phone, account_type INTO p FROM public.profiles WHERE id = auth.uid();
  IF NOT FOUND OR p.account_type IS DISTINCT FROM 'seeker'::public.account_type THEN RAISE EXCEPTION 'not a professional'; END IF;
  UPDATE public.service_calls SET status = 'taken', taker_id = auth.uid(), taker_name = coalesce(p.full_name,''), taker_phone = p.phone, taken_at = now()
  WHERE id = _id AND status = 'open' AND owner_id IS DISTINCT FROM auth.uid();
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n = 1;
END $function$;

CREATE OR REPLACE FUNCTION public.notify_service_call()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.notifications(user_id, title, body, url)
    SELECT p.id, '🚨 آلة قهوة معطلة فـ ' || NEW.city, NEW.description, '/emergency'
    FROM public.profiles p
    WHERE p.account_type = 'seeker' AND p.city = NEW.city AND p.is_available AND p.id IS DISTINCT FROM NEW.owner_id
      AND (p.profession ILIKE '%تقني%' OR 'صيانة الآلات' = ANY(p.skills));
  ELSIF NEW.status = 'taken' AND OLD.status = 'open' AND NEW.owner_id IS NOT NULL THEN
    INSERT INTO public.notifications(user_id, title, body, url)
    VALUES (NEW.owner_id, '✅ تقني قبل الطلب ديالك', coalesce(NEW.taker_name,'') || ' — ' || coalesce(NEW.taker_phone,''), '/emergency');
  END IF;
  RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.open_service_calls()
 RETURNS TABLE(id uuid, city text, description text, created_at timestamptz, requester_first_name text)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE uid uuid := auth.uid(); my_city text;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'sign_in_required' USING ERRCODE = '42501'; END IF;
  SELECT p.city INTO my_city FROM public.profiles p WHERE p.id = uid AND p.account_type = 'seeker'::public.account_type;
  IF NOT FOUND OR my_city IS NULL THEN RETURN; END IF;
  RETURN QUERY
    SELECT c.id, c.city, c.description, c.created_at, split_part(btrim(c.owner_name), ' ', 1)
    FROM public.service_calls c
    WHERE c.status = 'open' AND c.city = my_city AND c.owner_id IS DISTINCT FROM uid
    ORDER BY c.created_at DESC LIMIT 50;
END $function$;
REVOKE ALL ON FUNCTION public.open_service_calls() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.open_service_calls() TO authenticated;