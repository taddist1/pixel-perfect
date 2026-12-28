-- Hidden accounts: run with the database's privileged query tool (it switches to the visitor and member roles).
-- Always ends with an exception so nothing is kept: success reads "hidden accounts rules: all checks passed (rolled back)".
-- Picks one seeker, one job owner and one store seller, hides them, and reads as a visitor and as the hidden member.
DO $$
DECLARE
  seeker uuid; job_owner uuid; seller uuid; n int;
BEGIN
  SELECT id INTO seeker FROM public.public_seekers LIMIT 1;
  SELECT owner_id INTO job_owner FROM public.jobs LIMIT 1;
  SELECT owner_id INTO seller FROM public.souk_public_listings LIMIT 1;
  IF seeker IS NULL OR job_owner IS NULL OR seller IS NULL THEN RAISE EXCEPTION 'missing fixture'; END IF;
  INSERT INTO public.hidden_accounts (user_id) VALUES (seeker), (job_owner), (seller) ON CONFLICT DO NOTHING;

  SET LOCAL ROLE anon;
  SELECT count(*) INTO n FROM public.public_seekers WHERE id = seeker;
  IF n <> 0 THEN RAISE EXCEPTION 'hidden seeker is still public'; END IF;
  SELECT count(*) INTO n FROM public.jobs WHERE owner_id = job_owner;
  IF n <> 0 THEN RAISE EXCEPTION 'hidden owner jobs are still public'; END IF;
  SELECT count(*) INTO n FROM public.souk_public_listings WHERE owner_id = seller;
  IF n <> 0 THEN RAISE EXCEPTION 'hidden seller listings are still in the public store'; END IF;
  SELECT count(*) INTO n FROM public.souk_listings WHERE owner_id = seller;
  IF n <> 0 THEN RAISE EXCEPTION 'hidden seller listings are still readable'; END IF;
  BEGIN
    PERFORM 1 FROM public.hidden_accounts;
    RAISE EXCEPTION 'visitor can read the hidden list';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  -- Another signed-in member sees nothing either, and cannot change the list.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO n FROM public.jobs WHERE owner_id = job_owner;
  IF n <> 0 THEN RAISE EXCEPTION 'hidden owner jobs visible to members'; END IF;
  SELECT count(*) INTO n FROM public.souk_listings WHERE owner_id = seller;
  IF n <> 0 THEN RAISE EXCEPTION 'hidden seller listings visible to members'; END IF;
  SELECT count(*) INTO n FROM public.hidden_accounts;
  IF n <> 0 THEN RAISE EXCEPTION 'member can read the hidden list'; END IF;
  BEGIN
    PERFORM public.reveal_seeker_phone(seeker);
    RAISE EXCEPTION 'hidden seeker phone was revealed';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'phone_unavailable' THEN RAISE; END IF;
  END;
  RESET ROLE;

  -- The hidden member still sees their own jobs and listings, and cannot un-hide themselves.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', job_owner, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO n FROM public.jobs WHERE owner_id = job_owner;
  IF n = 0 THEN RAISE EXCEPTION 'hidden owner lost their own jobs'; END IF;
  DELETE FROM public.hidden_accounts WHERE user_id = job_owner;
  RESET ROLE;
  IF NOT private.is_account_hidden(job_owner) THEN RAISE EXCEPTION 'member un-hid themselves'; END IF;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', seller, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO n FROM public.souk_listings WHERE owner_id = seller;
  IF n = 0 THEN RAISE EXCEPTION 'hidden seller lost their own listings'; END IF;
  RESET ROLE;

  -- Restoring brings everything back.
  DELETE FROM public.hidden_accounts WHERE user_id IN (seeker, job_owner, seller);
  SET LOCAL ROLE anon;
  SELECT count(*) INTO n FROM public.public_seekers WHERE id = seeker;
  IF n <> 1 THEN RAISE EXCEPTION 'restored seeker did not come back'; END IF;
  SELECT count(*) INTO n FROM public.jobs WHERE owner_id = job_owner;
  IF n = 0 THEN RAISE EXCEPTION 'restored jobs did not come back'; END IF;
  SELECT count(*) INTO n FROM public.souk_public_listings WHERE owner_id = seller;
  IF n = 0 THEN RAISE EXCEPTION 'restored listings did not come back'; END IF;
  RESET ROLE;
  RAISE EXCEPTION 'hidden accounts rules: all checks passed (rolled back)';
END $$;
