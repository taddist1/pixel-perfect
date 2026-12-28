-- Guest emergency rules enforced by the database. Run with a privileged session.
-- Always ends with an exception so nothing is kept: success reads
-- "emergency rules: all checks passed (rolled back)"; any other error is a failed check.
DO $$
DECLARE tech uuid; cid uuid; n int; i int;
BEGIN
  -- 3 guest requests per phone per 24h.
  FOR i IN 1..3 LOOP
    IF claim_service_call_slot('t-phone-1', 't-client-' || i) <> 'ok' THEN RAISE EXCEPTION 'phone slot % refused', i; END IF;
  END LOOP;
  IF claim_service_call_slot('t-phone-1', 't-client-4') <> 'phone_limit' THEN RAISE EXCEPTION 'fourth request for a phone accepted'; END IF;
  -- 10 per connection per 24h.
  FOR i IN 1..10 LOOP
    IF claim_service_call_slot('t-phone-x' || i, 't-client-9') <> 'ok' THEN RAISE EXCEPTION 'connection slot % refused', i; END IF;
  END LOOP;
  IF claim_service_call_slot('t-phone-y', 't-client-9') <> 'client_limit' THEN RAISE EXCEPTION 'eleventh request for a connection accepted'; END IF;
  IF claim_service_call_slot('t-phone-z', NULL) <> 'ok' THEN RAISE EXCEPTION 'unknown connection refused'; END IF;

  -- Only server code may claim slots; visitors cannot read requests or list open ones.
  IF has_function_privilege('anon', 'claim_service_call_slot(text,text)', 'execute')
     OR has_function_privilege('authenticated', 'claim_service_call_slot(text,text)', 'execute') THEN RAISE EXCEPTION 'slot claim is callable from the browser'; END IF;
  IF has_function_privilege('anon', 'open_service_calls()', 'execute') THEN RAISE EXCEPTION 'open list callable signed out'; END IF;
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'service_calls'
      AND cmd IN ('SELECT', 'ALL') AND roles && ARRAY['anon', 'public']::name[]) THEN RAISE EXCEPTION 'visitors can read requests'; END IF;
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'service_calls'
      AND cmd = 'SELECT' AND qual NOT LIKE '%auth.uid()%') THEN RAISE EXCEPTION 'requests readable beyond their parties'; END IF;

  -- A guest request needs no account, and a technician can accept it.
  SELECT id INTO tech FROM profiles WHERE account_type = 'seeker' AND city IS NOT NULL LIMIT 1;
  INSERT INTO verified_accounts (user_id) VALUES (tech) ON CONFLICT DO NOTHING; -- only approved accounts take calls (verified-accounts.sql)
  INSERT INTO service_calls (owner_id, owner_name, city, phone, description, guest_token_hash)
    SELECT NULL, 'ضيف تجربة', city, '+212612345678', 'تجربة طلب زائر', 'test-hash-1' FROM profiles WHERE id = tech
    RETURNING id INTO cid;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', tech, 'role', 'authenticated')::text, true);
  -- The open list shows the request with a first name only and no phone column.
  SELECT count(*) INTO n FROM open_service_calls() o WHERE o.id = cid AND o.requester_first_name = 'ضيف';
  IF n <> 1 THEN RAISE EXCEPTION 'guest request missing from the technician list'; END IF;
  IF EXISTS (SELECT 1 FROM information_schema.parameters p JOIN information_schema.routines r USING (specific_name)
      WHERE r.routine_name = 'open_service_calls' AND p.parameter_name IN ('phone', 'owner_name', 'taker_phone')) THEN
    RAISE EXCEPTION 'open list exposes contact details';
  END IF;
  IF NOT accept_service_call(cid) THEN RAISE EXCEPTION 'guest request could not be accepted'; END IF;
  IF accept_service_call(cid) THEN RAISE EXCEPTION 'request accepted twice'; END IF;
  SELECT count(*) INTO n FROM service_calls WHERE id = cid AND status = 'taken' AND taker_id = tech;
  IF n <> 1 THEN RAISE EXCEPTION 'acceptance not stored'; END IF;
  -- A request with no requester at all is refused.
  BEGIN
    INSERT INTO service_calls (owner_id, city, phone, description) VALUES (NULL, 'x', '+212612345678', 'بلا صاحب');
    RAISE EXCEPTION 'ownerless request stored';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  RAISE EXCEPTION 'emergency rules: all checks passed (rolled back)';
END $$;
