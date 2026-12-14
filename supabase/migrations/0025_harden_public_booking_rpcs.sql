-- FM Digital Growth 0025: harden public RPCs and preserve customer identity.
--
-- Findings from the Supabase privilege audit:
-- 1. SECURITY DEFINER routines use a fixed but insufficiently hardened
--    search_path (public only).
-- 2. Public booking upsert overwrote an existing customer's name and RUT
--    whenever another unauthenticated visitor reused the same phone number.
-- 3. The public availability payload included the internal weekly-block reason.
-- 4. The auth.users trigger function retained the default PUBLIC EXECUTE ACL.
--
-- This migration does not change RLS policies or grant table access.

begin;

-- Put trusted built-ins first and the temporary schema last. Table references
-- in the public booking RPC are schema-qualified as an additional safeguard.
alter function public.af_create_appointment_notification()
  set search_path = pg_catalog, public, pg_temp;
alter function public.agendaflow_business_access(uuid)
  set search_path = pg_catalog, public, pg_temp;
alter function public.agendaflow_require_active_business()
  set search_path = pg_catalog, public, pg_temp;
alter function public.agendaflow_validate_appointment()
  set search_path = pg_catalog, public, pg_temp;
alter function public.agendaflow_validate_appointment_customer()
  set search_path = pg_catalog, public, pg_temp;
alter function public.agendaflow_validate_blocked_time()
  set search_path = pg_catalog, public, pg_temp;
alter function public.agendaflow_validate_weekly_blocked_time()
  set search_path = pg_catalog, public, pg_temp;
alter function public.get_public_booking_data(text)
  set search_path = pg_catalog, public, pg_temp;
alter function public.create_public_appointment(
  text, uuid, timestamp with time zone, text, text, text, text
) set search_path = pg_catalog, public, pg_temp;
alter function public.handle_new_agendaflow_user()
  set search_path = pg_catalog, public, pg_temp;

-- This is an auth.users trigger function, not a client-facing RPC.
-- Existing trigger execution does not require granting EXECUTE to API roles.
revoke all on function public.handle_new_agendaflow_user()
  from public, anon, authenticated;

-- Rebuild the public availability payload without exposing internal block reasons.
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
    (v_business.subscription_status = 'trial' and v_business.trial_ends_at > pg_catalog.now())
    or
    (v_business.subscription_status = 'active' and v_business.subscription_period_end > pg_catalog.now()),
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

-- A public booking may create a customer, but it must not overwrite the
-- existing customer's profile data merely because the phone number matches.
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
    (v_business.subscription_status = 'trial' and v_business.trial_ends_at > pg_catalog.now())
    or
    (v_business.subscription_status = 'active' and v_business.subscription_period_end > pg_catalog.now()),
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
  v_weekday := pg_catalog.extract(dow from p_starts_at at time zone v_business.timezone)::smallint;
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
    business_id,
    customer_id,
    service_id,
    starts_at,
    ends_at,
    status,
    notes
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

notify pgrst, 'reload schema';
commit;
