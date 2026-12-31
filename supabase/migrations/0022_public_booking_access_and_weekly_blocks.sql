-- FM Digital Growth 0022: restore public booking access checks and tenant security
-- for weekly recurring blocks.
-- Apply after the existing migrations through 0018_public_booking_slug_lookup_fix.sql.

begin;

-- Public booking data is exposed only while the business trial/subscription is valid.
-- Keep the payload aligned with the public booking page (sector, logo_url, weekly_busy).
create or replace function public.get_public_booking_data(p_slug text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_business public.businesses%rowtype;
  v_result jsonb;
begin
  select b.*
    into v_business
    from public.businesses b
   where b.slug = p_slug
   limit 1;

  if not found then
    return null;
  end if;

  if not coalesce(
    (v_business.subscription_status = 'trial' and v_business.trial_ends_at > now())
    or
    (v_business.subscription_status = 'active' and v_business.subscription_period_end > now()),
    false
  ) then
    return null;
  end if;

  select jsonb_build_object(
    'business', jsonb_build_object(
      'name', v_business.name,
      'phone', v_business.phone,
      'slug', v_business.slug,
      'timezone', v_business.timezone,
      'sector', v_business.sector,
      'logo_url', v_business.logo_url
    ),
    'services', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', s.id,
          'name', s.name,
          'duration', s.duration_minutes,
          'price', s.price_clp
        ) order by s.name
      )
      from public.services s
      where s.business_id = v_business.id
        and s.active = true
    ), '[]'::jsonb),
    'hours', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'weekday', h.weekday,
          'enabled', h.enabled,
          'opens_at', h.opens_at,
          'closes_at', h.closes_at
        ) order by h.weekday
      )
      from public.working_hours h
      where h.business_id = v_business.id
    ), '[]'::jsonb),
    'busy', coalesce((
      select jsonb_agg(jsonb_build_object(
        'starts_at', x.starts_at,
        'ends_at', x.ends_at
      ))
      from (
        select a.starts_at, a.ends_at
          from public.appointments a
         where a.business_id = v_business.id
           and a.status <> 'cancelled'
           and a.ends_at > now()
        union all
        select bt.starts_at, bt.ends_at
          from public.blocked_times bt
         where bt.business_id = v_business.id
           and bt.ends_at > now()
      ) x
    ), '[]'::jsonb),
    'weekly_busy', coalesce((
      select jsonb_agg(jsonb_build_object(
        'weekdays', w.weekdays,
        'starts_at', w.starts_at,
        'ends_at', w.ends_at,
        'reason', w.reason
      ))
      from public.weekly_blocked_times w
      where w.business_id = v_business.id
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.get_public_booking_data(text) from public;
grant execute on function public.get_public_booking_data(text) to anon, authenticated;

-- weekly_blocked_times was created after the original tenant-hardening migration.
-- Remove any older permissive policies so PostgreSQL cannot OR them with the new rule.
alter table public.weekly_blocked_times enable row level security;

do $$
declare
  p record;
begin
  for p in
    select policyname
      from pg_policies
     where schemaname = 'public'
       and tablename = 'weekly_blocked_times'
  loop
    execute format('drop policy if exists %I on public.weekly_blocked_times', p.policyname);
  end loop;
end;
$$;

revoke all on table public.weekly_blocked_times from anon, authenticated;
grant select, insert, update, delete on table public.weekly_blocked_times to authenticated;

create policy "af_weekly_blocked_tenant_access"
on public.weekly_blocked_times
for all
to authenticated
using (public.agendaflow_business_access(business_id))
with check (public.agendaflow_business_access(business_id));

-- Apply the same subscription gate used by the other operational tables.
drop trigger if exists agendaflow_gate_weekly_blocked_times on public.weekly_blocked_times;
create trigger agendaflow_gate_weekly_blocked_times
before insert or update or delete on public.weekly_blocked_times
for each row execute function public.agendaflow_require_active_business();

-- Validate new/changed recurring blocks against existing active appointments at DB level.
create or replace function public.agendaflow_validate_weekly_blocked_time()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_timezone text;
begin
  if new.ends_at <= new.starts_at then
    raise exception 'El bloqueo semanal debe terminar después de comenzar';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(new.business_id::text, 0));

  select b.timezone
    into v_timezone
    from public.businesses b
   where b.id = new.business_id;

  if not found then
    raise exception 'Negocio no encontrado';
  end if;

  if exists (
    select 1
      from public.appointments a
     where a.business_id = new.business_id
       and a.status <> 'cancelled'
       and extract(dow from a.starts_at at time zone v_timezone)::smallint = any(new.weekdays)
       and (a.starts_at at time zone v_timezone)::time < new.ends_at
       and (a.ends_at at time zone v_timezone)::time > new.starts_at
  ) then
    raise exception 'El bloqueo semanal coincide con una reserva existente';
  end if;

  return new;
end;
$$;

revoke all on function public.agendaflow_validate_weekly_blocked_time()
from public, anon, authenticated;

drop trigger if exists agendaflow_validate_weekly_blocked_time on public.weekly_blocked_times;
create trigger agendaflow_validate_weekly_blocked_time
before insert or update of business_id, weekdays, starts_at, ends_at
on public.weekly_blocked_times
for each row execute function public.agendaflow_validate_weekly_blocked_time();

notify pgrst, 'reload schema';
commit;
