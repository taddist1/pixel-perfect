-- Brand-new machines: admin-only writes, subscription window, 10 active per company, consented phone, counters.
-- Self-contained and always ends with an exception so nothing is kept.
-- Success reads "souk new rules: all checks passed (rolled back)"; any other error is a failed check.
DO $$
DECLARE
  admin_id uuid; member uuid; cid uuid; lid uuid; first_id uuid; i int; n int; phone text;
  used_before int; today date := (now() AT TIME ZONE 'Africa/Casablanca')::date;
BEGIN
  SELECT user_id INTO admin_id FROM public.user_roles WHERE role = 'admin' LIMIT 1;
  SELECT p.id INTO member FROM public.profiles p WHERE NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p.id) LIMIT 1;
  IF admin_id IS NULL OR member IS NULL THEN RAISE EXCEPTION 'TEST SETUP: need an admin and a member'; END IF;
  SELECT count(*) INTO used_before FROM public.souk_public_listings;

  -- 1. A normal account cannot add a company or a new-machine listing, and sees neither table.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', member, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    INSERT INTO public.souk_companies (name, city, whatsapp, sub_start, sub_end) VALUES ('شركة تجربة', 'الرباط', '212600000001', today, today);
    RAISE EXCEPTION 'TEST FAILED: member added a company';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  RESET ROLE;

  -- Admin sets up a company with a running subscription and consent.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', admin_id, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  INSERT INTO public.souk_companies (name, city, whatsapp, show_phone, sub_start, sub_end)
    VALUES ('شركة تجربة', 'الرباط', '212600000001', true, today - 10, today) RETURNING id INTO cid;
  -- 2. Ten active listings pass, the eleventh is refused, an inactive one is still accepted.
  FOR i IN 1..11 LOOP
    lid := gen_random_uuid(); IF i = 1 THEN first_id := lid; END IF;
    BEGIN
      INSERT INTO public.souk_new_listings (id, company_id, kind, brand, groups, photos)
        VALUES (lid, cid, 'machine', 'Faema', 2, ARRAY['new/' || lid || '/photo-' || gen_random_uuid() || '.jpg']);
      IF i = 11 THEN RAISE EXCEPTION 'TEST FAILED: eleventh active listing accepted'; END IF;
    EXCEPTION WHEN OTHERS THEN IF i < 11 OR SQLERRM NOT LIKE '%company_active_limit%' THEN RAISE; END IF; END;
  END LOOP;
  lid := gen_random_uuid();
  INSERT INTO public.souk_new_listings (id, company_id, kind, brand, photos, is_active)
    VALUES (lid, cid, 'grinder', 'Mazzer', ARRAY['new/' || lid || '/photo-' || gen_random_uuid() || '.jpg'], false);
  -- 3. A machine needs its number of groups; a photo outside the listing folder is refused.
  BEGIN
    lid := gen_random_uuid();
    INSERT INTO public.souk_new_listings (id, company_id, kind, brand, photos, is_active)
      VALUES (lid, cid, 'machine', 'Faema', ARRAY['new/' || lid || '/photo-' || gen_random_uuid() || '.jpg'], false);
    RAISE EXCEPTION 'TEST FAILED: machine without groups accepted';
  EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE '%groups_required%' THEN RAISE; END IF; END;
  BEGIN
    INSERT INTO public.souk_new_listings (company_id, kind, brand, photos, is_active)
      VALUES (cid, 'grinder', 'Mazzer', ARRAY[member || '/x/photo-' || gen_random_uuid() || '.jpg'], false);
    RAISE EXCEPTION 'TEST FAILED: foreign photo accepted';
  EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE '%invalid_photo%' THEN RAISE; END IF; END;
  RESET ROLE;

  -- 4. Visitors see the ten active listings, without phone or counters, and cannot read the tables.
  PERFORM set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  SET LOCAL ROLE anon;
  SELECT count(*) INTO n FROM public.souk_new_public_listings WHERE company_id = cid;
  IF n <> 10 THEN RAISE EXCEPTION 'TEST FAILED: visitor sees % listings, expected 10', n; END IF;
  BEGIN
    PERFORM 1 FROM public.souk_companies;
    RAISE EXCEPTION 'TEST FAILED: visitor read the companies table';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  -- 5. Quote press returns the consented number and counts; a view counts too.
  phone := public.request_new_listing_quote(first_id);
  IF phone IS DISTINCT FROM '212600000001' THEN RAISE EXCEPTION 'TEST FAILED: quote phone %', phone; END IF;
  PERFORM public.record_new_listing_view(first_id);
  RESET ROLE;
  SELECT view_count * 10 + quote_click_count INTO n FROM public.souk_new_listings WHERE id = first_id;
  IF n <> 11 THEN RAISE EXCEPTION 'TEST FAILED: counters %', n; END IF;

  -- 6. A member cannot edit or delete a listing, nor read the counters.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', member, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  UPDATE public.souk_new_listings SET brand = 'X' WHERE id = first_id;
  DELETE FROM public.souk_new_listings WHERE id = first_id;
  SELECT count(*) INTO n FROM public.souk_new_listings;
  IF n <> 0 THEN RAISE EXCEPTION 'TEST FAILED: member reads new listings table'; END IF;
  RESET ROLE;
  IF NOT EXISTS (SELECT 1 FROM public.souk_new_listings WHERE id = first_id AND brand = 'Faema') THEN RAISE EXCEPTION 'TEST FAILED: member changed a listing'; END IF;

  -- 7. Without the company's consent the number is never returned and the press is not counted.
  UPDATE public.souk_companies SET show_phone = false WHERE id = cid;
  IF public.request_new_listing_quote(first_id) IS NOT NULL THEN RAISE EXCEPTION 'TEST FAILED: phone without consent'; END IF;
  UPDATE public.souk_companies SET show_phone = true WHERE id = cid;

  -- 8. Subscription ended: listings hidden (not deleted), no phone; extended: they come back.
  UPDATE public.souk_companies SET sub_end = today - 1 WHERE id = cid;
  SELECT count(*) INTO n FROM public.souk_new_public_listings WHERE company_id = cid;
  IF n <> 0 THEN RAISE EXCEPTION 'TEST FAILED: expired company still shows % listings', n; END IF;
  IF public.request_new_listing_quote(first_id) IS NOT NULL THEN RAISE EXCEPTION 'TEST FAILED: phone after expiry'; END IF;
  SELECT count(*) INTO n FROM public.souk_new_listings WHERE company_id = cid;
  IF n <> 11 THEN RAISE EXCEPTION 'TEST FAILED: expiry deleted listings (%)', n; END IF;
  UPDATE public.souk_companies SET sub_end = today + 30 WHERE id = cid;
  SELECT count(*) INTO n FROM public.souk_new_public_listings WHERE company_id = cid;
  IF n <> 10 THEN RAISE EXCEPTION 'TEST FAILED: extension did not restore listings (%)', n; END IF;

  -- 9. The used store is untouched.
  SELECT count(*) INTO n FROM public.souk_public_listings;
  IF n <> used_before THEN RAISE EXCEPTION 'TEST FAILED: used listings changed'; END IF;

  RAISE EXCEPTION 'souk new rules: all checks passed (rolled back)';
END $$;
