ALTER TABLE public.push_subscriptions
  ADD CONSTRAINT push_subscriptions_known_provider CHECK (
    endpoint ~ '^https://fcm\.googleapis\.com/'
    OR endpoint ~ '^https://updates\.push\.services\.mozilla\.com/'
    OR endpoint ~ '^https://web\.push\.apple\.com/'
    OR endpoint ~ '^https://[a-z0-9-]+\.notify\.windows\.com/'
  );

REVOKE EXECUTE ON FUNCTION public.seeker_trust_stats() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.seeker_trust_stats() TO service_role;
COMMENT ON FUNCTION public.seeker_trust_stats() IS 'DEPRECATED: job requests are not verified work and must not contribute to trust scores.';