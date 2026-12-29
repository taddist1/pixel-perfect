-- Direct-write hardening. Run with the database's privileged query tool (it switches to visitor and member roles).
-- Always ends with an exception so nothing is kept: success reads "security hardening: all checks passed (rolled back)".
DO $$
DECLARE
  admin_a uuid; admin_b uuid; member uuid; owner uuid; seeker uuid; listing uuid;
  jid uuid; cid uuid; rid uuid; nid uuid; n int; ts timestamptz; old timestamptz := '2020-01-01T00:00:00Z';
BEGIN
  SELECT user_id INTO admin_a FROM public.user_roles WHERE role = 'admin' LIMIT 1;
  SELECT id INTO owner FROM public.profiles WHERE account_type = 'owner' AND id <> admin_a AND NOT public.has_role(id, 'admin') LIMIT 1;
  SELECT id INTO seeker FROM public.profiles WHERE account_type = 'seeker' AND id <> admin_a AND NOT public.has_role(id, 'admin') LIMIT 1;
  SELECT id INTO admin_b FROM public.profiles WHERE id NOT IN (admin_a, owner, seeker) AND NOT public.has_role(id, 'admin') LIMIT 1;
  SELECT id INTO member FROM public.profiles WHERE id NOT IN (admin_a, owner, seeker, admin_b) AND NOT public.has_role(id, 'admin') LIMIT 1;
  SELECT id INTO listing FROM public.souk_listings WHERE owner_id <> seeker LIMIT 1;
  IF admin_a IS NULL OR owner IS NULL OR seeker IS NULL OR admin_b IS NULL OR member IS NULL OR listing IS NULL THEN RAISE EXCEPTION 'missing fixture'; END IF;
  INSERT INTO public.user_roles (user_id, role) VALUES (admin_b, 'admin');
  INSERT INTO public.trust_adjustments (seeker_id, adjustment, note) VALUES (admin_a, -5, 'test')
    ON CONFLICT (seeker_id) DO UPDATE SET adjustment = -5;
  INSERT INTO public.notifications (user_id, title) VALUES (seeker, 'test') RETURNING id INTO nid;
  INSERT INTO public.job_requests (seeker_id, owner_id, message) VALUES (seeker, owner, 'test') RETURNING id INTO rid;

  -- The hidden-account check is no longer callable through the API, yet public lists still work.
  IF to_regprocedure('public.is_account_hidden(uuid)') IS NOT NULL THEN RAISE EXCEPTION 'hidden check still in the API schema'; END IF;
  SET LOCAL ROLE anon;
  PERFORM 1 FROM public.public_seekers LIMIT 1;
  PERFORM 1 FROM public.souk_public_listings LIMIT 1;
  PERFORM 1 FROM public.jobs LIMIT 1;
  RESET ROLE;

  -- An admin cannot hide themselves or another admin, nor delete their own trust adjustment.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', admin_a, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN INSERT INTO public.hidden_accounts (user_id) VALUES (admin_a); RAISE EXCEPTION 'admin hid themselves';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN INSERT INTO public.hidden_accounts (user_id) VALUES (admin_b); RAISE EXCEPTION 'admin hid another admin';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN INSERT INTO public.hidden_accounts (user_id) VALUES (member); RAISE EXCEPTION 'direct hide still possible (server only)';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  DELETE FROM public.trust_adjustments WHERE seeker_id = admin_a;
  SELECT count(*) INTO n FROM public.trust_adjustments WHERE seeker_id = admin_a;
  IF n <> 1 THEN RAISE EXCEPTION 'admin deleted their own trust adjustment'; END IF;
  RESET ROLE;

  -- Owner: dates come from the database; filled jobs are private; an emergency call can only be closed.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', owner, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  INSERT INTO public.jobs (owner_id, title, business_name, city, role, created_at) VALUES (owner, 'test', 'test', 'test-city', 'test', old) RETURNING id, created_at INTO jid, ts;
  IF ts = old THEN RAISE EXCEPTION 'job created with a chosen date'; END IF;
  UPDATE public.jobs SET created_at = old, is_filled = true WHERE id = jid RETURNING created_at INTO ts;
  IF ts = old THEN RAISE EXCEPTION 'job date changed'; END IF;
  SELECT count(*) INTO n FROM public.jobs WHERE id = jid;
  IF n <> 1 THEN RAISE EXCEPTION 'owner lost their filled job'; END IF;
  UPDATE public.profiles SET created_at = old WHERE id = owner RETURNING created_at INTO ts;
  IF ts = old THEN RAISE EXCEPTION 'signup date changed'; END IF;
  INSERT INTO public.service_calls (owner_id, owner_name, city, phone, description) VALUES (owner, 'test', 'test-city', '+212600000000', 'test call') RETURNING id INTO cid;
  BEGIN UPDATE public.service_calls SET status = 'closed', taker_id = seeker WHERE id = cid; RAISE EXCEPTION 'owner assigned a technician';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'only closing is allowed' THEN RAISE; END IF; END;
  UPDATE public.service_calls SET status = 'closed' WHERE id = cid;
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', '', true);
  SET LOCAL ROLE anon;
  SELECT count(*) INTO n FROM public.jobs WHERE id = jid;
  IF n <> 0 THEN RAISE EXCEPTION 'filled job is public'; END IF;
  RESET ROLE;

  -- Seeker: marks notices read only; answers a request once; reports keep the real date.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', seeker, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  UPDATE public.notifications SET read_at = now() WHERE id = nid;
  BEGIN UPDATE public.notifications SET pushed_at = now() WHERE id = nid; RAISE EXCEPTION 'member changed push state';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  UPDATE public.job_requests SET status = 'accepted', reply = 'ok' WHERE id = rid;
  BEGIN UPDATE public.job_requests SET status = 'declined' WHERE id = rid; RAISE EXCEPTION 'decision changed';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'request already answered' THEN RAISE; END IF; END;
  BEGIN UPDATE public.job_requests SET reply = 'again' WHERE id = rid; RAISE EXCEPTION 'reply changed';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'request already answered' THEN RAISE; END IF; END;
  INSERT INTO public.souk_reports (listing_id, reporter_id, reason, note, created_at) VALUES (listing, seeker, 'other', 'test', old)
    ON CONFLICT DO NOTHING;
  RESET ROLE;
  IF EXISTS (SELECT 1 FROM public.souk_reports WHERE reporter_id = seeker AND created_at = old) THEN RAISE EXCEPTION 'report saved with a chosen date'; END IF;

  -- The seeker cannot move the answer time, and the owner cannot review before 24 hours have passed.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', seeker, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  UPDATE public.job_requests SET replied_at = old WHERE id = rid;
  RESET ROLE;
  IF EXISTS (SELECT 1 FROM public.job_requests WHERE id = rid AND replied_at = old) THEN RAISE EXCEPTION 'member chose the answer time'; END IF;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', owner, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    INSERT INTO public.reviews (seeker_id, author_id, author_name, author_type, rating, comment) VALUES (seeker, owner, 'test', 'owner', 5, 'too early');
    RAISE EXCEPTION 'review accepted before 24 hours';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'review_too_early' THEN RAISE; END IF; END;
  RESET ROLE;
  UPDATE public.job_requests SET replied_at = now() - interval '23 hours 59 minutes' WHERE id = rid;
  SET LOCAL ROLE authenticated;
  BEGIN
    INSERT INTO public.reviews (seeker_id, author_id, author_name, author_type, rating, comment) VALUES (seeker, owner, 'test', 'owner', 5, 'still early');
    RAISE EXCEPTION 'review accepted one minute early';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'review_too_early' THEN RAISE; END IF; END;
  RESET ROLE;
  UPDATE public.job_requests SET replied_at = now() - interval '24 hours 1 minute' WHERE id = rid;

  -- Owner reviews after the wait: the date is the real one.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', owner, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  INSERT INTO public.reviews (seeker_id, author_id, author_name, author_type, rating, comment, created_at)
    VALUES (seeker, owner, 'test', 'owner', 5, 'test review', old);
  RESET ROLE;
  IF EXISTS (SELECT 1 FROM public.reviews WHERE author_id = owner AND seeker_id = seeker AND created_at = old) THEN RAISE EXCEPTION 'review saved with a chosen date'; END IF;

  -- New reviews only: the same person (same phone on both accounts) cannot review themselves.
  DELETE FROM public.reviews WHERE author_id = owner AND seeker_id = seeker;
  UPDATE public.profiles SET phone = '0611223344' WHERE id = owner;
  UPDATE public.profiles SET phone = '+212 611-223344' WHERE id = seeker;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', owner, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    INSERT INTO public.reviews (seeker_id, author_id, author_name, author_type, rating, comment) VALUES (seeker, owner, 'test', 'owner', 5, 'self review');
    RAISE EXCEPTION 'same person reviewed themselves';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'same_person' THEN RAISE; END IF; END;
  RESET ROLE;

  RAISE EXCEPTION 'security hardening: all checks passed (rolled back)';
END $$;
