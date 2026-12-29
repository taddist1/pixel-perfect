CREATE OR REPLACE FUNCTION public.job_requests_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.seeker_id <> OLD.seeker_id OR NEW.owner_id <> OLD.owner_id OR NEW.message <> OLD.message OR NEW.owner_name <> OLD.owner_name OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'not allowed';
  END IF;
  IF OLD.status <> 'pending' AND (NEW.status IS DISTINCT FROM OLD.status OR NEW.reply IS DISTINCT FROM OLD.reply) THEN
    RAISE EXCEPTION 'request already answered';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status NOT IN ('accepted', 'declined') THEN
    RAISE EXCEPTION 'request already answered';
  END IF;
  IF NEW.status <> OLD.status OR NEW.reply IS DISTINCT FROM OLD.reply THEN
    NEW.replied_at := now();
  ELSIF current_user IN ('authenticated', 'anon') THEN
    -- The answer time opens the review window, so members never choose it.
    NEW.replied_at := OLD.replied_at;
  END IF;
  RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.reviews_wait_after_acceptance()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE has_accepted boolean; accepted_at timestamptz;
BEGIN
  SELECT count(*) > 0, min(replied_at) INTO has_accepted, accepted_at
  FROM public.job_requests
  WHERE owner_id = NEW.author_id AND seeker_id = NEW.seeker_id AND status = 'accepted';
  -- Without an accepted request the row policy refuses the review.
  IF NOT has_accepted THEN RETURN NEW; END IF;
  IF accepted_at IS NULL OR accepted_at > now() - interval '24 hours' THEN
    RAISE EXCEPTION 'review_too_early'
      USING DETAIL = coalesce(to_char((accepted_at + interval '24 hours') AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), '');
  END IF;
  RETURN NEW;
END $function$;

REVOKE ALL ON FUNCTION public.reviews_wait_after_acceptance() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS reviews_wait_after_acceptance ON public.reviews;
CREATE TRIGGER reviews_wait_after_acceptance BEFORE INSERT ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.reviews_wait_after_acceptance();