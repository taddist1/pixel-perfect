-- has_role() only answers for the caller, so a row policy cannot check the target's role:
-- hiding goes only through hideRegistration (server), which refuses self and admin targets.
DROP POLICY "admins hide accounts" ON public.hidden_accounts;
REVOKE INSERT, UPDATE ON public.hidden_accounts FROM authenticated, anon;