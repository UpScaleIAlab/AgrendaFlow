-- AgendaFlow 0019: country-aware subscription pricing for CL, PE, MX and ES.
-- Existing accounts remain Chilean at CLP 7,990. This migration does not
-- change trial dates, subscription states, payment IDs, or RLS policies.

alter table public.businesses
  add column if not exists country_code text not null default 'CL',
  add column if not exists currency_code text not null default 'CLP',
  add column if not exists subscription_price numeric(10,2) not null default 7990;

alter table public.businesses
  drop constraint if exists businesses_country_code_check,
  add constraint businesses_country_code_check
    check (country_code in ('CL','PE','MX','ES')),
  drop constraint if exists businesses_currency_code_check,
  add constraint businesses_currency_code_check
    check (currency_code in ('CLP','PEN','MXN','EUR')),
  drop constraint if exists businesses_subscription_price_check,
  add constraint businesses_subscription_price_check
    check (subscription_price >= 0);

-- Backfill every existing account without changing its access or trial status.
update public.businesses
set country_code = 'CL',
    currency_code = 'CLP',
    subscription_price = 7990
where country_code is null
   or currency_code is null
   or subscription_price is null;

create or replace function public.handle_new_agendaflow_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_name text;
  v_sector text;
  v_slug text;
  v_country text;
  v_currency text;
  v_price numeric(10,2);
  v_timezone text;
begin
  v_name := coalesce(nullif(trim(new.raw_user_meta_data->>'business_name'), ''), 'Mi negocio');
  v_sector := coalesce(nullif(trim(new.raw_user_meta_data->>'sector'), ''), 'independent');
  v_country := upper(coalesce(nullif(trim(new.raw_user_meta_data->>'country_code'), ''), 'CL'));

  case v_country
    when 'CL' then v_currency := 'CLP'; v_price := 7990; v_timezone := 'America/Santiago';
    when 'PE' then v_currency := 'PEN'; v_price := 26.90; v_timezone := 'America/Lima';
    when 'MX' then v_currency := 'MXN'; v_price := 159; v_timezone := 'America/Mexico_City';
    when 'ES' then v_currency := 'EUR'; v_price := 7.90; v_timezone := 'Europe/Madrid';
    else raise exception 'País no habilitado para AgendaFlow: %', v_country using errcode = '22023';
  end case;

  v_slug := trim(both '-' from regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'))
    || '-' || substr(replace(new.id::text, '-', ''), 1, 6);

  insert into public.businesses (
    owner_id, name, slug, sector, timezone,
    trial_started_at, trial_ends_at, subscription_status,
    country_code, currency_code, subscription_price
  )
  values (
    new.id, v_name, v_slug, v_sector, v_timezone,
    now(), now() + interval '15 days', 'trial',
    v_country, v_currency, v_price
  )
  on conflict (owner_id) do nothing;

  return new;
end;
$function$;

-- Country and subscription price are server-managed, like payment status.
create or replace function public.agendaflow_protect_subscription_fields()
returns trigger
language plpgsql
set search_path = public
as $function$
begin
  if coalesce(auth.role(), '') <> 'service_role'
     and current_user not in ('postgres','supabase_admin') then
    if new.trial_started_at is distinct from old.trial_started_at
       or new.trial_ends_at is distinct from old.trial_ends_at
       or new.subscription_status is distinct from old.subscription_status
       or new.subscription_period_end is distinct from old.subscription_period_end
       or new.mp_preapproval_id is distinct from old.mp_preapproval_id
       or new.country_code is distinct from old.country_code
       or new.currency_code is distinct from old.currency_code
       or new.subscription_price is distinct from old.subscription_price then
      raise exception 'Los datos de suscripción, país y moneda solo pueden modificarse desde el servidor autorizado'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$function$;
