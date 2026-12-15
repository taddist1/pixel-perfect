ALTER TABLE public.profiles
  ADD COLUMN product_photos text[] NOT NULL DEFAULT '{}';
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_product_photos_max CHECK (cardinality(product_photos) <= 6);

CREATE OR REPLACE VIEW public.public_seekers AS
SELECT id, full_name, city, profession, experience_years, avatar_url, created_at, phone, is_available, skills,
  company_name, distribution_products, distribution_brands, distribution_areas, order_terms, product_photos
FROM public.profiles
WHERE account_type = 'seeker';

GRANT SELECT ON public.public_seekers TO anon, authenticated;
GRANT ALL ON public.public_seekers TO service_role;

CREATE POLICY "avatars own delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (select auth.uid())::text);

CREATE TABLE public.quote_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  distributor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  owner_name text NOT NULL DEFAULT '' CHECK (char_length(owner_name) <= 120),
  business_name text NOT NULL CHECK (char_length(business_name) BETWEEN 1 AND 120),
  city text NOT NULL CHECK (char_length(city) BETWEEN 1 AND 80),
  phone text NOT NULL CHECK (char_length(phone) BETWEEN 6 AND 20),
  products text NOT NULL CHECK (char_length(products) BETWEEN 1 AND 500),
  quantity text NOT NULL CHECK (char_length(quantity) BETWEEN 1 AND 120),
  notes text NOT NULL DEFAULT '' CHECK (char_length(notes) <= 1000),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','answered')),
  reply text CHECK (reply IS NULL OR char_length(reply) BETWEEN 1 AND 1500),
  created_at timestamptz NOT NULL DEFAULT now(),
  replied_at timestamptz
);
GRANT SELECT, INSERT, UPDATE ON public.quote_requests TO authenticated;
GRANT ALL ON public.quote_requests TO service_role;
ALTER TABLE public.quote_requests ENABLE ROW LEVEL SECURITY;

CREATE INDEX quote_requests_distributor_idx ON public.quote_requests (distributor_id, created_at DESC);
CREATE INDEX quote_requests_owner_idx ON public.quote_requests (owner_id, created_at DESC);

CREATE POLICY "parties read quote requests" ON public.quote_requests FOR SELECT TO authenticated
  USING ((select auth.uid()) = owner_id OR (select auth.uid()) = distributor_id);
CREATE POLICY "owners send quote requests" ON public.quote_requests FOR INSERT TO authenticated
  WITH CHECK (
    (select auth.uid()) = owner_id AND owner_id <> distributor_id
    AND status = 'pending' AND reply IS NULL AND replied_at IS NULL
    AND (SELECT account_type FROM public.profiles WHERE id = (select auth.uid())) = 'owner'
    AND EXISTS (SELECT 1 FROM public.profiles d WHERE d.id = distributor_id
      AND d.account_type = 'seeker' AND btrim(d.profession) IN ('موزع القهوة','موزّع القهوة'))
  );
CREATE POLICY "distributor answers quote requests" ON public.quote_requests FOR UPDATE TO authenticated
  USING ((select auth.uid()) = distributor_id) WITH CHECK ((select auth.uid()) = distributor_id);

CREATE OR REPLACE FUNCTION public.quote_requests_guard() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.id <> OLD.id OR NEW.distributor_id <> OLD.distributor_id OR NEW.owner_id <> OLD.owner_id
     OR NEW.owner_name <> OLD.owner_name OR NEW.business_name <> OLD.business_name OR NEW.city <> OLD.city
     OR NEW.phone <> OLD.phone OR NEW.products <> OLD.products OR NEW.quantity <> OLD.quantity
     OR NEW.notes <> OLD.notes OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'not allowed';
  END IF;
  IF OLD.status <> 'pending' THEN RAISE EXCEPTION 'request already answered'; END IF;
  IF NEW.status <> 'answered' OR NEW.reply IS NULL OR btrim(NEW.reply) = '' THEN
    RAISE EXCEPTION 'a reply is required';
  END IF;
  NEW.replied_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER quote_requests_guard BEFORE UPDATE ON public.quote_requests FOR EACH ROW EXECUTE FUNCTION public.quote_requests_guard();

CREATE OR REPLACE FUNCTION public.notify_quote_request() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO notifications(user_id, title, body, url)
    VALUES (NEW.distributor_id, 'طلب عرض ثمن جديد من ' || NEW.business_name,
      left(NEW.products || ' — ' || NEW.quantity || ' — ' || NEW.city, 140), '/account');
  ELSIF NEW.status <> OLD.status THEN
    INSERT INTO notifications(user_id, title, body, url)
    VALUES (NEW.owner_id, 'وصلك عرض ثمن ✅', COALESCE(left(NEW.reply, 140), ''), '/account');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER quote_requests_notify AFTER INSERT OR UPDATE ON public.quote_requests FOR EACH ROW EXECUTE FUNCTION public.notify_quote_request();

REVOKE EXECUTE ON FUNCTION public.quote_requests_guard() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_quote_request() FROM PUBLIC, anon, authenticated;