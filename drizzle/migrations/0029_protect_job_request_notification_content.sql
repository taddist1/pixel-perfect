CREATE TABLE public.job_request_notice_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.job_request_notice_events TO service_role;
ALTER TABLE public.job_request_notice_events ENABLE ROW LEVEL SECURITY;
CREATE INDEX job_request_notice_sender_idx ON public.job_request_notice_events(sender_id, created_at);
CREATE INDEX job_request_notice_recipient_idx ON public.job_request_notice_events(recipient_id, created_at);
CREATE OR REPLACE FUNCTION public.notify_job_request()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE sender uuid; recipient uuid; notice_title text; notice_body text;
BEGIN
 IF TG_OP = 'INSERT' THEN
  sender := NEW.owner_id; recipient := NEW.seeker_id;
  notice_title := 'طلب عمل جديد';
  notice_body := 'توصلتي بطلب عمل جديد. دخل لحسابك باش تشوف التفاصيل.';
 ELSIF NEW.status IS DISTINCT FROM OLD.status OR NEW.reply IS DISTINCT FROM OLD.reply THEN
  sender := NEW.seeker_id; recipient := NEW.owner_id;
  notice_title := CASE NEW.status WHEN 'accepted' THEN 'تم قبول طلبك ✅' WHEN 'declined' THEN 'تم رفض طلبك' ELSE 'رد جديد على طلبك' END;
  notice_body := 'كاين تحديث على طلب العمل ديالك. دخل لحسابك باش تشوف التفاصيل.';
 ELSE
  RETURN NEW;
 END IF;
 -- Stable lock ordering also serializes opposite-direction replies safely.
 PERFORM pg_advisory_xact_lock(hashtextextended('job-notice:' || least(sender::text, recipient::text), 0));
 IF sender <> recipient THEN
  PERFORM pg_advisory_xact_lock(hashtextextended('job-notice:' || greatest(sender::text, recipient::text), 0));
 END IF;
 IF (SELECT count(*) FROM public.job_request_notice_events WHERE sender_id = sender AND created_at > now() - interval '1 hour') >= 10
 OR (SELECT count(*) FROM public.job_request_notice_events WHERE recipient_id = recipient AND created_at > now() - interval '1 hour') >= 3 THEN
  RETURN NEW;
 END IF;
 INSERT INTO public.job_request_notice_events(sender_id, recipient_id) VALUES(sender, recipient);
 INSERT INTO public.notifications(user_id, title, body, url) VALUES(recipient, notice_title, notice_body, '/account');
 RETURN NEW;
END;
$$;