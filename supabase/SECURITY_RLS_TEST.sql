-- FM Digital Growth: read-only tenant-isolation regression test.
-- Run as postgres in Supabase SQL Editor. Uses a transaction and always ROLLBACK.
-- No business, customer, appointment, trial, billing, or Auth row is modified.

begin;

create temporary table fmdg_security_targets on commit drop as
select a.id as business_a,
       a.owner_id as owner_a,
       b.id as business_b,
       b.owner_id as owner_b
  from public.businesses a
  join public.businesses b on a.id < b.id
 where a.owner_id is not null
   and b.owner_id is not null
 order by a.created_at, b.created_at
 limit 1;

do $preflight$
begin
  if (select count(*) from pg_temp.fmdg_security_targets) <> 1 then
    raise exception 'Se requieren al menos dos negocios con propietarios distintos para probar el aislamiento.';
  end if;
  if (select owner_a=owner_b from pg_temp.fmdg_security_targets) then
    raise exception 'Los dos negocios de prueba tienen el mismo propietario.';
  end if;
end;
$preflight$;

create temporary table fmdg_security_results(
  identity_label text not null,
  table_name text not null,
  visible_other_tenant_rows bigint not null,
  result text not null
) on commit drop;

grant select on pg_temp.fmdg_security_targets to authenticated;
grant insert, select on pg_temp.fmdg_security_results to authenticated;

-- Identity A: every query against B's tenant data must return zero rows.
set local role authenticated;
select set_config('request.jwt.claim.sub',(select owner_a::text from pg_temp.fmdg_security_targets),true);
select set_config('request.jwt.claim.role','authenticated',true);
select set_config(
  'request.jwt.claims',
  jsonb_build_object('sub',(select owner_a from pg_temp.fmdg_security_targets),'role','authenticated')::text,
  true
);

insert into pg_temp.fmdg_security_results
select 'A', 'businesses', count(*)::bigint,
       case when count(*)=0 then 'PASS' else 'FAIL' end
  from public.businesses
 where id=(select business_b from pg_temp.fmdg_security_targets)
union all
select 'A', 'services', count(*)::bigint,
       case when count(*)=0 then 'PASS' else 'FAIL' end
  from public.services
 where business_id=(select business_b from pg_temp.fmdg_security_targets)
union all
select 'A', 'customers', count(*)::bigint,
       case when count(*)=0 then 'PASS' else 'FAIL' end
  from public.customers
 where business_id=(select business_b from pg_temp.fmdg_security_targets)
union all
select 'A', 'appointments', count(*)::bigint,
       case when count(*)=0 then 'PASS' else 'FAIL' end
  from public.appointments
 where business_id=(select business_b from pg_temp.fmdg_security_targets)
union all
select 'A', 'professionals', count(*)::bigint,
       case when count(*)=0 then 'PASS' else 'FAIL' end
  from public.professionals
 where business_id=(select business_b from pg_temp.fmdg_security_targets)
union all
select 'A', 'working_hours', count(*)::bigint,
       case when count(*)=0 then 'PASS' else 'FAIL' end
  from public.working_hours
 where business_id=(select business_b from pg_temp.fmdg_security_targets)
union all
select 'A', 'blocked_times', count(*)::bigint,
       case when count(*)=0 then 'PASS' else 'FAIL' end
  from public.blocked_times
 where business_id=(select business_b from pg_temp.fmdg_security_targets)
union all
select 'A', 'weekly_blocked_times', count(*)::bigint,
       case when count(*)=0 then 'PASS' else 'FAIL' end
  from public.weekly_blocked_times
 where business_id=(select business_b from pg_temp.fmdg_security_targets)
union all
select 'A', 'appointment_notifications', count(*)::bigint,
       case when count(*)=0 then 'PASS' else 'FAIL' end
  from public.appointment_notifications
 where business_id=(select business_b from pg_temp.fmdg_security_targets);

reset role;

-- Identity B: repeat in the opposite direction.
set local role authenticated;
select set_config('request.jwt.claim.sub',(select owner_b::text from pg_temp.fmdg_security_targets),true);
select set_config('request.jwt.claim.role','authenticated',true);
select set_config(
  'request.jwt.claims',
  jsonb_build_object('sub',(select owner_b from pg_temp.fmdg_security_targets),'role','authenticated')::text,
  true
);

insert into pg_temp.fmdg_security_results
select 'B', 'businesses', count(*)::bigint,
       case when count(*)=0 then 'PASS' else 'FAIL' end
  from public.businesses
 where id=(select business_a from pg_temp.fmdg_security_targets)
union all
select 'B', 'services', count(*)::bigint,
       case when count(*)=0 then 'PASS' else 'FAIL' end
  from public.services
 where business_id=(select business_a from pg_temp.fmdg_security_targets)
union all
select 'B', 'customers', count(*)::bigint,
       case when count(*)=0 then 'PASS' else 'FAIL' end
  from public.customers
 where business_id=(select business_a from pg_temp.fmdg_security_targets)
union all
select 'B', 'appointments', count(*)::bigint,
       case when count(*)=0 then 'PASS' else 'FAIL' end
  from public.appointments
 where business_id=(select business_a from pg_temp.fmdg_security_targets)
union all
select 'B', 'professionals', count(*)::bigint,
       case when count(*)=0 then 'PASS' else 'FAIL' end
  from public.professionals
 where business_id=(select business_a from pg_temp.fmdg_security_targets)
union all
select 'B', 'working_hours', count(*)::bigint,
       case when count(*)=0 then 'PASS' else 'FAIL' end
  from public.working_hours
 where business_id=(select business_a from pg_temp.fmdg_security_targets)
union all
select 'B', 'blocked_times', count(*)::bigint,
       case when count(*)=0 then 'PASS' else 'FAIL' end
  from public.blocked_times
 where business_id=(select business_a from pg_temp.fmdg_security_targets)
union all
select 'B', 'weekly_blocked_times', count(*)::bigint,
       case when count(*)=0 then 'PASS' else 'FAIL' end
  from public.weekly_blocked_times
 where business_id=(select business_a from pg_temp.fmdg_security_targets)
union all
select 'B', 'appointment_notifications', count(*)::bigint,
       case when count(*)=0 then 'PASS' else 'FAIL' end
  from public.appointment_notifications
 where business_id=(select business_a from pg_temp.fmdg_security_targets);

reset role;

select identity_label,table_name,visible_other_tenant_rows,result
from pg_temp.fmdg_security_results
order by identity_label,table_name;

rollback;
