
-- Privacy and consent safeguards for AgendaFlow.
-- Existing customer identifiers and historical appointments are not deleted.

alter table public.businesses
  add column if not exists require_customer_rut boolean not null default false,
  add column if not exists privacy_policy_url text;

create table if not exists public.business_legal_acceptances (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  terms_version text not null,
  privacy_version text not null,
  dpa_version text not null,
  accepted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint business_legal_acceptances_versions_nonempty
    check (length(btrim(terms_version)) > 0 and length(btrim(privacy_version)) > 0 and length(btrim(dpa_version)) > 0),
  constraint business_legal_acceptances_version_unique
    unique (business_id, terms_version, privacy_version, dpa_version)
);

create index if not exists business_legal_acceptances_owner_idx
  on public.business_legal_acceptances(owner_id, accepted_at desc);
alter table public.business_legal_acceptances enable row level security;
revoke all on public.business_legal_acceptances from public, anon;
grant select on public.business_legal_acceptances to authenticated;
drop policy if exists business_legal_acceptances_owner_select on public.business_legal_acceptances;
create policy business_legal_acceptances_owner_select
  on public.business_legal_acceptances for select to authenticated
  using (exists (
    select 1 from public.businesses b
    where b.id = business_legal_acceptances.business_id
      and b.owner_id = (select auth.uid())
  ));

create table if not exists public.booking_consent_records (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  appointment_id uuid references public.appointments(id) on delete set null,
  privacy_notice_version text not null,
  privacy_consent boolean not null check (privacy_consent is true),
  sensitive_data_consent boolean not null default false,
  sensitive_data_notice_version text,
  accepted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint booking_consent_records_sensitive_version_check
    check (
      (sensitive_data_consent = true and sensitive_data_notice_version is not null)
      or (sensitive_data_consent = false and sensitive_data_notice_version is null)
    ),
  constraint booking_consent_records_appointment_unique unique (appointment_id)
);

create index if not exists booking_consent_records_business_idx
  on public.booking_consent_records(business_id, accepted_at desc);
alter table public.booking_consent_records enable row level security;
revoke all on public.booking_consent_records from public, anon;
grant select on public.booking_consent_records to authenticated;
drop policy if exists booking_consent_records_owner_select on public.booking_consent_records;
create policy booking_consent_records_owner_select
  on public.booking_consent_records for select to authenticated
  using (exists (
    select 1 from public.businesses b
    where b.id = booking_consent_records.business_id
      and b.owner_id = (select auth.uid())
  ));

create or replace function public.accept_business_legal_terms(
  p_terms_version text,
  p_privacy_version text,
  p_dpa_version text
)
returns boolean
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'pg_temp'
as $function$
declare
  v_business_id uuid;
  v_owner_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Debes iniciar sesión para aceptar las condiciones' using errcode = '42501';
  end if;
  if p_terms_version is distinct from 'v1.0-2027-01-01'
    or p_privacy_version is distinct from 'v1.0-2027-01-01'
    or p_dpa_version is distinct from 'v1.0-2027-01-01' then
    raise exception 'Las versiones legales enviadas no corresponden a las vigentes' using errcode = '22023';
  end if;

  select b.id, b.owner_id into v_business_id, v_owner_id
  from public.businesses b where b.owner_id = auth.uid() limit 1;
  if v_business_id is null then
    raise exception 'No encontramos un negocio asociado a tu cuenta' using errcode = 'P0002';
  end if;

  insert into public.business_legal_acceptances(
    business_id, owner_id, terms_version, privacy_version, dpa_version, accepted_at
  ) values (
    v_business_id, v_owner_id, p_terms_version, p_privacy_version, p_dpa_version, now()
  ) on conflict (business_id, terms_version, privacy_version, dpa_version) do nothing;
  return true;
end;
$function$;

revoke all on function public.accept_business_legal_terms(text,text,text) from public, anon;
grant execute on function public.accept_business_legal_terms(text,text,text) to authenticated;

-- Defence in depth: health sector appointments never persist free-text notes.
create or replace function public.agendaflow_strip_health_appointment_notes()
returns trigger language plpgsql
set search_path to 'pg_catalog', 'public'
as $function$
begin
  if exists (
    select 1 from public.businesses b
    where b.id = new.business_id and b.sector = 'health'
  ) then
    new.notes := null;
  end if;
  return new;
end;
$function$;

revoke all on function public.agendaflow_strip_health_appointment_notes() from public, anon, authenticated;
drop trigger if exists agendaflow_strip_health_appointment_notes on public.appointments;
create trigger agendaflow_strip_health_appointment_notes
  before insert or update of notes on public.appointments
  for each row execute function public.agendaflow_strip_health_appointment_notes();

-- Disable optional WhatsApp booking notifications for existing health tenants.
update public.businesses
set whatsapp_notifications_enabled = false
where sector = 'health' and whatsapp_notifications_enabled = true;

CREATE OR REPLACE FUNCTION public.create_public_appointment(p_slug text, p_service_id uuid, p_professional_id uuid, p_starts_at timestamp with time zone, p_full_name text, p_phone text, p_rut text DEFAULT NULL::text, p_notes text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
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
  if v_business.sector = 'health' and coalesce(v_business.require_customer_rut, false) and v_rut is null then
    raise exception 'El RUT es obligatorio para reservar en salud o atención clínica';
  end if;

  if v_business.sector <> 'health' or not coalesce(v_business.require_customer_rut, false) then
    v_rut := null;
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
$function$
;

CREATE OR REPLACE FUNCTION public.get_public_booking_data(p_slug text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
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
      'require_customer_rut', coalesce(v_business.require_customer_rut, false),
      'privacy_policy_url', v_business.privacy_policy_url,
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
$function$
;

-- Legacy client RPCs are revoked so public clients cannot skip consent.
do $revoke$
begin
  execute 'revoke all on function public.create_public_appointment(text,uuid,uuid,timestamptz,text,text,text,text) from public, anon, authenticated';
  execute 'revoke all on function public.create_public_appointment(text,uuid,timestamptz,text,text,text,text) from public, anon, authenticated';
  execute 'revoke all on function public.create_public_appointment_with_notification_token(text,uuid,uuid,timestamptz,text,text,text,text) from public, anon, authenticated';
  execute 'revoke all on function public.create_public_appointment_with_notification_token(text,uuid,timestamptz,text,text,text,text) from public, anon, authenticated';
end;
$revoke$;

create or replace function public.create_public_appointment_with_notification_token(
  p_slug text,
  p_service_id uuid,
  p_professional_id uuid,
  p_starts_at timestamptz,
  p_full_name text,
  p_phone text,
  p_rut text,
  p_notes text,
  p_privacy_consent boolean,
  p_sensitive_data_consent boolean
)
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'pg_temp'
as $function$
declare
  v_business public.businesses%rowtype;
  v_booking_result jsonb;
  v_appointment_id uuid;
  v_is_health boolean;
begin
  select b.* into v_business
  from public.businesses b
  where b.slug = p_slug
  limit 1;
  if not found then raise exception 'Negocio no encontrado'; end if;

  if p_privacy_consent is distinct from true then
    raise exception 'Debes aceptar el aviso de privacidad para enviar la reserva' using errcode = '42501';
  end if;

  v_is_health := v_business.sector = 'health';
  if v_is_health and p_sensitive_data_consent is distinct from true then
    raise exception 'Debes autorizar expresamente el tratamiento de los datos sensibles de la solicitud de salud' using errcode = '42501';
  end if;
  if not v_is_health and coalesce(p_sensitive_data_consent, false) then
    raise exception 'La autorización de datos sensibles no corresponde a esta reserva' using errcode = '22023';
  end if;

  v_booking_result := public.create_public_appointment_with_notification_token(
    p_slug, p_service_id, p_professional_id, p_starts_at,
    p_full_name, p_phone, p_rut, case when v_is_health then null else p_notes end
  );
  v_appointment_id := nullif(v_booking_result->>'appointment_id', '')::uuid;
  if v_appointment_id is null then raise exception 'No se pudo identificar la reserva creada'; end if;

  insert into public.booking_consent_records(
    business_id, appointment_id, privacy_notice_version, privacy_consent,
    sensitive_data_consent, sensitive_data_notice_version, accepted_at
  ) values (
    v_business.id, v_appointment_id, 'v1.0-2027-01-01', true,
    v_is_health,
    case when v_is_health then 'v1.0-2027-01-01' else null end,
    now()
  );
  return v_booking_result;
end;
$function$;

revoke all on function public.create_public_appointment_with_notification_token(text,uuid,uuid,timestamptz,text,text,text,text,boolean,boolean) from public;
grant execute on function public.create_public_appointment_with_notification_token(text,uuid,uuid,timestamptz,text,text,text,text,boolean,boolean) to anon, authenticated;

revoke all on function public.get_public_booking_data(text) from public;
grant execute on function public.get_public_booking_data(text) to anon, authenticated;
