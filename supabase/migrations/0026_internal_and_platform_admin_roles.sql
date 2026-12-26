-- FM Digital Growth 0026: permanent internal accounts + protected platform admins.
-- Internal businesses retain tenant isolation. Platform admin access is server-only.

begin;

-- Add the internal, non-expiring business status while retaining the existing
-- subscription states. The original 0008 migration generated this constraint name.
alter table public.businesses
  drop constraint if exists businesses_subscription_status_check;

alter table public.businesses
  add constraint businesses_subscription_status_check
  check (subscription_status in ('trial', 'active', 'past_due', 'cancelled', 'expired', 'internal'));

-- A permanent internal plan bypasses only the expiry test for its own business.
-- Ownership is still mandatory, so this does not grant cross-tenant access.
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
       and (
         b.subscription_status = 'internal'
         or (b.subscription_status = 'trial' and b.trial_ends_at > pg_catalog.now())
         or (b.subscription_status = 'active' and b.subscription_period_end > pg_catalog.now())
       )
  );
$function$;

revoke all on function public.agendaflow_business_access(uuid) from public, anon;
grant execute on function public.agendaflow_business_access(uuid) to authenticated;

-- Extend the existing write trigger gate. service_role remains reserved for
-- trusted backend operations; ordinary users still cannot change subscription fields.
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

  v_business_id := coalesce(new.business_id, old.business_id);

  if not exists (
    select 1
      from public.businesses b
     where b.id = v_business_id
       and (
         b.subscription_status = 'internal'
         or (b.subscription_status = 'trial' and b.trial_ends_at > pg_catalog.now())
         or (b.subscription_status = 'active' and b.subscription_period_end > pg_catalog.now())
       )
  ) then
    raise exception 'La prueba o suscripción de FM Digital Growth no está vigente.'
      using errcode = '42501';
  end if;

  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$function$;

revoke all on function public.agendaflow_require_active_business() from public, anon, authenticated;

-- Public booking access also remains available for a permanent internal business.
create or replace function public.get_public_booking_data(p_slug text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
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
    v_business.subscription_status = 'internal'
    or (v_business.subscription_status = 'trial' and v_business.trial_ends_at > pg_catalog.now())
    or (v_business.subscription_status = 'active' and v_business.subscription_period_end > pg_catalog.now()),
    false
  ) then
    return null;
  end if;

  select pg_catalog.jsonb_build_object(
    'business', pg_catalog.jsonb_build_object(
      'name', v_business.name,
      'phone', v_business.phone,
      'slug', v_business.slug,
      'timezone', v_business.timezone,
      'sector', v_business.sector,
      'logo_url', v_business.logo_url
    ),
    'services', coalesce((
      select pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object(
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
      select pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object(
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
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'starts_at', x.starts_at,
        'ends_at', x.ends_at
      ))
      from (
        select a.starts_at, a.ends_at
          from public.appointments a
         where a.business_id = v_business.id
           and a.status <> 'cancelled'
           and a.ends_at > pg_catalog.now()
        union all
        select bt.starts_at, bt.ends_at
          from public.blocked_times bt
         where bt.business_id = v_business.id
           and bt.ends_at > pg_catalog.now()
      ) x
    ), '[]'::jsonb),
    'weekly_busy', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'weekdays', w.weekdays,
        'starts_at', w.starts_at,
        'ends_at', w.ends_at
      ))
      from public.weekly_blocked_times w
      where w.business_id = v_business.id
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$function$;

revoke all on function public.get_public_booking_data(text) from public;
grant execute on function public.get_public_booking_data(text) to anon, authenticated;

-- Keep the existing transaction, validation and customer-protection behaviour
-- from migration 0025, with only the internal-status entitlement added.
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
  select b.*
    into v_business
    from public.businesses b
   where b.slug = p_slug
   limit 1;

  if not found then
    raise exception 'Negocio no encontrado';
  end if;

  if not coalesce(
    v_business.subscription_status = 'internal'
    or (v_business.subscription_status = 'trial' and v_business.trial_ends_at > pg_catalog.now())
    or (v_business.subscription_status = 'active' and v_business.subscription_period_end > pg_catalog.now()),
    false
  ) then
    raise exception 'El negocio no está disponible para reservas'
      using errcode = '42501';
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

  select s.*
    into v_service
    from public.services s
   where s.id = p_service_id
     and s.business_id = v_business.id
     and s.active = true;

  if not found then
    raise exception 'Servicio no disponible';
  end if;

  v_end := p_starts_at + pg_catalog.make_interval(mins => v_service.duration_minutes);
  v_weekday := extract(dow from p_starts_at at time zone v_business.timezone)::smallint;
  v_local_start := (p_starts_at at time zone v_business.timezone)::time;
  v_local_end := (v_end at time zone v_business.timezone)::time;

  select h.*
    into v_hours
    from public.working_hours h
   where h.business_id = v_business.id
     and h.weekday = v_weekday
     and h.enabled = true;

  if not found
     or v_local_start < v_hours.opens_at
     or v_local_end > v_hours.closes_at then
    raise exception 'Fuera del horario de atención';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_business.id::text, 0)
  );

  if exists (
    select 1
      from public.blocked_times b
     where b.business_id = v_business.id
       and pg_catalog.tstzrange(b.starts_at, b.ends_at, '[)') &&
           pg_catalog.tstzrange(p_starts_at, v_end, '[)')
  ) then
    raise exception 'Horario bloqueado';
  end if;

  if exists (
    select 1
      from public.weekly_blocked_times w
     where w.business_id = v_business.id
       and v_weekday = any(w.weekdays)
       and v_local_start < w.ends_at
       and v_local_end > w.starts_at
  ) then
    raise exception 'Horario bloqueado semanalmente';
  end if;

  if exists (
    select 1
      from public.appointments a
     where a.business_id = v_business.id
       and a.status <> 'cancelled'
       and pg_catalog.tstzrange(a.starts_at, a.ends_at, '[)') &&
           pg_catalog.tstzrange(p_starts_at, v_end, '[)')
  ) then
    raise exception 'Horario ocupado';
  end if;

  insert into public.customers (business_id, full_name, phone, rut)
  values (
    v_business.id,
    v_full_name,
    v_phone,
    case when v_business.sector = 'health' then v_rut else null end
  )
  on conflict (business_id, phone) do nothing
  returning id into v_customer_id;

  if v_customer_id is null then
    select c.id
      into v_customer_id
      from public.customers c
     where c.business_id = v_business.id
       and c.phone = v_phone
     limit 1;
  end if;

  if v_customer_id is null then
    raise exception 'No se pudo asociar el cliente a la reserva';
  end if;

  insert into public.appointments (
    business_id, customer_id, service_id, starts_at, ends_at, status, notes
  )
  values (
    v_business.id,
    v_customer_id,
    v_service.id,
    p_starts_at,
    v_end,
    'pending',
    nullif(pg_catalog.btrim(coalesce(p_notes, '')), '')
  )
  returning id into v_appointment_id;

  return v_appointment_id;
end;
$function$;

revoke all on function public.create_public_appointment(
  text, uuid, timestamp with time zone, text, text, text, text
) from public;
grant execute on function public.create_public_appointment(
  text, uuid, timestamp with time zone, text, text, text, text
) to anon, authenticated;

-- Platform administrators are explicitly allowlisted. No API-role policies
-- or grants are created: only trusted server code using service_role can read it.
create table if not exists public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default pg_catalog.now(),
  created_by uuid references auth.users(id) on delete set null
);

alter table public.platform_admins enable row level security;
revoke all on table public.platform_admins from public, anon, authenticated;
grant all on table public.platform_admins to service_role;

-- Record every privileged entitlement change, without copying customer PII.
create table if not exists public.platform_admin_audit_log (
  id bigint generated by default as identity primary key,
  actor_user_id uuid not null references auth.users(id) on delete restrict,
  business_id uuid not null references public.businesses(id) on delete cascade,
  action text not null check (action in ('make_internal', 'activate_30_days', 'reset_trial_15_days', 'pause')),
  previous_status text not null,
  new_status text not null,
  created_at timestamptz not null default pg_catalog.now()
);

alter table public.platform_admin_audit_log enable row level security;
revoke all on table public.platform_admin_audit_log from public, anon, authenticated;
grant all on table public.platform_admin_audit_log to service_role;

-- Atomic, audited control-plane operation. Only service_role may invoke this
-- RPC; the actor must independently exist in the platform_admins allowlist.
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

  if p_action not in ('make_internal', 'activate_30_days', 'reset_trial_15_days', 'pause') then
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
  elsif p_action = 'activate_30_days' then
    update public.businesses
       set subscription_status = 'active',
           subscription_period_end = pg_catalog.now() + interval '30 days'
     where id = p_business_id;
    v_new_status := 'active';
  elsif p_action = 'reset_trial_15_days' then
    update public.businesses
       set subscription_status = 'trial',
           trial_started_at = pg_catalog.now(),
           trial_ends_at = pg_catalog.now() + interval '15 days',
           subscription_period_end = null
     where id = p_business_id;
    v_new_status := 'trial';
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
