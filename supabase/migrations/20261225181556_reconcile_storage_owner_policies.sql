-- Storage ownership is compared as text. Keep the locked initial SQL intact.
alter policy listing_media_owner_insert on storage.objects to authenticated
  with check (bucket_id = 'listing-media' and owner_id::text = auth.uid()::text);

alter policy listing_media_owner_read on storage.objects to authenticated
  using (bucket_id = 'listing-media' and (owner_id::text = auth.uid()::text or public.is_staff()));

alter policy listing_media_owner_delete on storage.objects to authenticated
  using (bucket_id = 'listing-media' and (owner_id::text = auth.uid()::text or public.is_staff()));
