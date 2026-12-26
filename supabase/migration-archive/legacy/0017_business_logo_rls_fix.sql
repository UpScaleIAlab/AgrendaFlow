-- AgendaFlow 0017: repair logo upload/update permissions.
-- 0016 added storage policies and logo_url, but tenant hardening (0009)
-- intentionally limited business column updates and active-access updates.
begin;

-- Only allow authenticated users to update this one additional profile field.
grant update (logo_url) on table public.businesses to authenticated;

-- Logo is a business profile asset: the verified owner can update it even
-- when appointment-management access is temporarily inactive. Other columns
-- remain protected by column grants and the existing tenant policies.
drop policy if exists "af_business_owner_logo_update" on public.businesses;
create policy "af_business_owner_logo_update"
on public.businesses for update to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

-- Storage paths are namespaced by the authenticated user's UUID.
-- Avoid querying businesses from Storage RLS (which can itself be subject
-- to business-table RLS); a user can only write inside their own prefix.
drop policy if exists "af_business_logos_owner_insert" on storage.objects;
create policy "af_business_logos_owner_insert"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'business-logos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "af_business_logos_owner_update" on storage.objects;
create policy "af_business_logos_owner_update"
on storage.objects for update to authenticated
using (
  bucket_id = 'business-logos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'business-logos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "af_business_logos_owner_delete" on storage.objects;
create policy "af_business_logos_owner_delete"
on storage.objects for delete to authenticated
using (
  bucket_id = 'business-logos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

notify pgrst, 'reload schema';
commit;
