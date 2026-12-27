DROP POLICY "souk photos read own or admin" ON storage.objects;
CREATE POLICY "souk photos read own or admin" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'souk-photos' AND (
    (storage.foldername(name))[1] = (SELECT auth.uid())::text
    OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
    OR ((storage.foldername(name))[1] = 'coffee' AND EXISTS (
      SELECT 1 FROM public.souk_coffee_public_products v
      WHERE v.id::text = (storage.foldername(objects.name))[2] AND objects.name = ANY (v.photos)))
  ));