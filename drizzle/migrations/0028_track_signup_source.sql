ALTER TABLE public.profiles ADD COLUMN signup_source text;
COMMENT ON COLUMN public.profiles.signup_source IS 'Landing page the account was created from; NULL = general sign-up. Written at account creation only.';

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.profiles (id, full_name, signup_source)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'full_name',
    CASE WHEN NEW.raw_user_meta_data->>'signup_source' = 'technician_landing' THEN 'technician_landing' END
  );
  RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.profiles_account_type_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.signup_source := NULL;
    RETURN NEW;
  END IF;
  NEW.signup_source := OLD.signup_source;
  IF OLD.account_type IS NOT NULL
     AND NEW.account_type IS DISTINCT FROM OLD.account_type THEN
    RAISE EXCEPTION 'account_type can only be changed by an admin';
  END IF;
  RETURN NEW;
END $function$;

DROP TRIGGER profiles_account_type_guard ON public.profiles;
CREATE TRIGGER profiles_account_type_guard BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.profiles_account_type_guard();