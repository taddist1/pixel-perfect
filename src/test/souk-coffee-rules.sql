-- Coffee products: admin-only writes, readable only by distributors, technicians and admins,
-- subscription window, 20 active per company, consented phone, counters, private photos.
-- Self-contained and always ends with an exception so nothing is kept.
-- Success reads "souk coffee rules: all checks passed (rolled back)"; any other error is a failed check.
DO $$
DECLARE
  admin_id uuid; distributor uuid; technician uuid; owner_acc uuid; barista uuid;
  cid uuid; pid uuid; first_id uuid; photo text; first_photo text; i int; n int; phone text; who uuid;
  used_before int; new_before int; today date := (now() AT TIME ZONE 'Africa/Casablanca')::date;
BEGIN
  SELECT user_id INTO admin_id FROM public.user_roles WHERE role = 'admin' LIMIT 1;
  SELECT p.id INTO distributor FROM public.profiles p WHERE p.account_type = 'seeker' AND p.profession = 'موزع القهوة' AND NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p.id AND r.role = 'admin') LIMIT 1;
  SELECT p.id INTO technician FROM public.profiles p WHERE p.account_type = 'seeker' AND p.profession = 'تقني آلات القهوة' AND NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p.id AND r.role = 'admin') LIMIT 1;
  SELECT p.id INTO owner_acc FROM public.profiles p WHERE p.account_type = 'owner' AND p.profession IS NULL AND NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p.id AND r.role = 'admin') LIMIT 1;
  SELECT p.id INTO barista FROM public.profiles p WHERE p.profession = 'بارستا' AND NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p.id AND r.role = 'admin') LIMIT 1;
  IF admin_id IS NULL OR distributor IS NULL OR technician IS NULL OR owner_acc IS NULL OR barista IS NULL THEN
    RAISE EXCEPTION 'TEST SETUP: need an admin, a distributor, a technician, an owner and a barista (% % % % %)', admin_id, distributor, technician, owner_acc, barista;
  END IF;
  INSERT INTO public.verified_accounts (user_id) VALUES (distributor), (technician) ON CONFLICT DO NOTHING; -- approval rules: verified-accounts.sql
  SELECT count(*) INTO used_before FROM public.souk_public_listings;
  SELECT count(*) INTO new_before FROM public.souk_new_public_listings;

  -- 1. Nobody but an admin can add a product, not even a distributor.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', distributor, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    pid := gen_random_uuid();
    INSERT INTO public.souk_coffee_products (id, company_id, kind, name, quantity, min_order, photos)
      SELECT pid, c.id, 'beans', 'قهوة تجربة', '1 كيلو', '5 كيلو', ARRAY['coffee/' || pid || '/photo-' || gen_random_uuid() || '.jpg'] FROM (SELECT gen_random_uuid() AS id) c;
    RAISE EXCEPTION 'TEST FAILED: distributor added a product';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  RESET ROLE;

  -- Admin sets up a company with a running subscription and consent.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', admin_id, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  INSERT INTO public.souk_companies (name, city, whatsapp, show_phone, sub_start, sub_end)
    VALUES ('شركة قهوة تجربة', 'الرباط', '212600000002', true, today - 10, today) RETURNING id INTO cid;
  -- 2. Twenty active products pass, the twenty-first is refused, an inactive one is still accepted.
  FOR i IN 1..21 LOOP
    pid := gen_random_uuid(); photo := 'coffee/' || pid || '/photo-' || gen_random_uuid() || '.jpg';
    IF i = 1 THEN first_id := pid; first_photo := photo; END IF;
    BEGIN
      INSERT INTO public.souk_coffee_products (id, company_id, kind, name, quantity, min_order, origin, roast, photos)
        VALUES (pid, cid, CASE WHEN i = 1 THEN 'beans' ELSE 'capsules' END, 'قهوة تجربة ' || i, '1 كيلو', '5 كيلو', 'أرابيكا', 'medium', ARRAY[photo]);
      IF i = 21 THEN RAISE EXCEPTION 'TEST FAILED: twenty-first active product accepted'; END IF;
    EXCEPTION WHEN OTHERS THEN IF i < 21 OR SQLERRM NOT LIKE '%company_coffee_limit%' THEN RAISE; END IF; END;
  END LOOP;
  pid := gen_random_uuid();
  INSERT INTO public.souk_coffee_products (id, company_id, kind, name, quantity, min_order, photos, is_active)
    VALUES (pid, cid, 'ground', 'قهوة موقفة', '250 غرام', '10', ARRAY['coffee/' || pid || '/photo-' || gen_random_uuid() || '.jpg'], false);
  -- 3. No photo, a photo outside the product folder, an unknown kind or roast, and a long description are refused.
  BEGIN
    INSERT INTO public.souk_coffee_products (company_id, kind, name, quantity, min_order, is_active) VALUES (cid, 'beans', 'بلا تصويرة', '1', '1', false);
    RAISE EXCEPTION 'TEST FAILED: product without photo accepted';
  EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE '%invalid_photo%' THEN RAISE; END IF; END;
  BEGIN
    pid := gen_random_uuid();
    INSERT INTO public.souk_coffee_products (id, company_id, kind, name, quantity, min_order, photos, is_active)
      VALUES (pid, cid, 'beans', 'تصويرة برانية', '1', '1', ARRAY['new/' || pid || '/photo-' || gen_random_uuid() || '.jpg'], false);
    RAISE EXCEPTION 'TEST FAILED: foreign photo accepted';
  EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE '%invalid_photo%' THEN RAISE; END IF; END;
  BEGIN
    pid := gen_random_uuid();
    INSERT INTO public.souk_coffee_products (id, company_id, kind, name, quantity, min_order, photos, is_active)
      VALUES (pid, cid, 'machine', 'نوع غالط', '1', '1', ARRAY['coffee/' || pid || '/photo-' || gen_random_uuid() || '.jpg'], false);
    RAISE EXCEPTION 'TEST FAILED: unknown kind accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN
    UPDATE public.souk_coffee_products SET description = repeat('x', 601) WHERE id = first_id;
    RAISE EXCEPTION 'TEST FAILED: 601-character description accepted';
  EXCEPTION WHEN check_violation THEN NULL; END;
  RESET ROLE;
  -- A stored photo for the first product, to check who can read the file itself.
  INSERT INTO storage.objects (bucket_id, name) VALUES ('souk-photos', first_photo);

  -- 4. Distributor and technician: see the 20 active products (no phone, no counters), get the consented number.
  FOREACH who IN ARRAY ARRAY[distributor, technician] LOOP
    PERFORM set_config('request.jwt.claims', json_build_object('sub', who, 'role', 'authenticated')::text, true);
    SET LOCAL ROLE authenticated;
    IF NOT public.can_see_coffee_products() THEN RAISE EXCEPTION 'TEST FAILED: % refused', who; END IF;
    SELECT count(*) INTO n FROM public.souk_coffee_public_products WHERE company_id = cid;
    IF n <> 20 THEN RAISE EXCEPTION 'TEST FAILED: allowed account sees % products, expected 20', n; END IF;
    SELECT count(*) INTO n FROM public.souk_coffee_public_products WHERE company_id = cid AND kind = 'beans' AND company_city = 'الرباط';
    IF n <> 1 THEN RAISE EXCEPTION 'TEST FAILED: kind and city filter gives %', n; END IF;
    SELECT count(*) INTO n FROM public.souk_coffee_products;
    IF n <> 0 THEN RAISE EXCEPTION 'TEST FAILED: allowed account reads the raw table (counters)'; END IF;
    SELECT count(*) INTO n FROM public.souk_companies;
    IF n <> 0 THEN RAISE EXCEPTION 'TEST FAILED: allowed account reads the companies table (numbers)'; END IF;
    SELECT count(*) INTO n FROM storage.objects WHERE bucket_id = 'souk-photos' AND name = first_photo;
    -- Files are never read straight from storage; the server signs links after checking the product.
    IF n <> 0 THEN RAISE EXCEPTION 'TEST FAILED: member reads the stored photo directly'; END IF;
    phone := public.request_coffee_product_quote(first_id);
    IF phone IS DISTINCT FROM '212600000002' THEN RAISE EXCEPTION 'TEST FAILED: quote phone %', phone; END IF;
    PERFORM public.record_coffee_product_view(first_id);
    UPDATE public.souk_coffee_products SET name = 'X' WHERE id = first_id;
    DELETE FROM public.souk_coffee_products WHERE id = first_id;
    RESET ROLE;
  END LOOP;
  SELECT view_count * 10 + quote_click_count INTO n FROM public.souk_coffee_products WHERE id = first_id AND name = 'قهوة تجربة 1';
  IF n IS DISTINCT FROM 22 THEN RAISE EXCEPTION 'TEST FAILED: counters or member edit (%)', n; END IF;

  -- 5. Café owner and barista: nothing, no number, no photo, no counting.
  FOREACH who IN ARRAY ARRAY[owner_acc, barista] LOOP
    PERFORM set_config('request.jwt.claims', json_build_object('sub', who, 'role', 'authenticated')::text, true);
    SET LOCAL ROLE authenticated;
    IF public.can_see_coffee_products() THEN RAISE EXCEPTION 'TEST FAILED: % allowed', who; END IF;
    SELECT count(*) INTO n FROM public.souk_coffee_public_products;
    IF n <> 0 THEN RAISE EXCEPTION 'TEST FAILED: other profession sees % products', n; END IF;
    IF public.request_coffee_product_quote(first_id) IS NOT NULL THEN RAISE EXCEPTION 'TEST FAILED: other profession got the number'; END IF;
    PERFORM public.record_coffee_product_view(first_id);
    SELECT count(*) INTO n FROM storage.objects WHERE bucket_id = 'souk-photos' AND name = first_photo;
    IF n <> 0 THEN RAISE EXCEPTION 'TEST FAILED: other profession reads the photo'; END IF;
    RESET ROLE;
  END LOOP;
  -- A café owner who saves a distributor profession on the profile still stays out.
  UPDATE public.profiles SET profession = 'موزع القهوة' WHERE id = owner_acc;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', owner_acc, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO n FROM public.souk_coffee_public_products;
  IF n <> 0 OR public.request_coffee_product_quote(first_id) IS NOT NULL THEN RAISE EXCEPTION 'TEST FAILED: owner with distributor profession got in'; END IF;
  RESET ROLE;

  -- 6. Visitor: no access to the window or the functions at all.
  PERFORM set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  SET LOCAL ROLE anon;
  BEGIN
    PERFORM 1 FROM public.souk_coffee_public_products;
    RAISE EXCEPTION 'TEST FAILED: visitor read coffee products';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    PERFORM public.request_coffee_product_quote(first_id);
    RAISE EXCEPTION 'TEST FAILED: visitor asked for the number';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    PERFORM public.record_coffee_product_view(first_id);
    RAISE EXCEPTION 'TEST FAILED: visitor counted a view';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  RESET ROLE;
  SELECT view_count * 10 + quote_click_count INTO n FROM public.souk_coffee_products WHERE id = first_id;
  IF n <> 22 THEN RAISE EXCEPTION 'TEST FAILED: refused accounts moved the counters (%)', n; END IF;

  -- 7. Admin sees them whatever the profession.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', admin_id, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO n FROM public.souk_coffee_public_products WHERE company_id = cid;
  IF n <> 20 THEN RAISE EXCEPTION 'TEST FAILED: admin sees % products', n; END IF;
  RESET ROLE;

  -- 8. Without consent no number and no count; stopped product and ended subscription hide everything, extension restores.
  UPDATE public.souk_companies SET show_phone = false WHERE id = cid;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', distributor, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  IF public.request_coffee_product_quote(first_id) IS NOT NULL THEN RAISE EXCEPTION 'TEST FAILED: phone without consent'; END IF;
  RESET ROLE;
  UPDATE public.souk_companies SET show_phone = true, sub_end = today - 1 WHERE id = cid;
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO n FROM public.souk_coffee_public_products WHERE company_id = cid;
  IF n <> 0 THEN RAISE EXCEPTION 'TEST FAILED: expired company still shows % products', n; END IF;
  IF public.request_coffee_product_quote(first_id) IS NOT NULL THEN RAISE EXCEPTION 'TEST FAILED: phone after expiry'; END IF;
  SELECT count(*) INTO n FROM storage.objects WHERE bucket_id = 'souk-photos' AND name = first_photo;
  IF n <> 0 THEN RAISE EXCEPTION 'TEST FAILED: photo readable after expiry'; END IF;
  RESET ROLE;
  SELECT count(*) INTO n FROM public.souk_coffee_products WHERE company_id = cid;
  IF n <> 21 THEN RAISE EXCEPTION 'TEST FAILED: expiry deleted products (%)', n; END IF;
  UPDATE public.souk_companies SET sub_end = today + 30 WHERE id = cid;
  UPDATE public.souk_coffee_products SET is_active = false WHERE id = first_id;
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO n FROM public.souk_coffee_public_products WHERE company_id = cid;
  IF n <> 19 THEN RAISE EXCEPTION 'TEST FAILED: after extension and one stop, % products', n; END IF;
  RESET ROLE;
  SELECT view_count * 10 + quote_click_count INTO n FROM public.souk_coffee_products WHERE id = first_id;
  IF n <> 22 THEN RAISE EXCEPTION 'TEST FAILED: refused presses were counted (%)', n; END IF;

  -- 9. The used and new sections are untouched.
  SELECT count(*) INTO n FROM public.souk_public_listings;
  IF n <> used_before THEN RAISE EXCEPTION 'TEST FAILED: used listings changed'; END IF;
  SELECT count(*) INTO n FROM public.souk_new_public_listings;
  IF n <> new_before THEN RAISE EXCEPTION 'TEST FAILED: new listings changed'; END IF;

  RAISE EXCEPTION 'souk coffee rules: all checks passed (rolled back)';
END $$;
