-- New reviews only: the reviewer and the reviewed account may not share a phone number (same person, two accounts).
CREATE OR REPLACE FUNCTION public.reviews_no_self_review() RETURNS trigger
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE a text; s text;
BEGIN
  SELECT right(regexp_replace(coalesce(phone, ''), '\D', '', 'g'), 9) INTO a FROM public.profiles WHERE id = NEW.author_id;
  SELECT right(regexp_replace(coalesce(phone, ''), '\D', '', 'g'), 9) INTO s FROM public.profiles WHERE id = NEW.seeker_id;
  IF NEW.author_id = NEW.seeker_id OR (length(a) = 9 AND a = s) THEN RAISE EXCEPTION 'same_person'; END IF;
  RETURN NEW;
END $function$;
REVOKE EXECUTE ON FUNCTION public.reviews_no_self_review() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER reviews_no_self_review BEFORE INSERT ON public.reviews FOR EACH ROW EXECUTE FUNCTION public.reviews_no_self_review();