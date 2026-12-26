-- 0029: harden public WhatsApp notification authorization and make account deletion resumable.
begin;

-- Each public booking receives a random, short-lived proof that it was just
-- created through the booking RPC. Only its SHA-256 digest is persisted.
alter table public.appointment_notifications
  add column if not exists whatsapp_notification_token_hash text,
  add column if not exists whatsapp_notification_token_expires_at timestamptz,
  add column if not exists whatsapp_attempt_count integer not null default 0;

alter table public.appointment_notifications
  drop constraint if exists appointment_notifications_whatsapp_attempt_count_check,
  drop constraint if exists appointment_notifications_whatsapp_token_hash_check;

alter table public.appointment_notifications
  add constraint appointment_notifications_whatsapp_attempt_count_check
    check (whatsapp_attempt_count between 0 and 3),
  add constraint appointment_notifications_whatsapp_token_hash_check
    check (
      whatsapp_notification_token_hash is null
      or whatsapp_notification_token_hash ~ '^[0-9a-f]{64}$'
    );

-- Replace direct public access to the low-level booking function with a wrapper
-- that creates a one-time notification token in the same database transaction.
create or replace function public.create_public_appointment_with_notification_token(
  p_slug text,
  p_service_id uuid,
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
    p_slug,
    p_service_id,
    p_starts_at,
    p_full_name,
    p_phone,
    p_rut,
    p_notes
  );

  v_notification_token := encode(gen_random_bytes(32), 'hex');
  v_token_hash := encode(
    digest(convert_to(v_notification_token, 'UTF8'), 'sha256'),
    'hex'
  );

  update public.appointment_notifications
     set whatsapp_notification_token_hash = v_token_hash,
         whatsapp_notification_token_expires_at = pg_catalog.now() + interval '24 hours'
   where appointment_id = v_appointment_id
     and whatsapp_status = 'pending';

  if not found then
    raise exception 'No se pudo preparar el aviso seguro de la reserva';
  end if;

  return pg_catalog.jsonb_build_object(
    'appointment_id', v_appointment_id,
    'notification_token', v_notification_token
  );
end;
$function$;

-- The previous public booking RPC remains available for already-deployed
-- application versions. It creates a booking but does not issue WhatsApp
-- authorization; the updated client uses the signed-token wrapper below.
revoke all on function public.create_public_appointment_with_notification_token(
  text, uuid, timestamp with time zone, text, text, text, text
) from public, anon, authenticated;

grant execute on function public.create_public_appointment_with_notification_token(
  text, uuid, timestamp with time zone, text, text, text, text
) to anon, authenticated;

-- Atomic claim prevents concurrent sends. A failed request can be retried after
-- one minute; a crashed worker's processing lease can be reclaimed after five
-- minutes. A maximum of three attempts prevents unlimited message replay.
create or replace function public.agendaflow_claim_whatsapp_notification(
  p_appointment_id uuid,
  p_notification_token text
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, extensions, public, pg_temp
as $function$
declare
  v_result jsonb;
  v_token_hash text;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Operación reservada al servidor de notificaciones'
      using errcode = '42501';
  end if;

  if p_appointment_id is null
     or nullif(pg_catalog.btrim(coalesce(p_notification_token, '')), '') is null
     or length(p_notification_token) <> 64
     or p_notification_token !~ '^[0-9a-f]{64}$' then
    return null;
  end if;

  v_token_hash := encode(
    digest(convert_to(p_notification_token, 'UTF8'), 'sha256'),
    'hex'
  );

  update public.appointment_notifications n
     set whatsapp_status = 'processing',
         whatsapp_attempted_at = pg_catalog.now(),
         whatsapp_attempt_count = n.whatsapp_attempt_count + 1,
         whatsapp_error_code = null
   where n.appointment_id = p_appointment_id
     and n.whatsapp_notification_token_hash = v_token_hash
     and n.whatsapp_notification_token_expires_at > pg_catalog.now()
     and n.whatsapp_attempt_count < 3
     and (
       n.whatsapp_status = 'pending'
       or (
         n.whatsapp_status = 'failed'
         and n.whatsapp_attempted_at < pg_catalog.now() - interval '1 minute'
       )
       or (
         n.whatsapp_status = 'processing'
         and n.whatsapp_attempted_at < pg_catalog.now() - interval '5 minutes'
       )
     )
  returning pg_catalog.jsonb_build_object(
    'id', n.id,
    'business_id', n.business_id,
    'customer_name', n.customer_name,
    'customer_phone', n.customer_phone,
    'service_name', n.service_name,
    'starts_at', n.starts_at,
    'whatsapp_attempt_count', n.whatsapp_attempt_count
  ) into v_result;

  return v_result;
end;
$function$;

revoke all on function public.agendaflow_claim_whatsapp_notification(uuid, text)
  from public, anon, authenticated;
grant execute on function public.agendaflow_claim_whatsapp_notification(uuid, text)
  to service_role;

-- A durable deletion job allows a user to retry safely if a provider, storage
-- deletion, database cleanup, or Auth deletion fails partway through.
-- No FK is intentional: this record must survive deletion of the Auth user
-- and business. Completed jobs are anonymized by clearing owner/business IDs.
create table if not exists public.account_deletion_jobs (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  owner_id uuid,
  business_id uuid,
  subscription_status text,
  mp_preapproval_id text,
  billing_cancelled boolean not null default false,
  storage_deleted boolean not null default false,
  business_data_deleted boolean not null default false,
  auth_deleted boolean not null default false,
  status text not null default 'processing'
    check (status in ('processing', 'failed', 'completed')),
  stage text not null default 'requested',
  last_error_code text,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);

create unique index if not exists account_deletion_jobs_owner_uidx
  on public.account_deletion_jobs(owner_id)
  where owner_id is not null;

alter table public.account_deletion_jobs enable row level security;
revoke all on table public.account_deletion_jobs from public, anon, authenticated;
grant all on table public.account_deletion_jobs to service_role;

-- Make the data-deletion operation idempotent. If a previous attempt already
-- removed the business but failed before Auth deletion, a retry can continue.
create or replace function public.agendaflow_delete_business_data(
  p_business_id uuid,
  p_owner_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, extensions, public, pg_temp
as $function$
declare
  v_owner_id uuid;
  v_deleted integer;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Operación reservada al servidor de eliminación'
      using errcode = '42501';
  end if;

  if p_business_id is null or p_owner_id is null then
    raise exception 'Cuenta o negocio no válidos';
  end if;

  select b.owner_id
    into v_owner_id
    from public.businesses b
   where b.id = p_business_id
   for update;

  if not found then
    return true;
  end if;

  if v_owner_id <> p_owner_id then
    raise exception 'El negocio no pertenece a la cuenta solicitada'
      using errcode = '42501';
  end if;

  -- Appointments must be removed before customers because customer_id uses
  -- ON DELETE RESTRICT. Other tenant data cascades from the business row.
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
