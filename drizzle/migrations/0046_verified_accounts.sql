CREATE TABLE public.verified_accounts (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  verified_at timestamptz NOT NULL DEFAULT now(),
  verified_by uuid
);
GRANT SELECT ON public.verified_accounts TO authenticated;
GRANT ALL ON public.verified_accounts TO service_role;
ALTER TABLE public.verified_accounts ENABLE ROW LEVEL SECURITY;
-- Writes only through the admin server action (service role); members read their own status.
CREATE POLICY "own or admin reads verification" ON public.verified_accounts FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

-- Existing technicians and distributors keep working; new accounts wait for an admin.
INSERT INTO public.verified_accounts (user_id)
SELECT p.id FROM public.profiles p
WHERE p.account_type = 'seeker'::public.account_type
  AND (p.profession ILIKE '%تقني%' OR 'صيانة الآلات' = ANY(p.skills) OR btrim(p.profession) IN ('موزع القهوة', 'موزّع القهوة'))
  AND NOT private.is_account_hidden(p.id);

CREATE OR REPLACE FUNCTION public.accept_service_call(_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE p record; n int;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not a professional'; END IF;
  SELECT full_name, phone, account_type INTO p FROM public.profiles WHERE id = auth.uid();
  IF NOT FOUND OR p.account_type IS DISTINCT FROM 'seeker'::public.account_type THEN RAISE EXCEPTION 'not a professional'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.verified_accounts v WHERE v.user_id = auth.uid()) THEN RAISE EXCEPTION 'not verified'; END IF;
  UPDATE public.service_calls SET status = 'taken', taker_id = auth.uid(), taker_name = coalesce(p.full_name,''), taker_phone = p.phone, taken_at = now()
  WHERE id = _id AND status = 'open' AND owner_id IS DISTINCT FROM auth.uid();
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n = 1;
END $function$;

CREATE OR REPLACE FUNCTION public.open_service_calls()
 RETURNS TABLE(id uuid, city text, description text, created_at timestamp with time zone, requester_first_name text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE uid uuid := auth.uid(); my_city text;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'sign_in_required' USING ERRCODE = '42501'; END IF;
  SELECT p.city INTO my_city FROM public.profiles p WHERE p.id = uid AND p.account_type = 'seeker'::public.account_type
    AND EXISTS (SELECT 1 FROM public.verified_accounts v WHERE v.user_id = uid);
  IF NOT FOUND OR my_city IS NULL THEN RETURN; END IF;
  RETURN QUERY
    SELECT c.id, c.city, c.description, c.created_at, split_part(btrim(c.owner_name), ' ', 1)
    FROM public.service_calls c
    WHERE c.status = 'open' AND c.city = my_city AND c.owner_id IS DISTINCT FROM uid
    ORDER BY c.created_at DESC LIMIT 50;
END $function$;

CREATE OR REPLACE FUNCTION public.notify_service_call()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.notifications(user_id, title, body, url)
    SELECT p.id, '🚨 آلة قهوة معطلة فـ ' || NEW.city, NEW.description, '/emergency'
    FROM public.profiles p
    WHERE p.account_type = 'seeker' AND p.city = NEW.city AND p.is_available AND p.id IS DISTINCT FROM NEW.owner_id
      AND (p.profession ILIKE '%تقني%' OR 'صيانة الآلات' = ANY(p.skills))
      AND EXISTS (SELECT 1 FROM public.verified_accounts v WHERE v.user_id = p.id);
  ELSIF NEW.status = 'taken' AND OLD.status = 'open' AND NEW.owner_id IS NOT NULL THEN
    INSERT INTO public.notifications(user_id, title, body, url)
    VALUES (NEW.owner_id, '✅ تقني قبل الطلب ديالك', coalesce(NEW.taker_name,'') || ' — ' || coalesce(NEW.taker_phone,''), '/emergency');
  END IF;
  RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.can_see_coffee_products()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT auth.uid() IS NOT NULL AND (
    public.has_role(auth.uid(), 'admin')
    OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.account_type = 'seeker'
      AND (btrim(p.profession) IN ('موزع القهوة', 'موزّع القهوة') OR p.profession = 'تقني آلات القهوة')
      AND EXISTS (SELECT 1 FROM public.verified_accounts v WHERE v.user_id = p.id))
  );
$function$;