DROP TRIGGER IF EXISTS quote_requests_notify ON public.quote_requests;
DROP TRIGGER IF EXISTS quote_requests_guard ON public.quote_requests;
DROP FUNCTION IF EXISTS public.notify_quote_request();
DROP FUNCTION IF EXISTS public.quote_requests_guard();
DROP POLICY IF EXISTS "owners send quote requests" ON public.quote_requests;
DROP POLICY IF EXISTS "distributor answers quote requests" ON public.quote_requests;
DROP POLICY IF EXISTS "parties read quote requests" ON public.quote_requests;
REVOKE ALL ON public.quote_requests FROM authenticated, anon;
COMMENT ON TABLE public.quote_requests IS 'DEPRECATED: quote requests are sent by WhatsApp only; nothing is stored.';