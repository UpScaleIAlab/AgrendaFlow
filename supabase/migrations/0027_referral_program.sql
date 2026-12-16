-- 0027: referral program with tenant-scoped visibility and payment-confirmed rewards.
begin;

alter table public.businesses
  add column if not exists referral_code text;

alter table public.businesses
  alter column referral_code
  set default upper(substr(encode(gen_random_bytes(8), 'hex'), 1, 10));

update public.businesses
   set referral_code = upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))
 where referral_code is null or btrim(referral_code) = '';

alter table public.businesses
  alter column referral_code set not null;

create unique index if not exists businesses_referral_code_uidx
  on public.businesses (referral_code);

create table if not exists public.business_referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_business_id uuid not null references public.businesses(id) on delete cascade,
  referred_business_id uuid not null unique references public.businesses(id) on delete cascade,
  referral_code text not null,
  status text not null default 'registered'
    check (status in ('registered', 'qualified', 'rejected')),
  created_at timestamptz not null default now(),
  qualified_at timestamptz,
  constraint business_referrals_not_self check (referrer_business_id <> referred_business_id)
);

create index if not exists business_referrals_referrer_created_idx
  on public.business_referrals (referrer_business_id, created_at desc);

create table if not exists public.business_referral_credits (
  id uuid primary key default gen_random_uuid(),
  referral_id uuid not null unique references public.business_referrals(id) on delete cascade,
  referrer_business_id uuid not null references public.businesses(id) on delete cascade,
  months integer not null default 1 check (months > 0),
  status text not null default 'available'
    check (status in ('available', 'applied')),
  credited_at timestamptz not null default now(),
  applied_at timestamptz
);

create index if not exists business_referral_credits_owner_idx
  on public.business_referral_credits (referrer_business_id, status);

alter table public.business_referrals enable row level security;
alter table public.business_referral_credits enable row level security;

revoke all on table public.business_referrals, public.business_referral_credits
  from public, anon, authenticated;
grant select on table public.business_referrals, public.business_referral_credits
  to authenticated;
grant all on table public.business_referrals, public.business_referral_credits
  to service_role;

drop policy if exists "af_referrals_owner_read" on public.business_referrals;
create policy "af_referrals_owner_read"
on public.business_referrals for select to authenticated
using (
  exists (
    select 1 from public.businesses b
     where b.id = business_referrals.referrer_business_id
       and b.owner_id = (select auth.uid())
  )
);

drop policy if exists "af_referral_credits_owner_read" on public.business_referral_credits;
create policy "af_referral_credits_owner_read"
on public.business_referral_credits for select to authenticated
using (
  exists (
    select 1 from public.businesses b
     where b.id = business_referral_credits.referrer_business_id
       and b.owner_id = (select auth.uid())
  )
);

-- Keep the existing signup behavior and capture a referral code only on the
-- server-side auth trigger. The client cannot assign another referrer later.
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
    nullif(trim(new.raw_user_meta_data->>'business_name'), ''),
    'Mi negocio'
  );

  v_sector := coalesce(
    nullif(trim(new.raw_user_meta_data->>'sector'), ''),
    'other'
  );

  v_slug := trim(
    both '-' from regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g')
  ) || '-' || substr(replace(new.id::text, '-', ''), 1, 6);

  insert into public.businesses (
    owner_id, name, slug, sector, trial_started_at, trial_ends_at
  )
  values (
    new.id, v_name, v_slug, v_sector, now(), now() + interval '15 days'
  )
  on conflict (owner_id) do nothing
  returning id into v_referred_business_id;

  if v_referred_business_id is null then
    select b.id into v_referred_business_id
      from public.businesses b
     where b.owner_id = new.id
     limit 1;
  end if;

  v_referral_code := upper(nullif(trim(new.raw_user_meta_data->>'referral_code'), ''));

  if v_referred_business_id is not null
     and v_referral_code ~ '^[A-Z0-9]{8,12}$' then
    select b.id
      into v_referrer_business_id
      from public.businesses b
      join auth.users referrer_user on referrer_user.id = b.owner_id
     where b.referral_code = v_referral_code
       and b.owner_id <> new.id
       and lower(coalesce(referrer_user.email, '')) <> lower(coalesce(new.email, ''))
       and (
         (b.subscription_status = 'trial' and b.trial_ends_at > now())
         or
         (b.subscription_status = 'active' and b.subscription_period_end > now())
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

-- Called only after the trusted payment webhook has fetched the actual payment
-- resource from Mercado Pago and confirmed payment.status = approved.
create or replace function public.agendaflow_confirm_referral_first_payment(
  p_referred_business_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_referral_id uuid;
  v_referrer_business_id uuid;
  v_referrer_status text;
  v_updated integer;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Operación reservada al servidor de pagos'
      using errcode = '42501';
  end if;

  select r.id, r.referrer_business_id
    into v_referral_id, v_referrer_business_id
    from public.business_referrals r
    join public.businesses referred
      on referred.id = r.referred_business_id
   where r.referred_business_id = p_referred_business_id
     and r.status = 'registered'
     and referred.subscription_status = 'active'
   for update of r;

  if v_referral_id is null then
    return false;
  end if;

  update public.business_referrals
     set status = 'qualified',
         qualified_at = now()
   where id = v_referral_id;

  insert into public.business_referral_credits (
    referral_id, referrer_business_id, months, status
  )
  values (v_referral_id, v_referrer_business_id, 1, 'available')
  on conflict (referral_id) do nothing;

  select b.subscription_status
    into v_referrer_status
    from public.businesses b
   where b.id = v_referrer_business_id;

  -- Trial accounts can receive the 30-day benefit immediately. For already
  -- paying subscriptions, the credit remains available until billing can
  -- safely defer a recurring Mercado Pago charge.
  if v_referrer_status = 'trial' then
    update public.businesses
       set trial_ends_at = greatest(coalesce(trial_ends_at, now()), now()) + interval '30 days'
     where id = v_referrer_business_id
       and subscription_status = 'trial';

    update public.business_referral_credits
       set status = 'applied',
           applied_at = now()
     where referral_id = v_referral_id;
  end if;

  return true;
end;
$function$;

revoke all on function public.agendaflow_confirm_referral_first_payment(uuid)
  from public, anon, authenticated;
grant execute on function public.agendaflow_confirm_referral_first_payment(uuid)
  to service_role;

notify pgrst, 'reload schema';
commit;
