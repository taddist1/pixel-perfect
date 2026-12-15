CREATE TABLE public.whatsapp_quote_requests (
 id uuid PRIMARY KEY,
 distributor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 business_name text NOT NULL CHECK (char_length(business_name) BETWEEN 1 AND 120),
 city text NOT NULL CHECK (char_length(city) BETWEEN 1 AND 80),
 phone text NOT NULL CHECK (char_length(phone) BETWEEN 8 AND 30),
 products text NOT NULL CHECK (char_length(products) BETWEEN 1 AND 500),
 quantity text NOT NULL CHECK (char_length(quantity) BETWEEN 1 AND 120),
 notes text NOT NULL DEFAULT '' CHECK (char_length(notes) <= 1000),
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.whatsapp_quote_requests TO authenticated;
GRANT ALL ON public.whatsapp_quote_requests TO service_role;
ALTER TABLE public.whatsapp_quote_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Distributors read own whatsapp quotes" ON public.whatsapp_quote_requests FOR SELECT TO authenticated USING (distributor_id = (select auth.uid()));
CREATE INDEX whatsapp_quote_requests_distributor_created_idx ON public.whatsapp_quote_requests(distributor_id, created_at DESC);
COMMENT ON TABLE public.whatsapp_quote_requests IS 'Requests saved before opening WhatsApp; not confirmation of WhatsApp sending or delivery.';