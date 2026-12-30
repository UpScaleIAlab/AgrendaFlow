begin;

create table if not exists public.platform_settings (
  id smallint primary key default 1 check (id = 1),
  mercadopago_subscription_url text,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
insert into public.platform_settings (id)
values (1)
on conflict (id) do nothing;

create table if not exists public.manual_payment_requests (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references public.businesses(id) on delete set null,
  owner_id uuid references auth.users(id) on delete set null,
  amount_clp integer not null default 7990 check (amount_clp = 7990),
  currency_code text not null default 'CLP' check (currency_code = 'CLP'),
  payment_method text not null default 'mercadopago_subscription',
  status text not null default 'pending'
    check (status in ('pending','approved','rejected')),
  proof_bucket text not null default 'manual-payment-proofs',
  proof_path text not null,
  payment_reference text,
  customer_note text,
  admin_note text,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  approved_period_start timestamptz,
  approved_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists manual_payment_requests_business_created_idx
  on public.manual_payment_requests (business_id, created_at desc);
create index if not exists manual_payment_requests_status_created_idx
  on public.manual_payment_requests (status, created_at desc);

create index if not exists manual_payment_requests_owner_id_idx
  on public.manual_payment_requests (owner_id);
create index if not exists manual_payment_requests_reviewed_by_idx
  on public.manual_payment_requests (reviewed_by);
create index if not exists platform_settings_updated_by_idx
  on public.platform_settings (updated_by);
create unique index if not exists manual_payment_requests_one_pending_per_business
  on public.manual_payment_requests (business_id)
  where status = 'pending' and business_id is not null;

alter table public.platform_settings enable row level security;
alter table public.manual_payment_requests enable row level security;

-- Allow each authenticated user to read only their own platform-admin membership.
-- The full admin dataset still requires the server-only service role.
alter table public.platform_admins enable row level security;
grant select on public.platform_admins to authenticated;
drop policy if exists platform_admins_read_own on public.platform_admins;
create policy platform_admins_read_own
  on public.platform_admins
  for select
  to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.platform_settings from anon, authenticated;
revoke all on public.manual_payment_requests from anon, authenticated;
grant all on public.platform_settings to service_role;
grant select on table public.businesses to service_role;
grant all on public.manual_payment_requests to service_role;

alter table public.platform_admin_audit_log
  drop constraint if exists platform_admin_audit_log_action_check;
alter table public.platform_admin_audit_log
  add constraint platform_admin_audit_log_action_check
  check (
    action = any (array[
      'make_internal',
      'activate_30_days',
      'reset_trial_15_days',
      'pause',
      'manual_premium_approved',
      'manual_premium_rejected'
    ]::text[])
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'manual-payment-proofs',
  'manual-payment-proofs',
  false,
  5242880,
  array['image/jpeg','image/png','image/webp']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

create or replace function public.platform_admin_review_manual_payment(
  p_actor_id uuid,
  p_request_id uuid,
  p_action text,
  p_rejection_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_request public.manual_payment_requests%rowtype;
  v_business public.businesses%rowtype;
  v_period_start timestamptz;
  v_period_end timestamptz;
  v_new_status text;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'Operación reservada al servidor administrativo'
      using errcode = '42501';
  end if;

  if p_actor_id is null or not exists (
    select 1 from public.platform_admins pa where pa.user_id = p_actor_id
  ) then
    raise exception 'Administrador de plataforma no autorizado'
      using errcode = '42501';
  end if;

  if p_action not in ('approve','reject') then
    raise exception 'Acción de revisión no válida';
  end if;

  select * into v_request
  from public.manual_payment_requests
  where id = p_request_id
  for update;

  if not found then raise exception 'Solicitud de pago no encontrada'; end if;
  if v_request.status <> 'pending' then raise exception 'Esta solicitud ya fue revisada'; end if;
  if v_request.business_id is null then raise exception 'La solicitud no tiene un negocio asociado'; end if;

  select * into v_business
  from public.businesses
  where id = v_request.business_id
  for update;

  if not found then raise exception 'Negocio no encontrado'; end if;
  if v_business.subscription_status = 'internal' then
    raise exception 'Las cuentas internas no requieren activación Premium';
  end if;

  if p_action = 'approve' then
    v_period_start := greatest(coalesce(v_business.subscription_period_end, now()), now());
    v_period_end := v_period_start + interval '30 days';

    update public.businesses
       set subscription_status = 'active',
           subscription_period_end = v_period_end,
           mp_preapproval_id = null,
           mp_last_payment_id = null
     where id = v_business.id;

    update public.manual_payment_requests
       set status = 'approved',
           reviewed_by = p_actor_id,
           reviewed_at = now(),
           approved_period_start = v_period_start,
           approved_period_end = v_period_end,
           updated_at = now(),
           admin_note = null
     where id = p_request_id;

    perform public.agendaflow_confirm_referral_first_payment(v_business.id);
    v_new_status := 'active';
  else
    if nullif(pg_catalog.btrim(coalesce(p_rejection_reason,'')), '') is null then
      raise exception 'Indica el motivo del rechazo';
    end if;

    update public.manual_payment_requests
       set status = 'rejected',
           reviewed_by = p_actor_id,
           reviewed_at = now(),
           admin_note = pg_catalog.left(pg_catalog.btrim(p_rejection_reason), 1000),
           updated_at = now()
     where id = p_request_id;

    v_new_status := v_business.subscription_status;
  end if;

  insert into public.platform_admin_audit_log (
    actor_user_id, business_id, action, previous_status, new_status
  )
  values (
    p_actor_id,
    v_business.id,
    case when p_action = 'approve' then 'manual_premium_approved' else 'manual_premium_rejected' end,
    v_business.subscription_status,
    v_new_status
  );

  return jsonb_build_object(
    'request_id', p_request_id,
    'business_id', v_business.id,
    'action', p_action,
    'previous_status', v_business.subscription_status,
    'new_status', v_new_status,
    'period_start', case when p_action = 'approve' then v_period_start else null end,
    'period_end', case when p_action = 'approve' then v_period_end else null end
  );
end;
$function$;

revoke all on function public.platform_admin_review_manual_payment(uuid,uuid,text,text)
  from public, anon, authenticated;
grant execute on function public.platform_admin_review_manual_payment(uuid,uuid,text,text)
  to service_role;


create or replace function public.agendaflow_confirm_referral_first_payment(p_referred_business_id uuid)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_referral_id uuid;
  v_referrer_business_id uuid;
  v_referrer_status text;
  v_referrer_period_end timestamptz;
  v_referrer_mp_preapproval_id text;
  v_period_start timestamptz;
  v_period_end timestamptz;
begin
  if coalesce((auth.jwt() ->> 'role'), '') <> 'service_role' then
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
     and referred.subscription_period_end > now()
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

  select b.subscription_status, b.subscription_period_end, b.mp_preapproval_id
    into v_referrer_status, v_referrer_period_end, v_referrer_mp_preapproval_id
    from public.businesses b
   where b.id = v_referrer_business_id
   for update;

  if v_referrer_status <> 'internal'
     and v_referrer_mp_preapproval_id is null then
    v_period_start := greatest(coalesce(v_referrer_period_end, now()), now());
    v_period_end := v_period_start + interval '30 days';

    update public.businesses
       set subscription_status = 'active',
           subscription_period_end = v_period_end
     where id = v_referrer_business_id;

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

commit;
