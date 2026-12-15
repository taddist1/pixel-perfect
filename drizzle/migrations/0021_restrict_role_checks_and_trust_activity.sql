CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT _user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = _user_id AND role = _role
    );
$$;

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.seeker_trust_stats()
RETURNS TABLE(seeker_id uuid, total integer, answered integer, accepted integer)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_uid uuid := auth.uid();
BEGIN
  IF current_uid IS NULL THEN
    RAISE EXCEPTION 'authentication required';
  END IF;

  IF public.has_role(current_uid, 'admin'::public.app_role) THEN
    RETURN QUERY
      SELECT jr.seeker_id, count(*)::int,
        count(*) FILTER (WHERE jr.status <> 'pending')::int,
        count(*) FILTER (WHERE jr.status = 'accepted')::int
      FROM public.job_requests AS jr
      GROUP BY jr.seeker_id;
  ELSE
    RETURN QUERY
      SELECT jr.seeker_id, count(*)::int,
        count(*) FILTER (WHERE jr.status <> 'pending')::int,
        count(*) FILTER (WHERE jr.status = 'accepted')::int
      FROM public.job_requests AS jr
      WHERE jr.seeker_id = current_uid
      GROUP BY jr.seeker_id;
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.seeker_trust_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.seeker_trust_stats() TO authenticated, service_role;