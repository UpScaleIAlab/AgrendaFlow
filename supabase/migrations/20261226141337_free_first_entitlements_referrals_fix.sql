-- FM Digital Growth 0033: corrective Free-first entitlements and referral preservation.
-- Forward-only correction for the current 0032 implementation.
-- Does not delete businesses, services, customers, appointments, payment records,
-- referral records, trial-notification records, or account-deletion checkpoints.

begin;

-- Fail closed if this database has not received the structural part of 0032.
-- This protects against applying the correction on top of an incomplete schema.
do $preflight$
begin
  if to_regclass('public.businesses') is null
     or to_regclass('public.services') is null
     or to_regclass('public.professionals') is null
     or to_regclass('public.appointments') is null
     or to_regclass('public.working_hours') is null
     or to_regclass('public.blocked_times') is null
     or to_regclass('public.weekly_blocked_times') is null then
    raise exception 'FMDG 0033 abortada: faltan tablas base o de profesionales de 0032.';
  end if;

  if to_regclass('public.business_referrals') is null
     or to_regclass('public.business_referral_credits') is null then
    raise exception 'FMDG 0033 abortada: faltan las tablas del programa de referidos 0027.';
  end if;

  if to_regprocedure('public.agendaflow_business_plan(uuid)') is null
     or to_regprocedure('public.agendaflow_professional_allowed(uuid,uuid)') is null
     or to_regprocedure('public.agendaflow_public_professional_availability(uuid,uuid)') is null
     or to_regprocedure('public.create_public_appointment(text,uuid,uuid,timestamp with time zone,text,text,text,text)') is null then
    raise exception 'FMDG 0033 abortada: faltan funciones núcleo de 0032; no se aplicó ninguna corrección.';
  end if;

  if not exists (
    select 1 from information_schema.columns
     where table_schema = 'public' and table_name = 'businesses'
       and column_name = 'mp_preapproval_id'
  ) then
    raise exception 'FMDG 0033 abortada: falta businesses.mp_preapproval_id; revisar migración 0028.';
  end if;
end;
$preflight$;

-- ---------------------------------------------------------------------------
-- 1. Free is the default. Keep the legacy trial state accepted for compatibility,
--    but migrate existing trial accounts to Free without clearing their history.
-- ---------------------------------------------------------------------------
alter table public.businesses
  drop constraint if exists businesses_subscription_status_check;

alter table public.businesses
  add constraint businesses_subscription_status_check
  check (subscription_status in ('free', 'trial', 'active', 'past_due', 'cancelled', 'expired', 'internal'));

alter table public.businesses
  alter column subscription_status set default 'free';

-- Existing businesses retain their current data and payment identifiers.
-- trial_started_at / trial_ends_at are deliberately not deleted or rewritten.
update public.businesses
   set subscription_status = 'free'
 where subscription_status = 'trial';

-- ---------------------------------------------------------------------------
-- 2. Grandfather the active services already configured before the Free limit.
--    New businesses default to 3; existing businesses keep at least their
--    current active-service count, so no current public service disappears.
-- ---------------------------------------------------------------------------
alter table public.businesses
  add column if not exists free_service_limit integer;

update public.businesses b
   set free_service_limit = greatest(
     3,
     coalesce(b.free_service_limit, 3),
     coalesce((
       select count(*)::integer
         from public.services s
        where s.business_id = b.id and s.active = true
     ), 0)
   );

alter table public.businesses
  alter column free_service_limit set default 3,
  alter column free_service_limit set not null;

do $constraint$
begin
  if not exists (
    select 1
      from pg_catalog.pg_constraint c
     where c.conrelid = 'public.businesses'::regclass
       and c.conname = 'businesses_free_service_limit_check'
  ) then
    alter table public.businesses
      add constraint businesses_free_service_limit_check
      check (free_service_limit >= 3);
  end if;
end;
$constraint$;

comment on column public.businesses.free_service_limit is
  'Server-managed Free service ceiling. Existing businesses are grandfathered at their active service count when Free-first is introduced; new businesses default to 3.';

-- Do not allow browser roles to raise or set the grandfathered cap themselves.
create or replace function public.agendaflow_protect_free_service_limit()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_jwt_role text;
begin
  v_jwt_role := coalesce(auth.jwt() ->> 'role', '');

  if v_jwt_role in ('anon', 'authenticated') then
    if tg_op = 'INSERT' and new.free_service_limit <> 3 then
      raise exception 'El límite de servicios del plan no puede ser modificado desde el navegador.'
        using errcode = '42501';
    end if;

    if tg_op = 'UPDATE' and new.free_service_limit is distinct from old.free_service_limit then
      raise exception 'El límite de servicios del plan no puede ser modificado desde el navegador.'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$function$;

revoke all on function public.agendaflow_protect_free_service_limit()
  from public, anon, authenticated;

drop trigger if exists agendaflow_protect_free_service_limit on public.businesses;
create trigger agendaflow_protect_free_service_limit
before insert or update of free_service_limit on public.businesses
for each row execute function public.agendaflow_protect_free_service_limit();

-- ---------------------------------------------------------------------------
-- 3. New signups are Free, and the original referral-registration behavior from
--    0027 remains active. Free referrers are eligible; paid/cancelled referrers
--    qualify only while their paid period is still current.
-- ---------------------------------------------------------------------------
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
  v_referral_code text;
  v_referrer_business_id uuid;
  v_referred_business_id uuid;
begin
  v_name := coalesce(
    nullif(pg_catalog.btrim(new.raw_user_meta_data->>'business_name'), ''),
    'Mi negocio'
  );

  v_sector := coalesce(
    nullif(pg_catalog.btrim(new.raw_user_meta_data->>'sector'), ''),
    'other'
  );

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
  on conflict (owner_id) do nothing
  returning id into v_referred_business_id;

  if v_referred_business_id is null then
    select b.id
      into v_referred_business_id
      from public.businesses b
     where b.owner_id = new.id
     limit 1;
  end if;

  v_referral_code := pg_catalog.upper(
    nullif(pg_catalog.btrim(new.raw_user_meta_data->>'referral_code'), '')
  );

  if v_referred_business_id is not null
     and v_referral_code ~ '^[A-Z0-9]{8,12}$' then
    select b.id
      into v_referrer_business_id
      from public.businesses b
      join auth.users referrer_user on referrer_user.id = b.owner_id
     where b.referral_code = v_referral_code
       and b.owner_id <> new.id
       and pg_catalog.lower(coalesce(referrer_user.email, ''))
           <> pg_catalog.lower(coalesce(new.email, ''))
       and (
         b.subscription_status = 'free'
         or (
           b.subscription_status in ('active', 'cancelled')
           and b.subscription_period_end > pg_catalog.now()
         )
       )
     limit 1;

    if v_referrer_business_id is not null then
      insert into public.business_referrals (
        referrer_business_id,
        referred_business_id,
        referral_code,
        status
      )
      values (
        v_referrer_business_id,
        v_referred_business_id,
        v_referral_code,
        'registered'
      )
      on conflict (referred_business_id) do nothing;
    end if;
  end if;

  return new;
end;
$function$;

revoke all on function public.handle_new_agendaflow_user()
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Plan/access helpers: only verified paid periods grant Premium; expired is
--    blocked; Free and internal accounts retain their intended access.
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
  if coalesce(auth.jwt() ->> 'role', '') = 'service_role' then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;

  if tg_op = 'DELETE' then
    v_business_id := old.business_id;
  else
    v_business_id := new.business_id;
  end if;

  if not exists (
    select 1
      from public.businesses b
     where b.id = v_business_id
       and b.subscription_status <> 'expired'
  ) then
    raise exception 'El acceso de esta cuenta está suspendido. Contacta a soporte.'
      using errcode = '42501';
  end if;

  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$function$;

revoke all on function public.agendaflow_require_active_business()
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. Apply the configured Free service limit in both read and write paths.
--    Existing accounts keep current services; all newly created accounts get 3.
-- ---------------------------------------------------------------------------
create or replace function public.agendaflow_service_allowed(
  p_business_id uuid,
  p_service_id uuid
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
        select s.id,
               pg_catalog.row_number() over (order by s.created_at, s.id) as position
          from public.services s
         where s.business_id = p_business_id
           and s.active = true
      ) ranked
     where ranked.id = p_service_id
       and public.agendaflow_business_plan(p_business_id) <> 'blocked'
       and (
         public.agendaflow_business_plan(p_business_id) = 'premium'
         or ranked.position <= coalesce((
           select b.free_service_limit
             from public.businesses b
            where b.id = p_business_id
         ), 3)
       )
  );
$function$;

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
  v_limit integer;
begin
  if new.active
     and public.agendaflow_business_plan(new.business_id) = 'free'
     and (
       tg_op = 'INSERT'
       or old.active is distinct from new.active
       or old.business_id is distinct from new.business_id
     ) then
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(new.business_id::text || ':free-service-limit', 0)
    );

    select b.free_service_limit
      into v_limit
      from public.businesses b
     where b.id = new.business_id;

    v_limit := coalesce(v_limit, 3);

    select count(*)::integer
      into v_count
      from public.services s
     where s.business_id = new.business_id
       and s.active = true
       and s.id is distinct from new.id;

    if v_count >= v_limit then
      raise exception 'El plan Free permite hasta % servicios activos. Activa Premium para agregar más.', v_limit
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$function$;

revoke all on function public.agendaflow_enforce_service_limit()
  from public, anon, authenticated;

drop trigger if exists agendaflow_enforce_service_limit on public.services;
create trigger agendaflow_enforce_service_limit
before insert or update of active, business_id on public.services
for each row execute function public.agendaflow_enforce_service_limit();

-- ---------------------------------------------------------------------------
-- 6. Keep old clients working: the legacy 7-argument booking RPC now forwards
--    to the professional-aware 8-argument RPC, so Free bookings are not blocked
--    by the pre-0032 trial-only access check.
-- ---------------------------------------------------------------------------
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
    p_slug,
    p_service_id,
    v_professional_id,
    p_starts_at,
    p_full_name,
    p_phone,
    p_rut,
    p_notes
  );
end;
$function$;

revoke all on function public.create_public_appointment(
  text, uuid, timestamp with time zone, text, text, text, text
) from public;
grant execute on function public.create_public_appointment(
  text, uuid, timestamp with time zone, text, text, text, text
) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 7. Administrative controls may assign internal access or pause an account.
--    Premium activation remains exclusively in the verified payment webhook.
-- ---------------------------------------------------------------------------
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

-- Replace the obsolete INSERT policy that required a 15-day trial.
drop policy if exists af_business_owner_insert_trial on public.businesses;
drop policy if exists "owner creates business" on public.businesses;
drop policy if exists af_business_owner_insert_free on public.businesses;
create policy af_business_owner_insert_free
on public.businesses
for insert to authenticated
with check (
  owner_id = (select auth.uid())
  and subscription_status = 'free'
  and subscription_period_end is null
  and mp_preapproval_id is null
  and trial_started_at is null
  and trial_ends_at is null
  and free_service_limit = 3
);

-- The old 0030/0031 trial-notification tables/functions are intentionally kept.
-- Existing trial accounts have moved to Free and new signups are Free, so those
-- legacy trial-only claimers have no new eligible accounts. No Resend/WhatsApp,
-- payment-ledger, referral-credit, or account-deletion object is removed here.

notify pgrst, 'reload schema';
commit;
