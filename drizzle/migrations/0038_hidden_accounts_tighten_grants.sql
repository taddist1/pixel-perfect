REVOKE ALL ON public.hidden_accounts FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.hidden_accounts TO authenticated;