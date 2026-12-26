-- FM Digital Growth: reproducible Storage setup for business logos.
-- Rechecked against the live AgendaFlow project on 2026-12-26.
-- Safe to apply after Supabase creates the managed storage schema.
-- Bucket configuration (the bucket row is data and is not included in schema pulls).

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'business-logos',
  'business-logos',
  true,
  3145728,
  array['image/png', 'image/jpeg', 'image/webp']::text[]
)
on conflict (id) do update
set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Storage policies verified from pg_policies on the live project.
drop policy if exists af_business_logos_owner_delete on storage.objects;
create policy af_business_logos_owner_delete
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'business-logos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists af_business_logos_owner_insert on storage.objects;
create policy af_business_logos_owner_insert
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'business-logos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists af_business_logos_owner_update on storage.objects;
create policy af_business_logos_owner_update
on storage.objects
for update
to authenticated
using (
  bucket_id = 'business-logos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'business-logos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists af_business_logos_public_read on storage.objects;
create policy af_business_logos_public_read
on storage.objects
for select
to anon, authenticated
using (bucket_id = 'business-logos');
