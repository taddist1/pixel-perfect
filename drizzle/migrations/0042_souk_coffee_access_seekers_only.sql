CREATE OR REPLACE FUNCTION public.can_see_coffee_products() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NOT NULL AND (
    public.has_role(auth.uid(), 'admin')
    OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.account_type = 'seeker'
      AND (btrim(p.profession) IN ('موزع القهوة', 'موزّع القهوة') OR p.profession = 'تقني آلات القهوة'))
  );
$$;