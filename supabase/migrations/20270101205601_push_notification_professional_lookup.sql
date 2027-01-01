-- Push delivery reads the professional link through a server-only RPC.
-- Do not grant service_role broad SELECT access to public.appointments.
begin;

drop function public.agendaflow_claim_push_notification(uuid, text);

create function public.agendaflow_claim_push_notification(
  p_appointment_id uuid,
  p_notification_token text
)
returns table (
  notification_id uuid,
  business_id uuid,
  customer_name text,
  service_name text,
  starts_at timestamptz,
  professional_id uuid,
  subscriptions jsonb
)
language plpgsql
security definer
set search_path = pg_catalog, public, extensions
as $function$
declare
  v_notice public.appointment_notifications%rowtype;
  v_subscriptions jsonb;
  v_professional_id uuid;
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

  select a.professional_id into v_professional_id
  from public.appointments a
  where a.id = v_notice.appointment_id
    and a.business_id = v_notice.business_id;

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
    v_professional_id,
    v_subscriptions;
end;
$function$;

revoke all on function public.agendaflow_claim_push_notification(uuid, text)
  from public, anon, authenticated;
grant execute on function public.agendaflow_claim_push_notification(uuid, text)
  to service_role;

commit;
