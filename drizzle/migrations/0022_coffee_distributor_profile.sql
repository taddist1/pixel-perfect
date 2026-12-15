ALTER TABLE public.profiles
  ADD COLUMN company_name text,
  ADD COLUMN distribution_products text,
  ADD COLUMN distribution_brands text,
  ADD COLUMN distribution_areas text,
  ADD COLUMN order_terms text;

CREATE OR REPLACE VIEW public.public_seekers AS
SELECT id, full_name, city, profession, experience_years, avatar_url, created_at, phone, is_available, skills,
  company_name, distribution_products, distribution_brands, distribution_areas, order_terms
FROM public.profiles
WHERE account_type = 'seeker';

GRANT SELECT ON public.public_seekers TO anon, authenticated;
GRANT ALL ON public.public_seekers TO service_role;