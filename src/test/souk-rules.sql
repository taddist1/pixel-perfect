-- Store rules enforced by database triggers and functions (row access rules are checked through the API).
-- Self-contained: picks two existing accounts, and always ends with an exception so nothing is kept.
-- Success reads "souk rules: all checks passed (rolled back)"; any other error is a failed check.
DO $$
DECLARE
  seller uuid; buyer uuid;
  lid uuid; i int; ok boolean; n int; phone text;
  photo text;
BEGIN
  SELECT p.id INTO seller FROM public.profiles p WHERE p.account_type = 'owner' AND nullif(btrim(p.phone), '') IS NOT NULL AND NOT p.hide_phone
    AND NOT EXISTS (SELECT 1 FROM public.souk_listing_creations c WHERE c.owner_id = p.id)
    AND NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p.id) LIMIT 1;
  SELECT p.id INTO buyer FROM public.profiles p WHERE p.id <> seller AND NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p.id) LIMIT 1;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', seller, 'role', 'authenticated')::text, true);

  -- 1. A non-technician cannot attach a warranty.
  lid := gen_random_uuid(); photo := seller || '/' || lid || '/photo-' || gen_random_uuid() || '.jpg';
  BEGIN
    INSERT INTO public.souk_listings (id, owner_id, kind, brand, groups, condition, city, price_mad, photos, warranty_months)
    VALUES (lid, seller, 'machine', 'Faema', 2, 'good', 'الدار البيضاء', 1000, ARRAY[photo], 6);
    RAISE EXCEPTION 'TEST FAILED: warranty accepted from a non-technician';
  EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE '%warranty_technician_only%' THEN RAISE; END IF; END;

  -- 2. A photo outside the seller's folder is refused.
  BEGIN
    INSERT INTO public.souk_listings (id, owner_id, kind, brand, groups, condition, city, price_mad, photos)
    VALUES (lid, seller, 'machine', 'Faema', 2, 'good', 'الدار البيضاء', 1000, ARRAY[buyer || '/' || lid || '/photo-' || gen_random_uuid() || '.jpg']);
    RAISE EXCEPTION 'TEST FAILED: foreign photo accepted';
  EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE '%invalid_photo%' THEN RAISE; END IF; END;

  -- 3. Five new listings a day; the sixth is refused, also after deleting one.
  FOR i IN 1..6 LOOP
    lid := gen_random_uuid(); photo := seller || '/' || lid || '/photo-' || gen_random_uuid() || '.jpg';
    BEGIN
      INSERT INTO public.souk_listings (id, owner_id, kind, brand, groups, condition, city, price_mad, photos, status)
      VALUES (lid, seller, 'machine', 'Faema', 2, 'good', 'الدار البيضاء', 1000 + i, ARRAY[photo], 'hidden_by_admin');
      IF i = 6 THEN RAISE EXCEPTION 'TEST FAILED: sixth listing of the day accepted'; END IF;
      IF i = 1 THEN DELETE FROM public.souk_listings WHERE id = lid; END IF;
    EXCEPTION WHEN OTHERS THEN IF i < 6 OR SQLERRM NOT LIKE '%daily_limit%' THEN RAISE; END IF; END;
  END LOOP;
  -- The status a seller sends is ignored: new listings are always active.
  IF EXISTS (SELECT 1 FROM public.souk_listings WHERE owner_id = seller AND price_mad BETWEEN 1002 AND 1005 AND status <> 'active') THEN
    RAISE EXCEPTION 'TEST FAILED: seller chose the status';
  END IF;
  SELECT id INTO lid FROM public.souk_listings WHERE owner_id = seller AND price_mad = 1005;

  -- 4. The public store never carries a phone column, and sold listings stay 7 days.
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name IN ('souk_public_listings', 'souk_listings') AND column_name ILIKE '%phone%' AND column_name NOT IN ('seller_has_phone', 'phone_consent')) THEN
    RAISE EXCEPTION 'TEST FAILED: phone exposed';
  END IF;
  UPDATE public.souk_listings SET status = 'sold' WHERE id = lid;
  IF NOT EXISTS (SELECT 1 FROM public.souk_public_listings WHERE id = lid AND status = 'sold' AND sold_at IS NOT NULL) THEN RAISE EXCEPTION 'TEST FAILED: sold listing not kept in the store'; END IF;

  -- 5. Seller number: refused for visitors and sold listings, given once per press to members.
  SELECT id INTO lid FROM public.souk_listings WHERE owner_id = seller AND price_mad = 1004;
  SELECT nullif(btrim(p.phone), '') INTO phone FROM public.profiles p WHERE p.id = seller;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', buyer, 'role', 'authenticated')::text, true);
  IF public.reveal_listing_phone(lid) IS DISTINCT FROM phone THEN RAISE EXCEPTION 'TEST FAILED: member did not get the number'; END IF;
  BEGIN
    PERFORM public.reveal_listing_phone((SELECT id FROM public.souk_listings WHERE owner_id = seller AND price_mad = 1005));
    RAISE EXCEPTION 'TEST FAILED: number given for a sold listing';
  EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE '%phone_unavailable%' THEN RAISE; END IF; END;
  -- Only admins moderate.
  BEGIN
    PERFORM public.admin_moderate_listing(lid, 'hide', 'test');
    RAISE EXCEPTION 'TEST FAILED: non-admin moderated a listing';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  -- 6. Daily cap of 20 different sellers.
  INSERT INTO public.souk_phone_reveals (viewer_id, seller_id, day)
  SELECT buyer, p.id, (now() AT TIME ZONE 'Africa/Casablanca')::date FROM public.profiles p WHERE p.id NOT IN (seller, buyer) LIMIT 19;
  DELETE FROM public.souk_phone_reveals WHERE viewer_id = buyer AND seller_id = seller;
  PERFORM public.reveal_listing_phone(lid); -- 20th seller of the day: allowed
  DELETE FROM public.souk_phone_reveals WHERE viewer_id = buyer AND seller_id = seller;
  INSERT INTO public.souk_phone_reveals (viewer_id, seller_id, day)
  SELECT buyer, p.id, (now() AT TIME ZONE 'Africa/Casablanca')::date FROM public.profiles p
  WHERE p.id NOT IN (seller, buyer) AND NOT EXISTS (SELECT 1 FROM public.souk_phone_reveals r WHERE r.viewer_id = buyer AND r.seller_id = p.id) LIMIT 1;
  BEGIN
    PERFORM public.reveal_listing_phone(lid);
    RAISE EXCEPTION 'TEST FAILED: 21st seller of the day allowed';
  EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE '%daily_limit%' THEN RAISE; END IF; END;

  -- 7. A seller cannot un-hide a listing hidden by an admin.
  PERFORM set_config('request.jwt.claims', '{}', true);
  UPDATE public.souk_listings SET status = 'hidden_by_admin', hidden_reason = 'test' WHERE id = lid;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', seller, 'role', 'authenticated')::text, true);
  BEGIN
    UPDATE public.souk_listings SET status = 'active' WHERE id = lid;
    RAISE EXCEPTION 'TEST FAILED: seller un-hid a listing';
  EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE '%hidden_by_admin%' THEN RAISE; END IF; END;

  -- 8. A hidden profile number is given only for listings where the seller accepted it.
  PERFORM set_config('request.jwt.claims', '{}', true);
  UPDATE public.profiles SET hide_phone = true WHERE id = seller;
  SELECT id INTO lid FROM public.souk_listings WHERE owner_id = seller AND price_mad = 1003;
  IF (SELECT seller_has_phone FROM public.souk_public_listings WHERE id = lid) THEN RAISE EXCEPTION 'TEST FAILED: hidden number offered'; END IF;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', buyer, 'role', 'authenticated')::text, true);
  BEGIN
    PERFORM public.reveal_listing_phone(lid);
    RAISE EXCEPTION 'TEST FAILED: hidden number given without consent';
  EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE '%phone_unavailable%' THEN RAISE; END IF; END;
  UPDATE public.souk_listings SET phone_consent = true WHERE id = lid; -- a buyer cannot consent for the seller
  IF (SELECT phone_consent FROM public.souk_listings WHERE id = lid) THEN RAISE EXCEPTION 'TEST FAILED: someone else consented'; END IF;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', seller, 'role', 'authenticated')::text, true);
  UPDATE public.souk_listings SET phone_consent = true WHERE id = lid;
  IF NOT (SELECT seller_has_phone FROM public.souk_public_listings WHERE id = lid) THEN RAISE EXCEPTION 'TEST FAILED: consent ignored'; END IF;
  RAISE EXCEPTION 'souk rules: all checks passed (rolled back)';
END $$;
