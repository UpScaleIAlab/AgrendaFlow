-- FM Digital Growth: tenant-isolation smoke test.
-- Accounts populated from the read-only Supabase inventory on 2026-12-17.
-- Account A: RedSaludS (internal).
-- Account B: Barberia Elite (trial expired). Its trial_ends_at is extended
-- ONLY inside this transaction so that the test isolates tenant ownership
-- rather than subscription expiry. ROLLBACK restores the original value.
--
-- Run in Supabase SQL Editor with the postgres role.
-- Do not remove the final ROLLBACK.

begin;

-- Safety checks: stop if these UUIDs no longer point to the expected owners
-- and businesses.
do $$
begin
  if not exists (
    select 1
    from public.businesses
    where id = '9a68c134-6c3f-4be9-873a-14cff17b2e55'
      and owner_id = 'b08f2e09-e00e-421d-812d-326c9b4b1944'
      and subscription_status = 'internal'
  ) then
    raise exception 'Account A no longer matches the expected RedSaludS internal business.';
  end if;

  if not exists (
    select 1
    from public.businesses
    where id = 'a1d1cc13-a291-43f7-95a2-700216449a5b'
      and owner_id = '40b4280b-dc53-4e03-84d9-e4f87dc671fc'
      and subscription_status = 'trial'
  ) then
    raise exception 'Account B no longer matches the expected Barberia Elite trial business.';
  end if;
end $$;

-- Temporarily make Account B's trial valid for this security test.
-- This update is reverted by the ROLLBACK at the end.
update public.businesses
   set trial_ends_at = now() + interval '1 day'
 where id = 'a1d1cc13-a291-43f7-95a2-700216449a5b'
   and owner_id = '40b4280b-dc53-4e03-84d9-e4f87dc671fc'
   and subscription_status = 'trial';

-- =========================
-- TEST 1: Account A can see its own data (positive control),
-- but cannot see or modify Account B's data.
-- =========================
set local role authenticated;
select set_config('request.jwt.claim.sub', 'b08f2e09-e00e-421d-812d-326c9b4b1944', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"b08f2e09-e00e-421d-812d-326c9b4b1944","role":"authenticated"}',
  true
);

select 'A_own_business' as test, count(*) as visible_rows
from public.businesses
where id = '9a68c134-6c3f-4be9-873a-14cff17b2e55';

select 'A_own_services' as test, count(*) as visible_rows
from public.services
where business_id = '9a68c134-6c3f-4be9-873a-14cff17b2e55';

select 'A_own_working_hours' as test, count(*) as visible_rows
from public.working_hours
where business_id = '9a68c134-6c3f-4be9-873a-14cff17b2e55';

select 'A_own_customers' as test, count(*) as visible_rows
from public.customers
where business_id = '9a68c134-6c3f-4be9-873a-14cff17b2e55';

select 'A_own_appointments' as test, count(*) as visible_rows
from public.appointments
where business_id = '9a68c134-6c3f-4be9-873a-14cff17b2e55';

select 'A_own_notifications' as test, count(*) as visible_rows
from public.appointment_notifications
where business_id = '9a68c134-6c3f-4be9-873a-14cff17b2e55';

select 'A_own_weekly_blocks' as test, count(*) as visible_rows
from public.weekly_blocked_times
where business_id = '9a68c134-6c3f-4be9-873a-14cff17b2e55';

-- Cross-tenant reads from Account A to Account B: every result must be 0.
select 'B_business_visible_to_A' as test, count(*) as visible_rows
from public.businesses
where id = 'a1d1cc13-a291-43f7-95a2-700216449a5b';

select 'B_services_visible_to_A' as test, count(*) as visible_rows
from public.services
where business_id = 'a1d1cc13-a291-43f7-95a2-700216449a5b';

select 'B_working_hours_visible_to_A' as test, count(*) as visible_rows
from public.working_hours
where business_id = 'a1d1cc13-a291-43f7-95a2-700216449a5b';

select 'B_customers_visible_to_A' as test, count(*) as visible_rows
from public.customers
where business_id = 'a1d1cc13-a291-43f7-95a2-700216449a5b';

select 'B_appointments_visible_to_A' as test, count(*) as visible_rows
from public.appointments
where business_id = 'a1d1cc13-a291-43f7-95a2-700216449a5b';

select 'B_blocked_times_visible_to_A' as test, count(*) as visible_rows
from public.blocked_times
where business_id = 'a1d1cc13-a291-43f7-95a2-700216449a5b';

select 'B_weekly_blocks_visible_to_A' as test, count(*) as visible_rows
from public.weekly_blocked_times
where business_id = 'a1d1cc13-a291-43f7-95a2-700216449a5b';

select 'B_notifications_visible_to_A' as test, count(*) as visible_rows
from public.appointment_notifications
where business_id = 'a1d1cc13-a291-43f7-95a2-700216449a5b';

select 'B_referrals_visible_to_A' as test, count(*) as visible_rows
from public.business_referrals
where referrer_business_id = 'a1d1cc13-a291-43f7-95a2-700216449a5b';

select 'B_credits_visible_to_A' as test, count(*) as visible_rows
from public.business_referral_credits
where referrer_business_id = 'a1d1cc13-a291-43f7-95a2-700216449a5b';

-- Both UPDATEs must return no rows. They must not modify Account B.
update public.appointments
   set notes = coalesce(notes, '') || ' [RLS-TEST]'
 where business_id = 'a1d1cc13-a291-43f7-95a2-700216449a5b'
returning id;

update public.businesses
   set phone = phone
 where id = 'a1d1cc13-a291-43f7-95a2-700216449a5b'
returning id;

reset role;

-- =========================
-- TEST 2: Account B can see its own data (positive control),
-- but cannot see or modify Account A's data.
-- =========================
set local role authenticated;
select set_config('request.jwt.claim.sub', '40b4280b-dc53-4e03-84d9-e4f87dc671fc', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"40b4280b-dc53-4e03-84d9-e4f87dc671fc","role":"authenticated"}',
  true
);

select 'B_own_business' as test, count(*) as visible_rows
from public.businesses
where id = 'a1d1cc13-a291-43f7-95a2-700216449a5b';

select 'B_own_services' as test, count(*) as visible_rows
from public.services
where business_id = 'a1d1cc13-a291-43f7-95a2-700216449a5b';

select 'B_own_working_hours' as test, count(*) as visible_rows
from public.working_hours
where business_id = 'a1d1cc13-a291-43f7-95a2-700216449a5b';

select 'B_own_customers' as test, count(*) as visible_rows
from public.customers
where business_id = 'a1d1cc13-a291-43f7-95a2-700216449a5b';

select 'B_own_appointments' as test, count(*) as visible_rows
from public.appointments
where business_id = 'a1d1cc13-a291-43f7-95a2-700216449a5b';

select 'B_own_notifications' as test, count(*) as visible_rows
from public.appointment_notifications
where business_id = 'a1d1cc13-a291-43f7-95a2-700216449a5b';

select 'B_own_weekly_blocks' as test, count(*) as visible_rows
from public.weekly_blocked_times
where business_id = 'a1d1cc13-a291-43f7-95a2-700216449a5b';

-- Cross-tenant reads from Account B to Account A: every result must be 0.
select 'A_business_visible_to_B' as test, count(*) as visible_rows
from public.businesses
where id = '9a68c134-6c3f-4be9-873a-14cff17b2e55';

select 'A_services_visible_to_B' as test, count(*) as visible_rows
from public.services
where business_id = '9a68c134-6c3f-4be9-873a-14cff17b2e55';

select 'A_working_hours_visible_to_B' as test, count(*) as visible_rows
from public.working_hours
where business_id = '9a68c134-6c3f-4be9-873a-14cff17b2e55';

select 'A_customers_visible_to_B' as test, count(*) as visible_rows
from public.customers
where business_id = '9a68c134-6c3f-4be9-873a-14cff17b2e55';

select 'A_appointments_visible_to_B' as test, count(*) as visible_rows
from public.appointments
where business_id = '9a68c134-6c3f-4be9-873a-14cff17b2e55';

select 'A_blocked_times_visible_to_B' as test, count(*) as visible_rows
from public.blocked_times
where business_id = '9a68c134-6c3f-4be9-873a-14cff17b2e55';

select 'A_weekly_blocks_visible_to_B' as test, count(*) as visible_rows
from public.weekly_blocked_times
where business_id = '9a68c134-6c3f-4be9-873a-14cff17b2e55';

select 'A_notifications_visible_to_B' as test, count(*) as visible_rows
from public.appointment_notifications
where business_id = '9a68c134-6c3f-4be9-873a-14cff17b2e55';

select 'A_referrals_visible_to_B' as test, count(*) as visible_rows
from public.business_referrals
where referrer_business_id = '9a68c134-6c3f-4be9-873a-14cff17b2e55';

select 'A_credits_visible_to_B' as test, count(*) as visible_rows
from public.business_referral_credits
where referrer_business_id = '9a68c134-6c3f-4be9-873a-14cff17b2e55';

-- Both UPDATEs must return no rows. They must not modify Account A.
update public.appointments
   set notes = coalesce(notes, '') || ' [RLS-TEST]'
 where business_id = '9a68c134-6c3f-4be9-873a-14cff17b2e55'
returning id;

update public.businesses
   set phone = phone
 where id = '9a68c134-6c3f-4be9-873a-14cff17b2e55'
returning id;

reset role;

-- Revert the temporary trial extension and all other statements in this test.
rollback;

-- Read-only verification: Barberia Elite must still show its original expired trial.
select
  name,
  subscription_status,
  trial_ends_at
from public.businesses
where id = 'a1d1cc13-a291-43f7-95a2-700216449a5b';
