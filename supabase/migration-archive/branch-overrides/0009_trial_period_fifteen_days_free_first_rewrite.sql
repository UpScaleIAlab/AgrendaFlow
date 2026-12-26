-- FM Digital Growth 0009: Free is the default plan; there is no Premium trial.
-- Legacy trial records are converted to Free. Trial columns remain for compatibility.

begin;

-- Introduce the Free state before converting legacy trial accounts.
alter table public.businesses
  drop constraint if exists businesses_subscription_status_check;

alter table public.businesses
  add constraint businesses_subscription_status_check
  check (subscription_status in ('free', 'trial', 'active', 'past_due', 'cancelled', 'expired'));

alter table public.businesses
  alter column subscription_status set default 'free';

update public.businesses
set subscription_status = 'free'
where subscription_status = 'trial';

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

-- Free accounts retain normal owner access. Only an explicit administrative
-- expired state blocks the account.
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

-- The write gate must allow Free and continue to block explicit suspensions.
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

-- New business rows can only be created as Free from a client session.
drop policy if exists "owner creates business" on public.businesses;
create policy "owner creates business" on public.businesses
  for insert to authenticated with check (
    owner_id = (select auth.uid())
    and subscription_status = 'free'
    and subscription_period_end is null
    and mp_preapproval_id is null
  );

-- Free public booking remains open; the server-side limits are enforced by
-- the later entitlement migration.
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

  if not found or v_business.subscription_status = 'expired' then
    return null;
  end if;

  select pg_catalog.jsonb_build_object(
    'business', pg_catalog.jsonb_build_object(
      'name', v_business.name,
      'phone', v_business.phone,
      'slug', v_business.slug,
      'timezone', v_business.timezone
    ),
    'services', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'id', s.id, 'name', s.name,
        'duration', s.duration_minutes, 'price', s.price_clp
      ) order by s.name)
      from public.services s
      where s.business_id = v_business.id and s.active = true
    ), '[]'::jsonb),
    'hours', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'weekday', h.weekday, 'enabled', h.enabled,
        'opens_at', h.opens_at, 'closes_at', h.closes_at
      ) order by h.weekday)
      from public.working_hours h
      where h.business_id = v_business.id
    ), '[]'::jsonb),
    'busy', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'starts_at', x.starts_at, 'ends_at', x.ends_at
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
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$function$;

revoke all on function public.get_public_booking_data(text) from public;
grant execute on function public.get_public_booking_data(text) to anon, authenticated;

commit;
