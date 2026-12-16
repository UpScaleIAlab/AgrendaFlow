-- FM Digital Growth: tenant-isolation smoke test.
-- Replace the four UUID placeholders before running this script.
-- Use two active/internal test businesses with at least one row in each table.
-- This script runs inside a transaction and rolls back at the end.

begin;

-- =========================
-- TEST 1: user A cannot see business B or B's operational data
-- =========================
set local role authenticated;
select set_config('request.jwt.claim.sub', 'USER_A_UUID', true);
select set_config('request.jwt.claim.role', 'authenticated', true);

select 'businesses_B_visible_to_A' as test, count(*) as visible_rows
from public.businesses
where id = 'BUSINESS_B_UUID';

select 'services_B_visible_to_A' as test, count(*) as visible_rows
from public.services
where business_id = 'BUSINESS_B_UUID';

select 'working_hours_B_visible_to_A' as test, count(*) as visible_rows
from public.working_hours
where business_id = 'BUSINESS_B_UUID';

select 'customers_B_visible_to_A' as test, count(*) as visible_rows
from public.customers
where business_id = 'BUSINESS_B_UUID';

select 'appointments_B_visible_to_A' as test, count(*) as visible_rows
from public.appointments
where business_id = 'BUSINESS_B_UUID';

select 'blocked_times_B_visible_to_A' as test, count(*) as visible_rows
from public.blocked_times
where business_id = 'BUSINESS_B_UUID';

select 'weekly_blocked_times_B_visible_to_A' as test, count(*) as visible_rows
from public.weekly_blocked_times
where business_id = 'BUSINESS_B_UUID';

select 'appointment_notifications_B_visible_to_A' as test, count(*) as visible_rows
from public.appointment_notifications
where business_id = 'BUSINESS_B_UUID';

select 'referrals_from_B_visible_to_A' as test, count(*) as visible_rows
from public.business_referrals
where referrer_business_id = 'BUSINESS_B_UUID';

select 'credits_for_B_visible_to_A' as test, count(*) as visible_rows
from public.business_referral_credits
where referrer_business_id = 'BUSINESS_B_UUID';

-- Both updates must return zero rows. No data is changed by the test.
update public.appointments
   set notes = coalesce(notes, '') || ' [RLS-TEST]'
 where business_id = 'BUSINESS_B_UUID'
returning id;

update public.businesses
   set phone = phone
 where id = 'BUSINESS_B_UUID'
returning id;

reset role;

-- =========================
-- TEST 2: user B cannot see business A or A's operational data
-- =========================
set local role authenticated;
select set_config('request.jwt.claim.sub', 'USER_B_UUID', true);
select set_config('request.jwt.claim.role', 'authenticated', true);

select 'businesses_A_visible_to_B' as test, count(*) as visible_rows
from public.businesses
where id = 'BUSINESS_A_UUID';

select 'services_A_visible_to_B' as test, count(*) as visible_rows
from public.services
where business_id = 'BUSINESS_A_UUID';

select 'working_hours_A_visible_to_B' as test, count(*) as visible_rows
from public.working_hours
where business_id = 'BUSINESS_A_UUID';

select 'customers_A_visible_to_B' as test, count(*) as visible_rows
from public.customers
where business_id = 'BUSINESS_A_UUID';

select 'appointments_A_visible_to_B' as test, count(*) as visible_rows
from public.appointments
where business_id = 'BUSINESS_A_UUID';

select 'blocked_times_A_visible_to_B' as test, count(*) as visible_rows
from public.blocked_times
where business_id = 'BUSINESS_A_UUID';

select 'weekly_blocked_times_A_visible_to_B' as test, count(*) as visible_rows
from public.weekly_blocked_times
where business_id = 'BUSINESS_A_UUID';

select 'appointment_notifications_A_visible_to_B' as test, count(*) as visible_rows
from public.appointment_notifications
where business_id = 'BUSINESS_A_UUID';

select 'referrals_from_A_visible_to_B' as test, count(*) as visible_rows
from public.business_referrals
where referrer_business_id = 'BUSINESS_A_UUID';

select 'credits_for_A_visible_to_B' as test, count(*) as visible_rows
from public.business_referral_credits
where referrer_business_id = 'BUSINESS_A_UUID';

update public.appointments
   set notes = coalesce(notes, '') || ' [RLS-TEST]'
 where business_id = 'BUSINESS_A_UUID'
returning id;

update public.businesses
   set phone = phone
 where id = 'BUSINESS_A_UUID'
returning id;

reset role;
rollback;

-- Expected result for every *_visible_to_* test: visible_rows = 0.
-- Expected result for both UPDATE statements: zero rows returned.
-- The businesses table itself should return exactly one row to its owner
-- when queried with WHERE owner_id = auth.uid().
