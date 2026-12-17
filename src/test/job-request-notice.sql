-- Database regression tests. Every notification/event write is rolled back
-- inside a subtransaction; no real request or external push is created.
DO $test$
DECLARE
  people uuid[];
  old_notices uuid[];
  n integer;
BEGIN
  SELECT array_agg(id) INTO people FROM (
    SELECT p.id FROM public.profiles p JOIN auth.users u ON u.id = p.id
    ORDER BY p.id LIMIT 12
  ) users_for_test;
  IF coalesce(array_length(people, 1), 0) < 12 THEN
    RAISE EXCEPTION 'Notification regression test requires twelve existing profiles';
  END IF;
  SELECT coalesce(array_agg(id), ARRAY[]::uuid[]) INTO old_notices FROM public.notifications;
  BEGIN
    DELETE FROM public.job_request_notice_events
    WHERE sender_id = ANY(people) OR recipient_id = ANY(people);
    CREATE TEMP TABLE job_notice_regression (LIKE public.job_requests INCLUDING DEFAULTS) ON COMMIT DROP;
    CREATE TRIGGER test_job_notice AFTER INSERT OR UPDATE ON job_notice_regression
    FOR EACH ROW EXECUTE FUNCTION public.notify_job_request();

    FOR n IN 1..4 LOOP
      INSERT INTO job_notice_regression(owner_id, seeker_id, owner_name, message)
      VALUES(people[1], people[2], 'UNTRUSTED NAME', 'UNTRUSTED MESSAGE');
    END LOOP;
    IF (SELECT count(*) FROM job_notice_regression) <> 4 THEN
      RAISE EXCEPTION 'Quota must not discard private requests';
    END IF;
    IF (SELECT count(*) FROM public.notifications WHERE NOT (id = ANY(old_notices))) <> 3 THEN
      RAISE EXCEPTION 'Recipient notification quota failed';
    END IF;
    IF EXISTS (SELECT 1 FROM public.notifications WHERE NOT (id = ANY(old_notices))
      AND (title <> 'طلب عمل جديد' OR body <> 'توصلتي بطلب عمل جديد. دخل لحسابك باش تشوف التفاصيل.')) THEN
      RAISE EXCEPTION 'Request content escaped the fixed template';
    END IF;

    UPDATE job_notice_regression SET status = 'accepted', reply = 'UNTRUSTED REPLY';
    IF (SELECT count(*) FROM public.notifications WHERE NOT (id = ANY(old_notices))) <> 6 THEN
      RAISE EXCEPTION 'Reply notification quota failed';
    END IF;
    IF EXISTS (SELECT 1 FROM public.notifications WHERE NOT (id = ANY(old_notices))
      AND (title LIKE '%UNTRUSTED%' OR body LIKE '%UNTRUSTED%')) THEN
      RAISE EXCEPTION 'Sender content leaked into a notification';
    END IF;

    DELETE FROM public.job_request_notice_events
    WHERE sender_id = ANY(people) OR recipient_id = ANY(people);
    SELECT coalesce(array_agg(id), ARRAY[]::uuid[]) INTO old_notices FROM public.notifications;
    FOR n IN 2..12 LOOP
      INSERT INTO job_notice_regression(owner_id, seeker_id, owner_name, message)
      VALUES(people[1], people[n], 'UNTRUSTED NAME', 'UNTRUSTED MESSAGE');
    END LOOP;
    IF (SELECT count(*) FROM public.notifications WHERE NOT (id = ANY(old_notices))) <> 10 THEN
      RAISE EXCEPTION 'Sender notification quota failed';
    END IF;
    RAISE EXCEPTION USING ERRCODE = 'Z0001', MESSAGE = 'rollback successful notification tests';
  EXCEPTION WHEN SQLSTATE 'Z0001' THEN
    RAISE NOTICE 'PASS: fixed request/reply templates, recipient quota, sender quota, private request preservation';
  END;
END;
$test$;