-- Web Push subscriptions and server-side notification delivery for new bookings.
begin;

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth_key text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_used_at timestamptz,
  constraint push_subscriptions_owner_endpoint_key unique (business_id, user_id, endpoint),
  constraint push_subscriptions_https_endpoint check (endpoint like 'https://%'),
  constraint push_subscriptions_key_lengths check (
    length(p256dh) between 20 and 200
    and length(auth_key) between 8 and 100
  )
);

create index if not exists push_subscriptions_business_idx
  on public.push_subscriptions (business_id, updated_at desc);

alter table public.push_subscriptions enable row level security;
revoke all on table public.push_subscriptions from anon, authenticated;
grant select, insert, update, delete on table public.push_subscriptions to authenticated;

drop policy if exists push_subscriptions_owner_select on public.push_subscriptions;
create policy push_subscriptions_owner_select on public.push_subscriptions
for select to authenticated using (
  user_id = (select auth.uid())
  and exists (select 1 from public.businesses b
    where b.id = push_subscriptions.business_id and b.owner_id = (select auth.uid()))
);

drop policy if exists push_subscriptions_owner_insert on public.push_subscriptions;
create policy push_subscriptions_owner_insert on public.push_subscriptions
for insert to authenticated with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.businesses b
    where b.id = push_subscriptions.business_id and b.owner_id = (select auth.uid()))
);
drop policy if exists push_subscriptions_owner_update on public.push_subscriptions;
create policy push_subscriptions_owner_update on public.push_subscriptions
for update to authenticated using (
  user_id = (select auth.uid())
  and exists (select 1 from public.businesses b
    where b.id = push_subscriptions.business_id and b.owner_id = (select auth.uid()))
)
with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.businesses b
    where b.id = push_subscriptions.business_id and b.owner_id = (select auth.uid()))
);

drop policy if exists push_subscriptions_owner_delete on public.push_subscriptions;
create policy push_subscriptions_owner_delete on public.push_subscriptions
for delete to authenticated using (
  user_id = (select auth.uid())
  and exists (select 1 from public.businesses b
    where b.id = push_subscriptions.business_id and b.owner_id = (select auth.uid()))
);

alter table public.appointment_notifications
  add column if not exists push_status text not null default 'pending',
  add column if not exists push_attempt_count integer not null default 0,
  add column if not exists push_updated_at timestamptz,
  add column if not exists push_sent_at timestamptz,
  add column if not exists push_error_code text;

alter table public.appointment_notifications
  drop constraint if exists appointment_notifications_push_status_check;
alter table public.appointment_notifications
  add constraint appointment_notifications_push_status_check
  check (push_status in ('pending', 'processing', 'sent', 'failed', 'no_subscribers'));

create or replace function public.agendaflow_claim_push_notification(
  p_appointment_id uuid,
  p_notification_token text
)
returns table (
  notification_id uuid,
  business_id uuid,
  customer_name text,
  service_name text,
  starts_at timestamptz,
  subscriptions jsonb
)
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $function$
declare
  v_notice public.appointment_notifications%rowtype;
  v_subscriptions jsonb;
begin
  if p_appointment_id is null
     or p_notification_token is null
     or p_notification_token !~ '^[0-9a-f]{64}$' then
    return;
  end if;
  select n.* into v_notice
  from public.appointment_notifications n
  where n.appointment_id = p_appointment_id
    and n.whatsapp_notification_token_hash =
      encode(extensions.digest(convert_to(p_notification_token, 'UTF8'), 'sha256'), 'hex')
    and n.whatsapp_notification_token_expires_at > now()
    and n.push_attempt_count < 3
    and (
      n.push_status in ('pending', 'failed')
      or (
        n.push_status = 'processing'
        and coalesce(n.push_updated_at, '-infinity'::timestamptz) < now() - interval '5 minutes'
      )
    )
  for update skip locked;

  if not found then return; end if;

  update public.appointment_notifications
  set push_status = 'processing',
      push_attempt_count = push_attempt_count + 1,
      push_updated_at = now(),
      push_error_code = null
  where id = v_notice.id;

  select coalesce(
    jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth_key)),
    '[]'::jsonb
  )
  into v_subscriptions
  from public.push_subscriptions s
  where s.business_id = v_notice.business_id;

  return query select
    v_notice.id,
    v_notice.business_id,
    v_notice.customer_name,
    v_notice.service_name,
    v_notice.starts_at,
    v_subscriptions;
end;
$function$;

revoke all on function public.agendaflow_claim_push_notification(uuid, text)
  from public, anon, authenticated;
grant execute on function public.agendaflow_claim_push_notification(uuid, text)
  to service_role;

create or replace function public.agendaflow_finish_push_notification(
  p_notification_id uuid,
  p_status text,
  p_error_code text default null
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_updated integer;
begin
  if p_status not in ('sent', 'failed', 'no_subscribers') then
    return false;
  end if;

  update public.appointment_notifications
  set push_status = p_status,
      push_sent_at = case when p_status = 'sent' then now() else null end,
      push_error_code = nullif(left(coalesce(p_error_code, ''), 100), ''),
      push_updated_at = now()
  where id = p_notification_id and push_status = 'processing';

  get diagnostics v_updated = row_count;
  return v_updated = 1;
end;
$function$;

revoke all on function public.agendaflow_finish_push_notification(uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.agendaflow_finish_push_notification(uuid, text, text)
  to service_role;

commit;
