-- FM Digital Growth 0032: Free/Premium entitlements and independent professional calendars.
-- Every account starts on Free. Premium is granted only by a confirmed paid subscription.
-- Legacy trial rows become Free. Explicit platform-admin "expired" accounts remain blocked.

begin;

-- Keep the status constraint and database default aligned with the Free-first model.
alter table public.businesses
  drop constraint if exists businesses_subscription_status_check;

alter table public.businesses
  add constraint businesses_subscription_status_check
  check (subscription_status in ('free', 'trial', 'active', 'past_due', 'cancelled', 'expired', 'internal'));

alter table public.businesses
  alter column subscription_status set default 'free';

-- Existing 15-day trial accounts transition to Free without deleting business data
-- or the legacy timestamp columns. Those columns are no longer entitlement inputs.
update public.businesses
set subscription_status = 'free'
where subscription_status = 'trial';

-- Keep the Auth trigger on the same Free-first contract for existing installations.
create or replace function public.handle_new_agendaflow_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_name text;
  v_sector text;
  v_slug text;
begin
  v_name := coalesce(nullif(pg_catalog.btrim(new.raw_user_meta_data->>'business_name'), ''), 'Mi negocio');
  v_sector := coalesce(nullif(pg_catalog.btrim(new.raw_user_meta_data->>'sector'), ''), 'other');
  v_slug := coalesce(
    nullif(pg_catalog.regexp_replace(
      pg_catalog.regexp_replace(pg_catalog.lower(v_name), '[^a-z0-9]+', '-', 'g'),
      '(^-+|-+$)', '', 'g'
    ), ''),
    'negocio'
  ) || '-' || pg_catalog.substr(pg_catalog.replace(new.id::text, '-', ''), 1, 6);

  insert into public.businesses (
    owner_id, name, slug, sector, subscription_status, trial_started_at, trial_ends_at
  )
  values (
    new.id, v_name, v_slug, v_sector, 'free', null, null
  )
  on conflict (owner_id) do nothing;

  return new;
end;
$function$;

revoke all on function public.handle_new_agendaflow_user()
  from public, anon, authenticated;

drop policy if exists "owner creates business" on public.businesses;
create policy "owner creates business" on public.businesses
  for insert to authenticated with check (
    owner_id = (select auth.uid())
    and subscription_status = 'free'
    and subscription_period_end is null
    and mp_preapproval_id is null
  );

-- ---------------------------------------------------------------------------
-- Plan resolution. Legacy trial states are treated as Free; only paid active periods
-- grant Premium. Account access remains available unless explicitly suspended.
-- ---------------------------------------------------------------------------
create or replace function public.agendaflow_business_plan(p_business_id uuid)
returns text
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select case
    when b.subscription_status = 'expired' then 'blocked'
    when b.subscription_status = 'internal' then 'premium'
    when b.subscription_status in ('active', 'cancelled')
      and b.subscription_period_end > pg_catalog.now() then 'premium'
    else 'free'
  end
  from public.businesses b
  where b.id = p_business_id;
$function$;

revoke all on function public.agendaflow_business_plan(uuid) from public, anon;
grant execute on function public.agendaflow_business_plan(uuid) to authenticated;

create or replace function public.agendaflow_business_access(p_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select exists (
    select 1
    from public.businesses b
    where b.id = p_business_id
      and b.owner_id = (select auth.uid())
      and b.subscription_status <> 'expired'
  );
$function$;

revoke all on function public.agendaflow_business_access(uuid) from public, anon;
grant execute on function public.agendaflow_business_access(uuid) to authenticated;

create or replace function public.agendaflow_require_active_business()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_business_id uuid;
begin
  if coalesce(auth.role(), '') = 'service_role' then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;

  if tg_op = 'DELETE' then
    v_business_id := old.business_id;
  else
    v_business_id := new.business_id;
  end if;
  if not exists (
    select 1 from public.businesses b
    where b.id = v_business_id
      and b.subscription_status <> 'expired'
  ) then
    raise exception 'El acceso de esta cuenta está suspendido. Contacta a soporte.'
      using errcode = '42501';
  end if;

  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$function$;

revoke all on function public.agendaflow_require_active_business() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Professionals and individual calendars. Existing business data is assigned
-- to a primary professional so current reservations and schedules are retained.
-- ---------------------------------------------------------------------------
create table if not exists public.professionals (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null check (length(btrim(name)) between 2 and 80),
  active boolean not null default true,
  is_default boolean not null default false,
  created_at timestamptz not null default pg_catalog.now()
);

create unique index if not exists professionals_one_default_per_business
  on public.professionals(business_id) where is_default = true;
create index if not exists professionals_business_active_idx
  on public.professionals(business_id, active, created_at);

insert into public.professionals (business_id, name, active, is_default)
select b.id, 'Agenda principal', true, true
from public.businesses b
where not exists (
  select 1 from public.professionals p
  where p.business_id = b.id and p.is_default = true
);

alter table public.working_hours
  add column if not exists professional_id uuid references public.professionals(id) on delete cascade;
alter table public.blocked_times
  add column if not exists professional_id uuid references public.professionals(id) on delete cascade;
alter table public.weekly_blocked_times
  add column if not exists professional_id uuid references public.professionals(id) on delete cascade;
alter table public.appointments
  add column if not exists professional_id uuid references public.professionals(id) on delete no action;

-- Professionals are soft-deactivated in the application, never hard-deleted.
-- NO ACTION prevents deleting a professional with appointments, while allowing
-- a business/account deletion to cascade to both appointments and professionals
-- in the same database statement.
alter table public.appointments
  drop constraint if exists appointments_professional_id_fkey;
alter table public.appointments
  add constraint appointments_professional_id_fkey
  foreign key (professional_id) references public.professionals(id) on delete no action;

update public.working_hours h
set professional_id = p.id
from public.professionals p
where h.business_id = p.business_id and p.is_default = true
  and h.professional_id is null;

update public.blocked_times bt
set professional_id = p.id
from public.professionals p
where bt.business_id = p.business_id and p.is_default = true
  and bt.professional_id is null;

update public.weekly_blocked_times w
set professional_id = p.id
from public.professionals p
where w.business_id = p.business_id and p.is_default = true
  and w.professional_id is null;

update public.appointments a
set professional_id = p.id
from public.professionals p
where a.business_id = p.business_id and p.is_default = true
  and a.professional_id is null;

alter table public.working_hours alter column professional_id set not null;
alter table public.blocked_times alter column professional_id set not null;
alter table public.weekly_blocked_times alter column professional_id set not null;
alter table public.appointments alter column professional_id set not null;

alter table public.working_hours
  drop constraint if exists working_hours_business_id_weekday_key;
create unique index if not exists working_hours_professional_weekday_key
  on public.working_hours(business_id, professional_id, weekday);

alter table public.professionals enable row level security;
revoke all on table public.professionals from public, anon;
grant select, insert, update, delete on table public.professionals to authenticated;
drop policy if exists af_professionals_tenant_access on public.professionals;
create policy af_professionals_tenant_access
on public.professionals for all to authenticated
using (public.agendaflow_business_access(business_id))
with check (public.agendaflow_business_access(business_id));

drop trigger if exists agendaflow_gate_professionals on public.professionals;
create trigger agendaflow_gate_professionals
before insert or update or delete on public.professionals
for each row execute function public.agendaflow_require_active_business();

-- Weekly blocks are operational business data just like one-off blocks.
-- The earlier migration only checked ownership; enforce plan/account access too.
drop policy if exists "owner manages weekly blocked times" on public.weekly_blocked_times;
drop policy if exists af_weekly_blocked_tenant_access on public.weekly_blocked_times;
create policy af_weekly_blocked_tenant_access
on public.weekly_blocked_times for all to authenticated
using (public.agendaflow_business_access(business_id))
with check (public.agendaflow_business_access(business_id));

drop trigger if exists agendaflow_gate_weekly_blocked_times on public.weekly_blocked_times;
create trigger agendaflow_gate_weekly_blocked_times
before insert or update or delete on public.weekly_blocked_times
for each row execute function public.agendaflow_require_active_business();

-- New businesses receive a primary professional immediately.
create or replace function public.agendaflow_create_default_professional()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
begin
  insert into public.professionals (business_id, name, active, is_default)
  values (new.id, 'Agenda principal', true, true)
  on conflict do nothing;
  return new;
end;
$function$;

revoke all on function public.agendaflow_create_default_professional() from public, anon, authenticated;
drop trigger if exists agendaflow_create_default_professional on public.businesses;
create trigger agendaflow_create_default_professional
after insert on public.businesses
for each row execute function public.agendaflow_create_default_professional();

-- Backwards compatibility: older clients that omit professional_id continue to
-- use the primary calendar. New clients pass an explicit professional_id.
create or replace function public.agendaflow_assign_default_professional()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
begin
  if new.professional_id is null then
    select p.id into new.professional_id
    from public.professionals p
    where p.business_id = new.business_id and p.is_default = true
    limit 1;
  end if;
  if new.professional_id is null or not exists (
    select 1 from public.professionals p
    where p.id = new.professional_id and p.business_id = new.business_id
  ) then
    raise exception 'Selecciona un profesional válido para esta agenda';
  end if;
  return new;
end;
$function$;

revoke all on function public.agendaflow_assign_default_professional() from public, anon, authenticated;

drop trigger if exists agendaflow_assign_professional_hours on public.working_hours;
create trigger agendaflow_assign_professional_hours
before insert or update of business_id, professional_id on public.working_hours
for each row execute function public.agendaflow_assign_default_professional();

drop trigger if exists agendaflow_assign_professional_blocked on public.blocked_times;
create trigger agendaflow_assign_professional_blocked
before insert or update of business_id, professional_id on public.blocked_times
for each row execute function public.agendaflow_assign_default_professional();

drop trigger if exists agendaflow_assign_professional_weekly_blocked on public.weekly_blocked_times;
create trigger agendaflow_assign_professional_weekly_blocked
before insert or update of business_id, professional_id on public.weekly_blocked_times
for each row execute function public.agendaflow_assign_default_professional();

drop trigger if exists agendaflow_assign_professional_appointment on public.appointments;
create trigger agendaflow_assign_professional_appointment
before insert or update of business_id, professional_id on public.appointments
for each row execute function public.agendaflow_assign_default_professional();

-- ---------------------------------------------------------------------------
-- Server-side entitlements. Free: 50 bookings created per calendar month,
-- 3 active services, 1 active professional. Premium removes these limits.
-- ---------------------------------------------------------------------------
create or replace function public.agendaflow_professional_allowed(
  p_business_id uuid, p_professional_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select exists (
    select 1
    from public.professionals p
    where p.id = p_professional_id
      and p.business_id = p_business_id
      and p.active = true
      and (
        public.agendaflow_business_plan(p_business_id) = 'premium'
        or p.id = (
          select p0.id from public.professionals p0
          where p0.business_id = p_business_id and p0.active = true
          order by p0.is_default desc, p0.created_at, p0.id
          limit 1
        )
      )
  );
$function$;

create or replace function public.agendaflow_service_allowed(
  p_business_id uuid, p_service_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select exists (
    select 1
    from (
      select s.id, pg_catalog.row_number() over (order by s.created_at, s.id) as position
      from public.services s
      where s.business_id = p_business_id and s.active = true
    ) ranked
    where ranked.id = p_service_id
      and (
        public.agendaflow_business_plan(p_business_id) = 'premium'
        or ranked.position <= 3
      )
  );
$function$;

revoke all on function public.agendaflow_professional_allowed(uuid, uuid) from public, anon;
grant execute on function public.agendaflow_professional_allowed(uuid, uuid) to authenticated;
revoke all on function public.agendaflow_service_allowed(uuid, uuid) from public, anon;
grant execute on function public.agendaflow_service_allowed(uuid, uuid) to authenticated;

create or replace function public.agendaflow_enforce_service_limit()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_count integer;
begin
  if new.active and public.agendaflow_business_plan(new.business_id) = 'free'
     and (tg_op = 'INSERT' or old.active is distinct from new.active or old.business_id is distinct from new.business_id) then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.business_id::text || ':free-service-limit', 0));
    select count(*) into v_count
    from public.services s
    where s.business_id = new.business_id
      and s.active = true
      and s.id is distinct from new.id;
    if v_count >= 3 then
      raise exception 'El plan Free permite hasta 3 servicios activos. Pásate a Premium para agregar más.'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$function$;

revoke all on function public.agendaflow_enforce_service_limit() from public, anon, authenticated;
drop trigger if exists agendaflow_enforce_service_limit on public.services;
create trigger agendaflow_enforce_service_limit
before insert or update of active, business_id on public.services
for each row execute function public.agendaflow_enforce_service_limit();

create or replace function public.agendaflow_enforce_professional_limit()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_count integer;
begin
  if new.active and public.agendaflow_business_plan(new.business_id) = 'free'
     and (tg_op = 'INSERT' or old.active is distinct from new.active or old.business_id is distinct from new.business_id or old.is_default is distinct from new.is_default) then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.business_id::text || ':free-professional-limit', 0));
    if new.is_default is not true then
      raise exception 'El plan Free incluye 1 profesional. Activa Premium para crear agendas adicionales.'
        using errcode = '42501';
    end if;
    select count(*) into v_count
    from public.professionals p
    where p.business_id = new.business_id
      and p.active = true
      and p.id is distinct from new.id;
    if v_count >= 1 then
      raise exception 'El plan Free incluye 1 profesional. Activa Premium para crear agendas adicionales.'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$function$;

revoke all on function public.agendaflow_enforce_professional_limit() from public, anon, authenticated;
drop trigger if exists agendaflow_enforce_professional_limit on public.professionals;
create trigger agendaflow_enforce_professional_limit
before insert or update of active, business_id, is_default on public.professionals
for each row execute function public.agendaflow_enforce_professional_limit();

-- ---------------------------------------------------------------------------
-- Per-professional availability and collision rules for manual and public bookings.
-- ---------------------------------------------------------------------------
create or replace function public.agendaflow_validate_appointment()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_timezone text;
  v_weekday smallint;
  v_open time;
  v_close time;
  v_duration integer;
  v_plan text;
  v_count integer;
begin
  if tg_op = 'UPDATE' and new.status = 'cancelled' then return new; end if;
  if new.ends_at <= new.starts_at then
    raise exception 'La hora de término debe ser posterior al inicio';
  end if;

  if not public.agendaflow_professional_allowed(new.business_id, new.professional_id) then
    raise exception 'Este profesional requiere el plan Premium o está desactivado.'
      using errcode = '42501';
  end if;

  v_plan := public.agendaflow_business_plan(new.business_id);
  if new.service_id is not null and not public.agendaflow_service_allowed(new.business_id, new.service_id) then
    raise exception 'Este servicio supera el límite del plan Free. Desactiva servicios adicionales o activa Premium.'
      using errcode = '42501';
  end if;

  if tg_op = 'INSERT' and v_plan = 'free' then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.business_id::text || ':free-monthly-bookings:' || pg_catalog.to_char(pg_catalog.now(), 'YYYY-MM'), 0));
    select count(*) into v_count
    from public.appointments a
    where a.business_id = new.business_id
      and a.created_at >= date_trunc('month', pg_catalog.now())
      and a.created_at < date_trunc('month', pg_catalog.now()) + interval '1 month';
    if v_count >= 50 then
      raise exception 'Alcanzaste las 50 reservas del mes del plan Free. Activa Premium para seguir recibiendo reservas.'
        using errcode = '42501';
    end if;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(new.business_id::text || ':' || new.professional_id::text, 0)
  );

  select b.timezone into v_timezone
  from public.businesses b where b.id = new.business_id;
  if not found then raise exception 'Negocio no encontrado'; end if;

  if new.service_id is not null then
    select s.duration_minutes into v_duration
    from public.services s
    where s.id = new.service_id
      and s.business_id = new.business_id
      and s.active = true;
    if not found then raise exception 'Servicio no disponible'; end if;
    if new.ends_at <> new.starts_at + pg_catalog.make_interval(mins => v_duration) then
      raise exception 'La duración de la reserva no coincide con el servicio';
    end if;
  end if;

  v_weekday := extract(dow from new.starts_at at time zone v_timezone)::smallint;
  select h.opens_at, h.closes_at into v_open, v_close
  from public.working_hours h
  where h.business_id = new.business_id
    and h.professional_id = new.professional_id
    and h.weekday = v_weekday
    and h.enabled = true;

  if not found
     or (new.starts_at at time zone v_timezone)::time < v_open
     or (new.ends_at at time zone v_timezone)::time > v_close then
    raise exception 'Fuera del horario de atención del profesional';
  end if;

  if exists (
    select 1 from public.blocked_times b
    where b.business_id = new.business_id
      and b.professional_id = new.professional_id
      and pg_catalog.tstzrange(b.starts_at, b.ends_at, '[)') &&
          pg_catalog.tstzrange(new.starts_at, new.ends_at, '[)')
  ) then raise exception 'Horario bloqueado'; end if;

  if exists (
    select 1 from public.weekly_blocked_times w
    where w.business_id = new.business_id
      and w.professional_id = new.professional_id
      and v_weekday = any(w.weekdays)
      and (new.starts_at at time zone v_timezone)::time < w.ends_at
      and (new.ends_at at time zone v_timezone)::time > w.starts_at
  ) then raise exception 'Horario bloqueado semanalmente'; end if;

  if exists (
    select 1 from public.appointments a
    where a.business_id = new.business_id
      and a.professional_id = new.professional_id
      and a.id is distinct from new.id
      and a.status <> 'cancelled'
      and pg_catalog.tstzrange(a.starts_at, a.ends_at, '[)') &&
          pg_catalog.tstzrange(new.starts_at, new.ends_at, '[)')
  ) then raise exception 'Horario ocupado'; end if;

  return new;
end;
$function$;

revoke all on function public.agendaflow_validate_appointment() from public, anon, authenticated;
drop trigger if exists agendaflow_validate_appointment on public.appointments;
create trigger agendaflow_validate_appointment
before insert or update of business_id, professional_id, starts_at, ends_at, status, service_id
on public.appointments
for each row execute function public.agendaflow_validate_appointment();

create or replace function public.agendaflow_validate_blocked_time()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_timezone text;
begin
  if new.ends_at <= new.starts_at then
    raise exception 'El bloqueo debe terminar después de comenzar';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(new.business_id::text || ':' || new.professional_id::text, 0)
  );
  select b.timezone into v_timezone
  from public.businesses b where b.id = new.business_id;
  if exists (
    select 1 from public.appointments a
    where a.business_id = new.business_id
      and a.professional_id = new.professional_id
      and a.status <> 'cancelled'
      and pg_catalog.tstzrange(a.starts_at, a.ends_at, '[)') &&
          pg_catalog.tstzrange(new.starts_at, new.ends_at, '[)')
  ) then raise exception 'El bloqueo coincide con una reserva existente'; end if;
  return new;
end;
$function$;

revoke all on function public.agendaflow_validate_blocked_time() from public, anon, authenticated;
drop trigger if exists agendaflow_validate_blocked_time on public.blocked_times;
create trigger agendaflow_validate_blocked_time
before insert or update of business_id, professional_id, starts_at, ends_at
on public.blocked_times
for each row execute function public.agendaflow_validate_blocked_time();

create or replace function public.agendaflow_validate_weekly_blocked_time()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_timezone text;
begin
  if new.ends_at <= new.starts_at then
    raise exception 'El bloqueo semanal debe terminar después de comenzar';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(new.business_id::text || ':' || new.professional_id::text, 0)
  );
  select b.timezone into v_timezone
  from public.businesses b where b.id = new.business_id;
  if exists (
    select 1 from public.appointments a
    where a.business_id = new.business_id
      and a.professional_id = new.professional_id
      and a.status <> 'cancelled'
      and extract(dow from a.starts_at at time zone v_timezone)::smallint = any(new.weekdays)
      and (a.starts_at at time zone v_timezone)::time < new.ends_at
      and (a.ends_at at time zone v_timezone)::time > new.starts_at
  ) then raise exception 'El bloqueo semanal coincide con una reserva existente'; end if;
  return new;
end;
$function$;

revoke all on function public.agendaflow_validate_weekly_blocked_time() from public, anon, authenticated;
drop trigger if exists agendaflow_validate_weekly_blocked_time on public.weekly_blocked_times;
create trigger agendaflow_validate_weekly_blocked_time
before insert or update of business_id, professional_id, weekdays, starts_at, ends_at
on public.weekly_blocked_times
for each row execute function public.agendaflow_validate_weekly_blocked_time();

-- Public availability detail for one professional, including that calendar's
-- appointments and one-off/weekly blocked time ranges.
create or replace function public.agendaflow_public_professional_availability(
  p_business_id uuid, p_professional_id uuid
)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select pg_catalog.jsonb_build_object(
    'hours', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'weekday', h.weekday, 'enabled', h.enabled,
        'opens_at', h.opens_at, 'closes_at', h.closes_at
      ) order by h.weekday)
      from public.working_hours h
      where h.business_id = p_business_id and h.professional_id = p_professional_id
    ), '[]'::jsonb),
    'busy', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'starts_at', x.starts_at, 'ends_at', x.ends_at
      ))
      from (
        select a.starts_at, a.ends_at
        from public.appointments a
        where a.business_id = p_business_id
          and a.professional_id = p_professional_id
          and a.status <> 'cancelled'
          and a.ends_at > pg_catalog.now()
        union all
        select b.starts_at, b.ends_at
        from public.blocked_times b
        where b.business_id = p_business_id
          and b.professional_id = p_professional_id
          and b.ends_at > pg_catalog.now()
      ) x
    ), '[]'::jsonb),
    'weekly_busy', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'weekdays', w.weekdays,
        'starts_at', w.starts_at,
        'ends_at', w.ends_at
      ))
      from public.weekly_blocked_times w
      where w.business_id = p_business_id and w.professional_id = p_professional_id
    ), '[]'::jsonb)
  );
$function$;

revoke all on function public.agendaflow_public_professional_availability(uuid, uuid) from public;
grant execute on function public.agendaflow_public_professional_availability(uuid, uuid) to anon, authenticated;

-- Keep legacy top-level schedule fields for older public-page versions.
create or replace function public.get_public_booking_data(p_slug text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_business public.businesses%rowtype;
  v_plan text;
  v_default_professional uuid;
  v_booking_count integer;
  v_result jsonb;
begin
  select b.* into v_business
  from public.businesses b
  where b.slug = p_slug
  limit 1;
  if not found then return null; end if;

  v_plan := public.agendaflow_business_plan(v_business.id);
  if v_plan = 'blocked' then return null; end if;

  select p.id into v_default_professional
  from public.professionals p
  where p.business_id = v_business.id and p.active = true
  order by p.is_default desc, p.created_at, p.id
  limit 1;

  select count(*) into v_booking_count
  from public.appointments a
  where a.business_id = v_business.id
    and a.created_at >= date_trunc('month', pg_catalog.now())
    and a.created_at < date_trunc('month', pg_catalog.now()) + interval '1 month';

  select pg_catalog.jsonb_build_object(
    'business', pg_catalog.jsonb_build_object(
      'name', v_business.name,
      'phone', v_business.phone,
      'slug', v_business.slug,
      'timezone', v_business.timezone,
      'sector', v_business.sector,
      'logo_url', v_business.logo_url,
      'show_branding', v_plan <> 'premium',
      'plan', v_plan
    ),
    'services', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'id', s.id, 'name', s.name,
        'duration', s.duration_minutes, 'price', s.price_clp
      ) order by s.name)
      from public.services s
      where s.business_id = v_business.id
        and s.active = true
        and public.agendaflow_service_allowed(v_business.id, s.id)
    ), '[]'::jsonb),
    'professionals', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'id', p.id, 'name', p.name,
        'hours', availability.data->'hours',
        'busy', availability.data->'busy',
        'weekly_busy', availability.data->'weekly_busy'
      ) order by p.is_default desc, p.created_at, p.id)
      from public.professionals p
      cross join lateral (
        select public.agendaflow_public_professional_availability(v_business.id, p.id) as data
      ) availability
      where p.business_id = v_business.id
        and p.active = true
        and public.agendaflow_professional_allowed(v_business.id, p.id)
    ), '[]'::jsonb),
    'hours', coalesce((select data->'hours'
      from (select public.agendaflow_public_professional_availability(v_business.id, v_default_professional) as data) q
    ), '[]'::jsonb),
    'busy', coalesce((select data->'busy'
      from (select public.agendaflow_public_professional_availability(v_business.id, v_default_professional) as data) q
    ), '[]'::jsonb),
    'weekly_busy', coalesce((select data->'weekly_busy'
      from (select public.agendaflow_public_professional_availability(v_business.id, v_default_professional) as data) q
    ), '[]'::jsonb),
    'booking_limit_reached', v_plan = 'free' and v_booking_count >= 50,
    'booking_count', v_booking_count,
    'booking_limit', case when v_plan = 'free' then 50 else null end
  ) into v_result;

  return v_result;
end;
$function$;

revoke all on function public.get_public_booking_data(text) from public;
grant execute on function public.get_public_booking_data(text) to anon, authenticated;

-- Explicit-professional public RPC. The previous seven-argument RPC remains
-- available for clients already open in browsers; it assigns the default pro.
create or replace function public.create_public_appointment(
  p_slug text,
  p_service_id uuid,
  p_professional_id uuid,
  p_starts_at timestamp with time zone,
  p_full_name text,
  p_phone text,
  p_rut text default null,
  p_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_business public.businesses%rowtype;
  v_service public.services%rowtype;
  v_customer_id uuid;
  v_appointment_id uuid;
  v_end timestamp with time zone;
  v_weekday smallint;
  v_hours public.working_hours%rowtype;
  v_rut text;
  v_phone text;
  v_full_name text;
  v_local_start time;
  v_local_end time;
begin
  select b.* into v_business
  from public.businesses b where b.slug = p_slug limit 1;
  if not found then raise exception 'Negocio no encontrado'; end if;
  if public.agendaflow_business_plan(v_business.id) = 'blocked' then
    raise exception 'El negocio no está disponible para reservas' using errcode = '42501';
  end if;

  v_full_name := pg_catalog.btrim(coalesce(p_full_name, ''));
  v_phone := pg_catalog.btrim(coalesce(p_phone, ''));
  v_rut := nullif(pg_catalog.btrim(coalesce(p_rut, '')), '');
  if v_full_name = '' or v_phone = '' then
    raise exception 'Nombre y teléfono son obligatorios';
  end if;
  if p_starts_at is null or p_starts_at <= pg_catalog.now() then
    raise exception 'La hora debe ser futura';
  end if;
  if v_business.sector = 'health' and v_rut is null then
    raise exception 'El RUT es obligatorio para reservar en salud o atención clínica';
  end if;

  if not public.agendaflow_professional_allowed(v_business.id, p_professional_id) then
    raise exception 'Selecciona un profesional disponible para este plan';
  end if;

  select s.* into v_service
  from public.services s
  where s.id = p_service_id and s.business_id = v_business.id and s.active = true;
  if not found or not public.agendaflow_service_allowed(v_business.id, p_service_id) then
    raise exception 'Servicio no disponible en tu plan';
  end if;

  v_end := p_starts_at + pg_catalog.make_interval(mins => v_service.duration_minutes);
  v_weekday := extract(dow from p_starts_at at time zone v_business.timezone)::smallint;
  v_local_start := (p_starts_at at time zone v_business.timezone)::time;
  v_local_end := (v_end at time zone v_business.timezone)::time;

  select h.* into v_hours
  from public.working_hours h
  where h.business_id = v_business.id
    and h.professional_id = p_professional_id
    and h.weekday = v_weekday
    and h.enabled = true;
  if not found
    or v_local_start < v_hours.opens_at
    or v_local_end > v_hours.closes_at then
    raise exception 'Fuera del horario de atención del profesional';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_business.id::text || ':' || p_professional_id::text, 0)
  );

  if public.agendaflow_business_plan(v_business.id) = 'free' then
    if (
      select count(*) from public.appointments a
      where a.business_id = v_business.id
        and a.created_at >= date_trunc('month', pg_catalog.now())
        and a.created_at < date_trunc('month', pg_catalog.now()) + interval '1 month'
    ) >= 50 then
      raise exception 'Alcanzaste las 50 reservas del mes del plan Free. Activa Premium para seguir recibiendo reservas.'
        using errcode = '42501';
    end if;
  end if;

  if exists (
    select 1 from public.blocked_times b
    where b.business_id = v_business.id
      and b.professional_id = p_professional_id
      and pg_catalog.tstzrange(b.starts_at, b.ends_at, '[)') &&
          pg_catalog.tstzrange(p_starts_at, v_end, '[)')
  ) then raise exception 'Horario bloqueado'; end if;

  if exists (
    select 1 from public.weekly_blocked_times w
    where w.business_id = v_business.id
      and w.professional_id = p_professional_id
      and v_weekday = any(w.weekdays)
      and v_local_start < w.ends_at
      and v_local_end > w.starts_at
  ) then raise exception 'Horario bloqueado semanalmente'; end if;

  if exists (
    select 1 from public.appointments a
    where a.business_id = v_business.id
      and a.professional_id = p_professional_id
      and a.status <> 'cancelled'
      and pg_catalog.tstzrange(a.starts_at, a.ends_at, '[)') &&
          pg_catalog.tstzrange(p_starts_at, v_end, '[)')
  ) then raise exception 'Horario ocupado'; end if;

  insert into public.customers (business_id, full_name, phone, rut)
  values (v_business.id, v_full_name, v_phone,
    case when v_business.sector = 'health' then v_rut else null end)
  on conflict (business_id, phone) do nothing
  returning id into v_customer_id;

  if v_customer_id is null then
    select c.id into v_customer_id
    from public.customers c
    where c.business_id = v_business.id and c.phone = v_phone
    limit 1;
  end if;
  if v_customer_id is null then raise exception 'No se pudo asociar el cliente a la reserva'; end if;

  insert into public.appointments (
    business_id, professional_id, customer_id, service_id,
    starts_at, ends_at, status, notes
  )
  values (
    v_business.id, p_professional_id, v_customer_id, v_service.id,
    p_starts_at, v_end, 'pending',
    nullif(pg_catalog.btrim(coalesce(p_notes, '')), '')
  )
  returning id into v_appointment_id;

  return v_appointment_id;
end;
$function$;

revoke all on function public.create_public_appointment(
  text, uuid, uuid, timestamp with time zone, text, text, text, text
) from public;
grant execute on function public.create_public_appointment(
  text, uuid, uuid, timestamp with time zone, text, text, text, text
) to anon, authenticated;

-- Backwards-compatible seven-argument RPC for browser sessions that have not
-- refreshed yet. It routes old requests through the new per-professional rules.
create or replace function public.create_public_appointment(
  p_slug text,
  p_service_id uuid,
  p_starts_at timestamp with time zone,
  p_full_name text,
  p_phone text,
  p_rut text default null,
  p_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_business_id uuid;
  v_professional_id uuid;
begin
  select b.id
    into v_business_id
    from public.businesses b
   where b.slug = p_slug
   limit 1;

  if not found then
    raise exception 'Negocio no encontrado';
  end if;

  select p.id
    into v_professional_id
    from public.professionals p
   where p.business_id = v_business_id
     and p.active = true
   order by p.is_default desc, p.created_at, p.id
   limit 1;

  if not found then
    raise exception 'El negocio no tiene una agenda disponible';
  end if;

  return public.create_public_appointment(
    p_slug, p_service_id, v_professional_id, p_starts_at,
    p_full_name, p_phone, p_rut, p_notes
  );
end;
$function$;

revoke all on function public.create_public_appointment(
  text, uuid, timestamp with time zone, text, text, text, text
) from public;
grant execute on function public.create_public_appointment(
  text, uuid, timestamp with time zone, text, text, text, text
) to anon, authenticated;

-- The public booking client uses this wrapper to get a single-use notification
-- token. Existing seven-argument wrapper is retained for old browser sessions.
create or replace function public.create_public_appointment_with_notification_token(
  p_slug text,
  p_service_id uuid,
  p_professional_id uuid,
  p_starts_at timestamp with time zone,
  p_full_name text,
  p_phone text,
  p_rut text default null,
  p_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, extensions, public, pg_temp
as $function$
declare
  v_appointment_id uuid;
  v_notification_token text;
  v_token_hash text;
begin
  v_appointment_id := public.create_public_appointment(
    p_slug, p_service_id, p_professional_id, p_starts_at,
    p_full_name, p_phone, p_rut, p_notes
  );
  v_notification_token := encode(extensions.gen_random_bytes(32), 'hex');
  v_token_hash := encode(
    extensions.digest(convert_to(v_notification_token, 'UTF8'), 'sha256'),
    'hex'
  );

  update public.appointment_notifications
  set whatsapp_notification_token_hash = v_token_hash,
      whatsapp_notification_token_expires_at = pg_catalog.now() + interval '24 hours'
  where appointment_id = v_appointment_id and whatsapp_status = 'pending';
  if not found then raise exception 'No se pudo preparar el aviso seguro de la reserva'; end if;

  return pg_catalog.jsonb_build_object(
    'appointment_id', v_appointment_id,
    'notification_token', v_notification_token
  );
end;
$function$;

revoke all on function public.create_public_appointment_with_notification_token(
  text, uuid, uuid, timestamp with time zone, text, text, text, text
) from public, anon, authenticated;
grant execute on function public.create_public_appointment_with_notification_token(
  text, uuid, uuid, timestamp with time zone, text, text, text, text
) to anon, authenticated;

-- Remove legacy trial-reset and manual paid-plan grants. Verified billing is the
-- only customer Premium activation path; historical audit labels remain readable.
create or replace function public.platform_admin_update_business_access(
  p_actor_id uuid,
  p_business_id uuid,
  p_action text
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_previous_status text;
  v_new_status text;
begin
  if p_actor_id is null or not exists (
    select 1 from public.platform_admins pa where pa.user_id = p_actor_id
  ) then
    raise exception 'Administrador de plataforma no autorizado'
      using errcode = '42501';
  end if;

  -- Premium must be activated by the verified billing flow. The only
  -- administrative exceptions are permanent internal access and suspension.
  if p_action is null or p_action not in ('make_internal', 'pause') then
    raise exception 'Acción administrativa no válida';
  end if;

  select b.subscription_status
    into v_previous_status
    from public.businesses b
   where b.id = p_business_id
   for update;

  if not found then
    raise exception 'Negocio no encontrado';
  end if;

  if p_action = 'make_internal' then
    update public.businesses
       set subscription_status = 'internal',
           subscription_period_end = null
     where id = p_business_id;
    v_new_status := 'internal';
  else
    update public.businesses
       set subscription_status = 'expired',
           subscription_period_end = null
     where id = p_business_id;
    v_new_status := 'expired';
  end if;

  insert into public.platform_admin_audit_log (
    actor_user_id, business_id, action, previous_status, new_status
  )
  values (
    p_actor_id, p_business_id, p_action, v_previous_status, v_new_status
  );

  return pg_catalog.jsonb_build_object(
    'business_id', p_business_id,
    'action', p_action,
    'previous_status', v_previous_status,
    'new_status', v_new_status
  );
end;
$function$;

revoke all on function public.platform_admin_update_business_access(uuid, uuid, text)
  from public, anon, authenticated;
grant execute on function public.platform_admin_update_business_access(uuid, uuid, text)
  to service_role;

notify pgrst, 'reload schema';
commit;
