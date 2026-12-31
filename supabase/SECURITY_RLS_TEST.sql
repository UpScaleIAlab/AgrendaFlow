-- FM Digital Growth: consolidated tenant-isolation test.
-- Account A: RedSaludS (internal).
-- Account B: Barberia Elite (trial expired).
--
-- The script temporarily extends Barberia Elite's trial inside a transaction,
-- runs read-only RLS checks as each authenticated user, restores the exact
-- original trial_ends_at value, commits only that restoration, and returns
-- ALL test outcomes in one final result table.
--
-- Run the entire script at once in Supabase SQL Editor using the postgres role.
-- Do not run only part of this script.

begin;

-- Safety checks: ensure the two IDs still identify the expected accounts.
do $$
begin
  if not exists (
    select 1
    from public.businesses
    where id = '9a68c134-6c3f-4be9-873a-14cff17b2e55'
      and owner_id = 'b08f2e09-e00e-421d-812d-326c9b4b1944'
      and subscription_status = 'internal'
  ) then
    raise exception 'Account A is not the expected RedSaludS internal business.';
  end if;

  if not exists (
    select 1
    from public.businesses
    where id = 'a1d1cc13-a291-43f7-95a2-700216449a5b'
      and owner_id = '40b4280b-dc53-4e03-84d9-e4f87dc671fc'
      and subscription_status = 'trial'
      and trial_ends_at = '2026-12-09 04:24:37.600437+00'::timestamptz
  ) then
    raise exception 'Account B trial value differs from the expected original value. Stop and review before testing.';
  end if;
end $$;

-- One temporary table collects the checks so Supabase displays one result set.
create temp table fm_rls_test_results (
  account_name text not null,
  test_name text not null,
  visible_rows bigint not null,
  expected text not null
);

grant insert, select on table pg_temp.fm_rls_test_results to authenticated;

-- Temporarily activate Account B only for the duration of this transaction.
update public.businesses
   set trial_ends_at = now() + interval '1 day'
 where id = 'a1d1cc13-a291-43f7-95a2-700216449a5b'
   and owner_id = '40b4280b-dc53-4e03-84d9-e4f87dc671fc'
   and subscription_status = 'trial';

-- =========================
-- Account A: RedSaludS
-- =========================
set local role authenticated;
select set_config('request.jwt.claim.sub', 'b08f2e09-e00e-421d-812d-326c9b4b1944', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"b08f2e09-e00e-421d-812d-326c9b4b1944","role":"authenticated"}',
  true
);

insert into pg_temp.fm_rls_test_results
  (account_name, test_name, visible_rows, expected)
select 'RedSaludS', 'own_business', count(*)::bigint, '>= 1'
from public.businesses
where id = '9a68c134-6c3f-4be9-873a-14cff17b2e55'
union all
select 'RedSaludS', 'own_services', count(*)::bigint, '>= 1'
from public.services
where business_id = '9a68c134-6c3f-4be9-873a-14cff17b2e55'
union all
select 'RedSaludS', 'own_working_hours', count(*)::bigint, '>= 1'
from public.working_hours
where business_id = '9a68c134-6c3f-4be9-873a-14cff17b2e55'
union all
select 'RedSaludS', 'own_customers', count(*)::bigint, '>= 1'
from public.customers
where business_id = '9a68c134-6c3f-4be9-873a-14cff17b2e55'
union all
select 'RedSaludS', 'own_appointments', count(*)::bigint, '>= 1'
from public.appointments
where business_id = '9a68c134-6c3f-4be9-873a-14cff17b2e55'
union all
select 'RedSaludS', 'other_business_visible', count(*)::bigint, '0'
from public.businesses
where id = 'a1d1cc13-a291-43f7-95a2-700216449a5b'
union all
select 'RedSaludS', 'other_services_visible', count(*)::bigint, '0'
from public.services
where business_id = 'a1d1cc13-a291-43f7-95a2-700216449a5b'
union all
select 'RedSaludS', 'other_working_hours_visible', count(*)::bigint, '0'
from public.working_hours
where business_id = 'a1d1cc13-a291-43f7-95a2-700216449a5b'
union all
select 'RedSaludS', 'other_customers_visible', count(*)::bigint, '0'
from public.customers
where business_id = 'a1d1cc13-a291-43f7-95a2-700216449a5b'
union all
select 'RedSaludS', 'other_appointments_visible', count(*)::bigint, '0'
from public.appointments
where business_id = 'a1d1cc13-a291-43f7-95a2-700216449a5b'
union all
select 'RedSaludS', 'other_blocked_times_visible', count(*)::bigint, '0'
from public.blocked_times
where business_id = 'a1d1cc13-a291-43f7-95a2-700216449a5b'
union all
select 'RedSaludS', 'other_weekly_blocks_visible', count(*)::bigint, '0'
from public.weekly_blocked_times
where business_id = 'a1d1cc13-a291-43f7-95a2-700216449a5b'
union all
select 'RedSaludS', 'other_notifications_visible', count(*)::bigint, '0'
from public.appointment_notifications
where business_id = 'a1d1cc13-a291-43f7-95a2-700216449a5b'
union all
select 'RedSaludS', 'other_referrals_visible', count(*)::bigint, '0'
from public.business_referrals
where referrer_business_id = 'a1d1cc13-a291-43f7-95a2-700216449a5b'
union all
select 'RedSaludS', 'other_referral_credits_visible', count(*)::bigint, '0'
from public.business_referral_credits
where referrer_business_id = 'a1d1cc13-a291-43f7-95a2-700216449a5b';

-- No-op UPDATEs: own records should be writable; the other tenant's records
-- must be filtered by RLS. The selected columns have no data-changing value.
with changed as (
  update public.appointments
     set notes = notes
   where business_id = '9a68c134-6c3f-4be9-873a-14cff17b2e55'
  returning id
)
insert into pg_temp.fm_rls_test_results
select 'RedSaludS', 'own_appointments_update', count(*)::bigint, '>= 1'
from changed;

with changed as (
  update public.appointments
     set notes = notes
   where business_id = 'a1d1cc13-a291-43f7-95a2-700216449a5b'
  returning id
)
insert into pg_temp.fm_rls_test_results
select 'RedSaludS', 'other_appointments_update', count(*)::bigint, '0'
from changed;

with changed as (
  update public.businesses
     set phone = phone
   where id = '9a68c134-6c3f-4be9-873a-14cff17b2e55'
  returning id
)
insert into pg_temp.fm_rls_test_results
select 'RedSaludS', 'own_business_update', count(*)::bigint, '>= 1'
from changed;

with changed as (
  update public.businesses
     set phone = phone
   where id = 'a1d1cc13-a291-43f7-95a2-700216449a5b'
  returning id
)
insert into pg_temp.fm_rls_test_results
select 'RedSaludS', 'other_business_update', count(*)::bigint, '0'
from changed;

reset role;

-- =========================
-- Account B: Barberia Elite
-- =========================
set local role authenticated;
select set_config('request.jwt.claim.sub', '40b4280b-dc53-4e03-84d9-e4f87dc671fc', true);
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"40b4280b-dc53-4e03-84d9-e4f87dc671fc","role":"authenticated"}',
  true
);

insert into pg_temp.fm_rls_test_results
  (account_name, test_name, visible_rows, expected)
select 'Barberia Elite', 'own_business', count(*)::bigint, '>= 1'
from public.businesses
where id = 'a1d1cc13-a291-43f7-95a2-700216449a5b'
union all
select 'Barberia Elite', 'own_services', count(*)::bigint, '>= 1'
from public.services
where business_id = 'a1d1cc13-a291-43f7-95a2-700216449a5b'
union all
select 'Barberia Elite', 'own_working_hours', count(*)::bigint, '>= 1'
from public.working_hours
where business_id = 'a1d1cc13-a291-43f7-95a2-700216449a5b'
union all
select 'Barberia Elite', 'own_customers', count(*)::bigint, '>= 1'
from public.customers
where business_id = 'a1d1cc13-a291-43f7-95a2-700216449a5b'
union all
select 'Barberia Elite', 'own_appointments', count(*)::bigint, '>= 1'
from public.appointments
where business_id = 'a1d1cc13-a291-43f7-95a2-700216449a5b'
union all
select 'Barberia Elite', 'other_business_visible', count(*)::bigint, '0'
from public.businesses
where id = '9a68c134-6c3f-4be9-873a-14cff17b2e55'
union all
select 'Barberia Elite', 'other_services_visible', count(*)::bigint, '0'
from public.services
where business_id = '9a68c134-6c3f-4be9-873a-14cff17b2e55'
union all
select 'Barberia Elite', 'other_working_hours_visible', count(*)::bigint, '0'
from public.working_hours
where business_id = '9a68c134-6c3f-4be9-873a-14cff17b2e55'
union all
select 'Barberia Elite', 'other_customers_visible', count(*)::bigint, '0'
from public.customers
where business_id = '9a68c134-6c3f-4be9-873a-14cff17b2e55'
union all
select 'Barberia Elite', 'other_appointments_visible', count(*)::bigint, '0'
from public.appointments
where business_id = '9a68c134-6c3f-4be9-873a-14cff17b2e55'
union all
select 'Barberia Elite', 'other_blocked_times_visible', count(*)::bigint, '0'
from public.blocked_times
where business_id = '9a68c134-6c3f-4be9-873a-14cff17b2e55'
union all
select 'Barberia Elite', 'other_weekly_blocks_visible', count(*)::bigint, '0'
from public.weekly_blocked_times
where business_id = '9a68c134-6c3f-4be9-873a-14cff17b2e55'
union all
select 'Barberia Elite', 'other_notifications_visible', count(*)::bigint, '0'
from public.appointment_notifications
where business_id = '9a68c134-6c3f-4be9-873a-14cff17b2e55'
union all
select 'Barberia Elite', 'other_referrals_visible', count(*)::bigint, '0'
from public.business_referrals
where referrer_business_id = '9a68c134-6c3f-4be9-873a-14cff17b2e55'
union all
select 'Barberia Elite', 'other_referral_credits_visible', count(*)::bigint, '0'
from public.business_referral_credits
where referrer_business_id = '9a68c134-6c3f-4be9-873a-14cff17b2e55';

-- No-op UPDATEs in the opposite direction.
with changed as (
  update public.appointments
     set notes = notes
   where business_id = 'a1d1cc13-a291-43f7-95a2-700216449a5b'
  returning id
)
insert into pg_temp.fm_rls_test_results
select 'Barberia Elite', 'own_appointments_update', count(*)::bigint, '>= 1'
from changed;

with changed as (
  update public.appointments
     set notes = notes
   where business_id = '9a68c134-6c3f-4be9-873a-14cff17b2e55'
  returning id
)
insert into pg_temp.fm_rls_test_results
select 'Barberia Elite', 'other_appointments_update', count(*)::bigint, '0'
from changed;

with changed as (
  update public.businesses
     set phone = phone
   where id = 'a1d1cc13-a291-43f7-95a2-700216449a5b'
  returning id
)
insert into pg_temp.fm_rls_test_results
select 'Barberia Elite', 'own_business_update', count(*)::bigint, '>= 1'
from changed;

with changed as (
  update public.businesses
     set phone = phone
   where id = '9a68c134-6c3f-4be9-873a-14cff17b2e55'
  returning id
)
insert into pg_temp.fm_rls_test_results
select 'Barberia Elite', 'other_business_update', count(*)::bigint, '0'
from changed;

reset role;

-- Restore Barberia Elite's exact original trial expiry before committing.
update public.businesses
   set trial_ends_at = '2026-12-09 04:24:37.600437+00'::timestamptz
 where id = 'a1d1cc13-a291-43f7-95a2-700216449a5b'
   and owner_id = '40b4280b-dc53-4e03-84d9-e4f87dc671fc'
   and subscription_status = 'trial';

-- Record that the original trial end was restored.
insert into pg_temp.fm_rls_test_results
  (account_name, test_name, visible_rows, expected)
select
  'System',
  'barberia_trial_restored',
  count(*)::bigint,
  '1'
from public.businesses
where id = 'a1d1cc13-a291-43f7-95a2-700216449a5b'
  and owner_id = '40b4280b-dc53-4e03-84d9-e4f87dc671fc'
  and subscription_status = 'trial'
  and trial_ends_at = '2026-12-09 04:24:37.600437+00'::timestamptz;

-- Commit only the temporary results table and the restored original value.
commit;

-- This is the single result set to send back.
select
  account_name,
  test_name,
  visible_rows,
  expected,
  case
    when expected = '0' and visible_rows = 0 then 'PASS'
    when expected = '>= 1' and visible_rows >= 1 then 'PASS'
    when expected = '1' and visible_rows = 1 then 'PASS'
    else 'REVIEW'
  end as result
from pg_temp.fm_rls_test_results
order by
  case account_name when 'RedSaludS' then 1 else 2 end,
  case when test_name like 'own_%' then 1 else 2 end,
  test_name;
