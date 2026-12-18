ALTER TABLE public.site_settings ADD COLUMN notify_profile_reminders boolean NOT NULL DEFAULT true;

CREATE TABLE public.profile_reminders (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  sent_count integer NOT NULL DEFAULT 0,
  last_sent_at timestamptz
);
GRANT ALL ON public.profile_reminders TO service_role;
ALTER TABLE public.profile_reminders ENABLE ROW LEVEL SECURITY;

-- Same labels and order as missingRegistrationFields in src/lib/registrations.ts.
CREATE FUNCTION public.profile_missing_fields(p public.profiles) RETURNS text[]
LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT array_remove(ARRAY[
    CASE WHEN p.account_type IS NULL THEN 'نوع الحساب' END,
    CASE WHEN btrim(coalesce(p.full_name, '')) = '' THEN 'الاسم' END,
    CASE WHEN btrim(coalesce(p.phone, '')) = '' THEN 'رقم الهاتف' END,
    CASE WHEN btrim(coalesce(p.city, '')) = '' THEN 'المدينة' END,
    CASE WHEN p.account_type IS DISTINCT FROM 'owner'::public.account_type AND btrim(coalesce(p.profession, '')) = '' THEN 'المهنة' END,
    CASE WHEN p.account_type IS DISTINCT FROM 'owner'::public.account_type AND p.experience_years IS NULL THEN 'سنوات الخبرة' END,
    CASE WHEN p.account_type IS DISTINCT FROM 'owner'::public.account_type
      AND NOT EXISTS (SELECT 1 FROM unnest(coalesce(p.skills, '{}'::text[])) s WHERE btrim(coalesce(s, '')) <> '') THEN 'المهارات' END,
    CASE WHEN p.account_type IS DISTINCT FROM 'owner'::public.account_type AND btrim(coalesce(p.avatar_url, '')) = '' THEN 'الصورة الشخصية' END
  ], NULL);
$$;
REVOKE EXECUTE ON FUNCTION public.profile_missing_fields(public.profiles) FROM public, anon, authenticated;

CREATE FUNCTION public.ensure_profile_reminder() RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  p public.profiles;
  missing text[];
  r public.profile_reminders;
BEGIN
  IF uid IS NULL THEN RETURN false; END IF;
  IF NOT COALESCE((SELECT notify_profile_reminders FROM public.site_settings WHERE id = 1), true) THEN RETURN false; END IF;
  IF public.has_role(uid, 'admin'::public.app_role) THEN RETURN false; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('profile_reminder:' || uid::text, 0));
  SELECT * INTO p FROM public.profiles WHERE id = uid;
  IF NOT FOUND OR p.created_at > now() - interval '1 day' THEN RETURN false; END IF;
  missing := public.profile_missing_fields(p);
  IF cardinality(missing) = 0 THEN RETURN false; END IF;
  SELECT * INTO r FROM public.profile_reminders WHERE user_id = uid;
  IF FOUND AND (r.sent_count >= 3 OR r.last_sent_at > now() - interval '7 days') THEN RETURN false; END IF;
  INSERT INTO public.notifications(user_id, title, body, url)
  VALUES (uid, 'الملف ديالك باقي ناقص',
    'خاصك تزيد: ' || array_to_string(missing, '، ') || '. الملف الكامل كيبان للناس وكيجيب ليك فرص أكثر.', '/account');
  INSERT INTO public.profile_reminders(user_id, sent_count, last_sent_at) VALUES (uid, 1, now())
  ON CONFLICT (user_id) DO UPDATE SET sent_count = public.profile_reminders.sent_count + 1, last_sent_at = now();
  RETURN true;
END $$;
REVOKE EXECUTE ON FUNCTION public.ensure_profile_reminder() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.ensure_profile_reminder() TO authenticated, service_role;

CREATE TABLE public.souk_review_requests (
  listing_id uuid PRIMARY KEY REFERENCES public.souk_listings(id) ON DELETE CASCADE,
  requested_at timestamptz NOT NULL DEFAULT now(),
  pending boolean NOT NULL DEFAULT true
);
GRANT SELECT ON public.souk_review_requests TO authenticated;
GRANT ALL ON public.souk_review_requests TO service_role;
ALTER TABLE public.souk_review_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "seller and admins read review requests" ON public.souk_review_requests FOR SELECT TO authenticated
USING (
  listing_id IN (SELECT id FROM public.souk_listings WHERE owner_id = (SELECT auth.uid()))
  OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
);

CREATE FUNCTION public.request_listing_review(_id uuid) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  l record;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501'; END IF;
  SELECT * INTO l FROM public.souk_listings WHERE id = _id FOR UPDATE;
  IF NOT FOUND OR l.owner_id <> uid THEN RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501'; END IF;
  IF l.status <> 'hidden_by_admin' THEN RETURN 'not_hidden'; END IF;
  IF EXISTS (SELECT 1 FROM public.souk_review_requests WHERE listing_id = _id AND requested_at > now() - interval '24 hours') THEN RETURN 'wait'; END IF;
  INSERT INTO public.souk_review_requests(listing_id, requested_at, pending) VALUES (_id, now(), true)
  ON CONFLICT (listing_id) DO UPDATE SET requested_at = now(), pending = true;
  IF COALESCE((SELECT notify_new_listing FROM public.site_settings WHERE id = 1), true) THEN
    INSERT INTO public.notifications(user_id, title, body, url)
    SELECT r.user_id, 'طلب مراجعة إعلان فالسوق', left(l.brand || ' ' || l.model, 80) || ' — ' || l.city, '/admin/moderation'
    FROM public.user_roles r WHERE r.role = 'admin' AND r.user_id <> uid;
  END IF;
  RETURN 'sent';
END $$;
REVOKE EXECUTE ON FUNCTION public.request_listing_review(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.request_listing_review(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_moderate_listing(_id uuid, _action text, _reason text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
    UPDATE public.souk_review_requests SET pending = false WHERE listing_id = _id;
    RETURN true;
  END IF;
  IF _action NOT IN ('hide', 'delete') THEN RAISE EXCEPTION 'invalid_action'; END IF;
  IF reason = '' THEN RAISE EXCEPTION 'reason_required'; END IF;
  IF _action = 'hide' THEN
    UPDATE public.souk_listings SET status = 'hidden_by_admin', hidden_reason = reason WHERE id = _id;
    UPDATE public.souk_review_requests SET pending = false WHERE listing_id = _id;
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
END $function$;