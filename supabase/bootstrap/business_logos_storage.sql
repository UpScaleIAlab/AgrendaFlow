-- FM Digital Growth: reproducible Storage bucket configuration.
-- Rechecked against the live AgendaFlow project on 2026-12-26.
-- Storage policies on storage.objects are captured by the pg-delta baseline.
-- This file handles only the bucket row, which is data rather than schema DDL.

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
