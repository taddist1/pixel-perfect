-- Admin approval gates emergency calls and coffee products. Run with the database's privileged query tool.
-- Always ends with an exception so nothing is kept: success reads "verified accounts: all checks passed (rolled back)".
DO $$
DECLARE tech uuid; cid uuid; n int;
BEGIN
  SELECT p.id INTO tech FROM public.profiles p WHERE p.account_type = 'seeker' AND p.profession = 'تقني آلات القهوة' AND p.city IS NOT NULL
    AND p.is_available AND NOT public.has_role(p.id, 'admin') LIMIT 1;
  IF tech IS NULL THEN RAISE EXCEPTION 'missing fixture'; END IF;
  DELETE FROM public.verified_accounts WHERE user_id = tech;
  INSERT INTO public.service_calls (owner_id, owner_name, city, phone, description, guest_token_hash)
    SELECT NULL, 'ضيف تجربة', city, '+212612345678', 'تجربة اعتماد', 'test-hash-verified' FROM public.profiles WHERE id = tech RETURNING id INTO cid;
  IF EXISTS (SELECT 1 FROM public.notifications WHERE user_id = tech AND body = 'تجربة اعتماد') THEN RAISE EXCEPTION 'unapproved technician was alerted'; END IF;

  -- Not approved: no list, no acceptance, no coffee products, and no self-approval.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', tech, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO n FROM public.open_service_calls();
  IF n <> 0 THEN RAISE EXCEPTION 'unapproved technician sees open calls'; END IF;
  BEGIN PERFORM public.accept_service_call(cid); RAISE EXCEPTION 'unapproved technician accepted a call';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'not verified' THEN RAISE; END IF; END;
  IF public.can_see_coffee_products() THEN RAISE EXCEPTION 'unapproved technician sees coffee products'; END IF;
  BEGIN INSERT INTO public.verified_accounts (user_id) VALUES (tech); RAISE EXCEPTION 'member approved themselves';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  RESET ROLE;

  -- Approved by an admin: everything opens.
  INSERT INTO public.verified_accounts (user_id) VALUES (tech);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO n FROM public.verified_accounts;
  IF n <> 1 THEN RAISE EXCEPTION 'member reads % approval rows instead of their own', n; END IF;
  SELECT count(*) INTO n FROM public.open_service_calls() o WHERE o.id = cid;
  IF n <> 1 THEN RAISE EXCEPTION 'approved technician misses the call'; END IF;
  IF NOT public.can_see_coffee_products() THEN RAISE EXCEPTION 'approved technician refused coffee products'; END IF;
  IF NOT public.accept_service_call(cid) THEN RAISE EXCEPTION 'approved technician could not accept'; END IF;
  RESET ROLE;
  RAISE EXCEPTION 'verified accounts: all checks passed (rolled back)';
END $$;
