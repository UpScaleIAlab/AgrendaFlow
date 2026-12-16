-- 0028: payment confirmation idempotency, WhatsApp preferences and notification state.
begin;

-- The last verified Mercado Pago payment prevents duplicate webhook deliveries
-- from extending the same paid period more than once.
alter table public.businesses
  add column if not exists mp_last_payment_id text;

-- A business may use a dedicated destination number for internal WhatsApp alerts.
-- Numbers are stored in international format without the leading plus sign.
alter table public.businesses
  add column if not exists whatsapp_notification_phone text,
  add column if not exists whatsapp_notifications_enabled boolean not null default false;

alter table public.businesses
  drop constraint if exists businesses_whatsapp_notification_phone_format,
  drop constraint if exists businesses_whatsapp_notifications_require_phone;

alter table public.businesses
  add constraint businesses_whatsapp_notification_phone_format
    check (
      whatsapp_notification_phone is null
      or whatsapp_notification_phone ~ '^[1-9][0-9]{7,14}$'
    ),
  add constraint businesses_whatsapp_notifications_require_phone
    check (
      not whatsapp_notifications_enabled
      or whatsapp_notification_phone is not null
    );

-- Existing owners can update only the two preference columns. The values do not
-- grant access to billing fields, business ownership, or another tenant.
grant update (whatsapp_notification_phone, whatsapp_notifications_enabled)
  on table public.businesses to authenticated;

alter table public.appointment_notifications
  add column if not exists whatsapp_status text not null default 'pending',
  add column if not exists whatsapp_message_id text,
  add column if not exists whatsapp_sent_at timestamptz,
  add column if not exists whatsapp_attempted_at timestamptz,
  add column if not exists whatsapp_error_code text;

alter table public.appointment_notifications
  drop constraint if exists appointment_notifications_whatsapp_status_check;

alter table public.appointment_notifications
  add constraint appointment_notifications_whatsapp_status_check
  check (whatsapp_status in ('pending', 'processing', 'sent', 'failed'));

create index if not exists appointment_notifications_whatsapp_pending_idx
  on public.appointment_notifications (created_at)
  where whatsapp_status = 'pending';

-- A payment ledger provides durable idempotency even when old webhook events
-- arrive out of order after a newer subscription payment has already succeeded.
create table if not exists public.business_subscription_payments (
  payment_id text primary key,
  business_id uuid not null references public.businesses(id) on delete cascade,
  subscription_id text not null,
  approved_at timestamptz not null default pg_catalog.now(),
  period_end timestamptz not null,
  created_at timestamptz not null default pg_catalog.now()
);

alter table public.business_subscription_payments enable row level security;
revoke all on table public.business_subscription_payments
  from public, anon, authenticated;
grant all on table public.business_subscription_payments to service_role;

-- Only a verified backend payment webhook can activate a paid subscription.
-- Row locking plus mp_last_payment_id makes repeated deliveries idempotent.
create or replace function public.agendaflow_apply_confirmed_subscription_payment(
  p_business_id uuid,
  p_subscription_id text,
  p_payment_id text,
  p_period_end timestamptz
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_current_subscription_id text;
  v_last_payment_id text;
  v_status text;
  v_payment_inserted integer;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Operación reservada al servidor de pagos'
      using errcode = '42501';
  end if;

  if p_business_id is null
     or nullif(pg_catalog.btrim(coalesce(p_subscription_id, '')), '') is null
     or nullif(pg_catalog.btrim(coalesce(p_payment_id, '')), '') is null
     or p_period_end is null
     or p_period_end <= pg_catalog.now() then
    raise exception 'Datos de pago confirmados no válidos';
  end if;

  select b.mp_preapproval_id, b.mp_last_payment_id, b.subscription_status
    into v_current_subscription_id, v_last_payment_id, v_status
    from public.businesses b
   where b.id = p_business_id
   for update;

  if not found then
    raise exception 'Negocio no encontrado';
  end if;

  if v_status = 'internal' then
    return false;
  end if;

  if v_current_subscription_id is not null
     and v_current_subscription_id <> p_subscription_id then
    return false;
  end if;

  if v_last_payment_id = p_payment_id then
    return false;
  end if;

  insert into public.business_subscription_payments (
    payment_id, business_id, subscription_id, period_end
  )
  values (
    p_payment_id, p_business_id, p_subscription_id, p_period_end
  )
  on conflict (payment_id) do nothing;

  get diagnostics v_payment_inserted = row_count;
  if v_payment_inserted = 0 then
    return false;
  end if;

  update public.businesses
     set subscription_status = 'active',
         subscription_period_end = p_period_end,
         mp_preapproval_id = p_subscription_id,
         mp_last_payment_id = p_payment_id
   where id = p_business_id;

  -- The referral function is also service_role-only and creates at most one credit.
  perform public.agendaflow_confirm_referral_first_payment(p_business_id);

  return true;
end;
$function$;

revoke all on function public.agendaflow_apply_confirmed_subscription_payment(
  uuid, text, text, timestamptz
) from public, anon, authenticated;
grant execute on function public.agendaflow_apply_confirmed_subscription_payment(
  uuid, text, text, timestamptz
) to service_role;

-- Delete tenant data in a deterministic order. Appointments must be removed
-- before customers because appointments.customer_id uses ON DELETE RESTRICT.
create or replace function public.agendaflow_delete_business_data(
  p_business_id uuid,
  p_owner_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_deleted integer;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Operación reservada al servidor de eliminación'
      using errcode = '42501';
  end if;

  if p_business_id is null or p_owner_id is null then
    raise exception 'Cuenta o negocio no válidos';
  end if;

  delete from public.appointments
   where business_id = p_business_id;

  delete from public.businesses
   where id = p_business_id
     and owner_id = p_owner_id;

  get diagnostics v_deleted = row_count;
  return v_deleted = 1;
end;
$function$;

revoke all on function public.agendaflow_delete_business_data(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.agendaflow_delete_business_data(uuid, uuid)
  to service_role;

notify pgrst, 'reload schema';
commit;
