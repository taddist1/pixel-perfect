-- Profile reminder and listing review-request rules enforced by database functions.
-- Self-contained: picks existing accounts, and always ends with an exception so nothing is kept.
-- Success reads "notices rules: all checks passed (rolled back)"; any other error is a failed check.
-- The SAMPLES line is also read by src/test/notices.test.tsx, so the app and the database are checked against the same profiles.
DO $$
DECLARE
  -- SAMPLES-BEGIN
  samples jsonb := '[{"profile":{"account_type":null,"full_name":null,"phone":null,"city":null,"profession":null,"experience_years":null,"skills":[],"avatar_url":null},"missing":["نوع الحساب","الاسم","رقم الهاتف","المدينة","المهنة","سنوات الخبرة","المهارات","الصورة الشخصية"]},{"profile":{"account_type":"owner","full_name":"سعيد","phone":"0600000000","city":"فاس","profession":null,"experience_years":null,"skills":[],"avatar_url":null},"missing":[]},{"profile":{"account_type":"owner","full_name":"  ","phone":"0600000000","city":"","profession":null,"experience_years":null,"skills":[],"avatar_url":null},"missing":["الاسم","المدينة"]},{"profile":{"account_type":"seeker","full_name":"سعيد","phone":"0600000000","city":"فاس","profession":"بارستا","experience_years":0,"skills":["لاتيه آرت"],"avatar_url":"u/a.jpg"},"missing":[]},{"profile":{"account_type":"seeker","full_name":"سعيد","phone":" ","city":"فاس","profession":"بارستا","experience_years":null,"skills":["  "],"avatar_url":""},"missing":["رقم الهاتف","سنوات الخبرة","المهارات","الصورة الشخصية"]},{"profile":{"account_type":null,"full_name":"سعيد","phone":"0600000000","city":"فاس","profession":"بارستا","experience_years":3,"skills":["قهوة"],"avatar_url":"u/a.jpg"},"missing":["نوع الحساب"]}]';
  -- SAMPLES-END
  s jsonb; got text[]; want text[];
  member uuid; done_member uuid; admin uuid; seller uuid; buyer uuid;
  before int; n int; lid uuid; photo text; res text;
BEGIN
  -- 1. The database lists missing fields exactly like the app does.
  FOR s IN SELECT * FROM jsonb_array_elements(samples) LOOP
    got := public.profile_missing_fields(jsonb_populate_record(NULL::public.profiles, s->'profile'));
    want := ARRAY(SELECT jsonb_array_elements_text(s->'missing'));
    IF got IS DISTINCT FROM want THEN RAISE EXCEPTION 'TEST FAILED: missing fields % <> %', got, want; END IF;
  END LOOP;

  SELECT p.id INTO member FROM public.profiles p WHERE cardinality(public.profile_missing_fields(p)) > 0
    AND NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p.id)
    AND NOT EXISTS (SELECT 1 FROM public.profile_reminders r WHERE r.user_id = p.id) LIMIT 1;
  SELECT p.id INTO done_member FROM public.profiles p WHERE cardinality(public.profile_missing_fields(p)) = 0
    AND NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p.id) LIMIT 1;
  SELECT r.user_id INTO admin FROM public.user_roles r WHERE r.role = 'admin' LIMIT 1;
  IF member IS NULL OR done_member IS NULL OR admin IS NULL THEN RAISE EXCEPTION 'TEST FAILED: no sample accounts'; END IF;
  UPDATE public.site_settings SET notify_profile_reminders = true, notify_new_listing = true WHERE id = 1;
  UPDATE public.profiles SET created_at = now() - interval '2 days' WHERE id IN (member, done_member, admin);
  UPDATE public.profiles SET city = NULL WHERE id = admin;
  SELECT count(*) INTO before FROM public.notifications WHERE title = 'الملف ديالك باقي ناقص';

  -- 2. No reminder: visitor, admin, complete profile, switch off, account under one day.
  PERFORM set_config('request.jwt.claims', '{}', true);
  IF public.ensure_profile_reminder() THEN RAISE EXCEPTION 'TEST FAILED: reminder without sign-in'; END IF;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', admin, 'role', 'authenticated')::text, true);
  IF public.ensure_profile_reminder() THEN RAISE EXCEPTION 'TEST FAILED: admin reminded'; END IF;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', done_member, 'role', 'authenticated')::text, true);
  IF public.ensure_profile_reminder() THEN RAISE EXCEPTION 'TEST FAILED: complete profile reminded'; END IF;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', member, 'role', 'authenticated')::text, true);
  UPDATE public.site_settings SET notify_profile_reminders = false WHERE id = 1;
  IF public.ensure_profile_reminder() THEN RAISE EXCEPTION 'TEST FAILED: reminded with the switch off'; END IF;
  UPDATE public.site_settings SET notify_profile_reminders = true WHERE id = 1;
  UPDATE public.profiles SET created_at = now() - interval '23 hours' WHERE id = member;
  IF public.ensure_profile_reminder() THEN RAISE EXCEPTION 'TEST FAILED: account under one day reminded'; END IF;
  UPDATE public.profiles SET created_at = now() - interval '2 days' WHERE id = member;
  IF (SELECT count(*) FROM public.notifications WHERE title = 'الملف ديالك باقي ناقص') <> before THEN RAISE EXCEPTION 'TEST FAILED: a refused reminder was written'; END IF;

  -- 3. One reminder, with the owner's wording, only for the caller; then a 7-day gap and a cap of 3.
  IF NOT public.ensure_profile_reminder() THEN RAISE EXCEPTION 'TEST FAILED: due reminder not sent'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.notifications WHERE user_id = member AND title = 'الملف ديالك باقي ناقص' AND url = '/account'
    AND body = 'خاصك تزيد: ' || array_to_string((SELECT public.profile_missing_fields(p) FROM public.profiles p WHERE p.id = member), '، ') || '. الملف الكامل كيبان للناس وكيجيب ليك فرص أكثر.') THEN
    RAISE EXCEPTION 'TEST FAILED: reminder wording';
  END IF;
  IF public.ensure_profile_reminder() THEN RAISE EXCEPTION 'TEST FAILED: second reminder inside 7 days'; END IF;
  UPDATE public.profile_reminders SET last_sent_at = now() - interval '6 days 23 hours' WHERE user_id = member;
  IF public.ensure_profile_reminder() THEN RAISE EXCEPTION 'TEST FAILED: reminder before 7 days'; END IF;
  UPDATE public.profile_reminders SET last_sent_at = now() - interval '8 days' WHERE user_id = member;
  IF NOT public.ensure_profile_reminder() THEN RAISE EXCEPTION 'TEST FAILED: second reminder not sent after 7 days'; END IF;
  UPDATE public.profile_reminders SET last_sent_at = now() - interval '8 days' WHERE user_id = member;
  IF NOT public.ensure_profile_reminder() THEN RAISE EXCEPTION 'TEST FAILED: third reminder not sent'; END IF;
  UPDATE public.profile_reminders SET last_sent_at = now() - interval '30 days' WHERE user_id = member;
  IF public.ensure_profile_reminder() THEN RAISE EXCEPTION 'TEST FAILED: fourth reminder sent'; END IF;
  IF (SELECT count(*) FROM public.notifications WHERE title = 'الملف ديالك باقي ناقص') <> before + 3 THEN RAISE EXCEPTION 'TEST FAILED: reminder count'; END IF;

  -- 4. Review request: only the seller, only on a hidden listing, once per 24 hours; the listing stays hidden.
  SELECT p.id INTO seller FROM public.profiles p WHERE p.account_type = 'owner' AND nullif(btrim(p.phone), '') IS NOT NULL AND NOT p.hide_phone
    AND NOT EXISTS (SELECT 1 FROM public.souk_listing_creations c WHERE c.owner_id = p.id)
    AND NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p.id) LIMIT 1;
  SELECT p.id INTO buyer FROM public.profiles p WHERE p.id <> seller AND NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p.id) LIMIT 1;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', seller, 'role', 'authenticated')::text, true);
  lid := gen_random_uuid(); photo := seller || '/' || lid || '/photo-' || gen_random_uuid() || '.jpg';
  INSERT INTO public.souk_listings (id, owner_id, kind, brand, groups, condition, city, price_mad, photos)
  VALUES (lid, seller, 'machine', 'Faema', 2, 'good', 'الدار البيضاء', 1000, ARRAY[photo]);
  IF public.request_listing_review(lid) <> 'not_hidden' THEN RAISE EXCEPTION 'TEST FAILED: review asked for a visible listing'; END IF;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', admin, 'role', 'authenticated')::text, true);
  PERFORM public.admin_moderate_listing(lid, 'hide', 'test');
  PERFORM set_config('request.jwt.claims', json_build_object('sub', buyer, 'role', 'authenticated')::text, true);
  BEGIN
    PERFORM public.request_listing_review(lid);
    RAISE EXCEPTION 'TEST FAILED: someone else asked for a review';
  EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE '%not_allowed%' THEN RAISE; END IF; END;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', seller, 'role', 'authenticated')::text, true);
  SELECT count(*) INTO before FROM public.notifications WHERE title = 'طلب مراجعة إعلان فالسوق' AND url = '/admin/moderation';
  SELECT count(*) INTO n FROM public.user_roles r WHERE r.role = 'admin' AND r.user_id <> seller;
  res := public.request_listing_review(lid);
  IF res <> 'sent' THEN RAISE EXCEPTION 'TEST FAILED: review request refused (%)', res; END IF;
  IF (SELECT status FROM public.souk_listings WHERE id = lid) <> 'hidden_by_admin' THEN RAISE EXCEPTION 'TEST FAILED: request showed the listing'; END IF;
  IF NOT (SELECT pending FROM public.souk_review_requests WHERE listing_id = lid) THEN RAISE EXCEPTION 'TEST FAILED: request not pending'; END IF;
  IF (SELECT count(*) FROM public.notifications WHERE title = 'طلب مراجعة إعلان فالسوق' AND url = '/admin/moderation') <> before + n THEN RAISE EXCEPTION 'TEST FAILED: admins not told'; END IF;
  IF public.request_listing_review(lid) <> 'wait' THEN RAISE EXCEPTION 'TEST FAILED: second request inside 24 hours'; END IF;
  UPDATE public.souk_review_requests SET requested_at = now() - interval '23 hours' WHERE listing_id = lid;
  IF public.request_listing_review(lid) <> 'wait' THEN RAISE EXCEPTION 'TEST FAILED: request before 24 hours'; END IF;

  -- 5. The badge clears when the admin hides again or shows the listing; the store switch silences the admin notice.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', admin, 'role', 'authenticated')::text, true);
  PERFORM public.admin_moderate_listing(lid, 'hide', 'test again');
  IF (SELECT pending FROM public.souk_review_requests WHERE listing_id = lid) THEN RAISE EXCEPTION 'TEST FAILED: badge kept after hiding again'; END IF;
  UPDATE public.souk_review_requests SET requested_at = now() - interval '25 hours' WHERE listing_id = lid;
  UPDATE public.site_settings SET notify_new_listing = false WHERE id = 1;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', seller, 'role', 'authenticated')::text, true);
  IF public.request_listing_review(lid) <> 'sent' THEN RAISE EXCEPTION 'TEST FAILED: request refused after 24 hours'; END IF;
  IF (SELECT count(*) FROM public.notifications WHERE title = 'طلب مراجعة إعلان فالسوق' AND url = '/admin/moderation') <> before + n THEN RAISE EXCEPTION 'TEST FAILED: admins told with the switch off'; END IF;
  IF NOT (SELECT pending FROM public.souk_review_requests WHERE listing_id = lid) THEN RAISE EXCEPTION 'TEST FAILED: second request not pending'; END IF;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', admin, 'role', 'authenticated')::text, true);
  PERFORM public.admin_moderate_listing(lid, 'unhide', '');
  IF (SELECT pending FROM public.souk_review_requests WHERE listing_id = lid) OR (SELECT status FROM public.souk_listings WHERE id = lid) <> 'active' THEN
    RAISE EXCEPTION 'TEST FAILED: badge kept after showing the listing';
  END IF;
  RAISE EXCEPTION 'notices rules: all checks passed (rolled back)';
END $$;
