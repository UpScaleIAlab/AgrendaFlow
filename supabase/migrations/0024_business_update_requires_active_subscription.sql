-- FM Digital Growth 0024: prevent expired owners from bypassing
-- the active-subscription UPDATE policy on businesses.
--
-- The previous af_business_owner_logo_update policy was permissive and
-- applied to every UPDATE on the row, not only logo_url. Because PostgreSQL
-- combines permissive policies with OR, it also allowed owners with expired
-- trials/subscriptions to update other columns granted to authenticated.
--
-- Keep af_business_owner_update_active as the sole authenticated UPDATE
-- policy. The SELECT policy remains in place so owners can still reach the
-- expired-account flow and their retained business record.

begin;

drop policy if exists af_business_owner_logo_update
  on public.businesses;

notify pgrst, 'reload schema';

commit;
