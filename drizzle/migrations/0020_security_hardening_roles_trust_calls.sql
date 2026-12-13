-- 1. Admins cannot write their own trust adjustment
DROP POLICY IF EXISTS "admins manage adjustments" ON public.trust_adjustments;
CREATE POLICY "admins insert adjustments" ON public.trust_adjustments FOR INSERT TO authenticated
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)) AND seeker_id <> (select auth.uid()));
CREATE POLICY "admins update adjustments" ON public.trust_adjustments FOR UPDATE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)) AND seeker_id <> (select auth.uid()))
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)) AND seeker_id <> (select auth.uid()));
CREATE POLICY "admins delete adjustments" ON public.trust_adjustments FOR DELETE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

-- 2. Signed-out callers cannot probe roles
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE roles && array['public','anon']::name[] AND concat(qual, ' ', with_check) ~ '(^|[^A-Za-z0-9_.]|public\.)has_role\(') THEN
    RAISE EXCEPTION 'a policy that calls has_role still applies to anon';
  END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

-- 3. Only accounts that chose the seeker type can take an emergency call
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
  UPDATE public.service_calls SET status = 'taken', taker_id = auth.uid(), taker_name = coalesce(p.full_name,''), taker_phone = p.phone, taken_at = now()
  WHERE id = _id AND status = 'open' AND owner_id <> auth.uid();
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n = 1;
END $function$;

-- 4. A request is answered once, with a valid answer
CREATE OR REPLACE FUNCTION public.job_requests_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.seeker_id <> OLD.seeker_id OR NEW.owner_id <> OLD.owner_id OR NEW.message <> OLD.message OR NEW.owner_name <> OLD.owner_name OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'not allowed';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF OLD.status <> 'pending' OR NEW.status NOT IN ('accepted', 'declined') THEN
      RAISE EXCEPTION 'request already answered';
    END IF;
  END IF;
  IF NEW.status <> OLD.status OR NEW.reply IS DISTINCT FROM OLD.reply THEN NEW.replied_at := now(); END IF;
  RETURN NEW;
END $function$;