-- 0031: safely scope Preview trial-notification runs to one explicitly selected test business.
-- Production continues using agendaflow_claim_due_trial_notifications().
begin;

create or replace function public.agendaflow_claim_due_trial_notifications_for_business(
  p_business_id uuid,
  p_now timestamptz default pg_catalog.now(),
  p_limit integer default 2
)
returns table (
  notification_id uuid,
  business_id uuid,
  notification_type text,
  recipient_email text,
  business_name text,
  trial_ends_at timestamptz
)
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $function$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Operación reservada al servidor de notificaciones'
      using errcode = '42501';
  end if;

  if p_business_id is null or p_now is null then
    raise exception 'El negocio y la fecha de ejecución son obligatorios';
  end if;

  insert into public.business_trial_notifications (
    business_id, notification_type
  )
  select b.id, due.notification_type
  from public.businesses b
  cross join lateral (
    select 'last_day'::text as notification_type
     where b.trial_ends_at > p_now
       and b.trial_ends_at <= p_now + interval '24 hours'
    union all
    select 'expired'::text as notification_type
     where b.trial_ends_at <= p_now
       and b.trial_ends_at > p_now - interval '1 hour'
  ) due
  where b.id = p_business_id
    and b.subscription_status = 'trial'
    and b.trial_ends_at is not null
  on conflict (business_id, notification_type) do nothing;

  update public.business_trial_notifications n
     set status = 'skipped',
         last_error_code = 'trial_notice_window_closed_or_ineligible',
         updated_at = p_now
    from public.businesses b
   where b.id = n.business_id
     and b.id = p_business_id
     and (
       n.status in ('pending', 'failed')
       or (
         n.status = 'processing'
         and n.updated_at < p_now - interval '30 minutes'
       )
     )
     and (
       b.subscription_status <> 'trial'
       or (n.notification_type = 'last_day' and b.trial_ends_at <= p_now)
       or (
         n.notification_type = 'expired'
         and b.trial_ends_at <= p_now - interval '1 hour'
       )
     );

  return query
  with candidates as (
    select n.id
      from public.business_trial_notifications n
      join public.businesses b on b.id = n.business_id
     where n.business_id = p_business_id
       and n.attempts < 5
       and (
         n.status in ('pending', 'failed')
         or (
           n.status = 'processing'
           and n.updated_at < p_now - interval '30 minutes'
         )
       )
       and b.subscription_status = 'trial'
       and (
         (
           n.notification_type = 'last_day'
           and b.trial_ends_at > p_now
           and b.trial_ends_at <= p_now + interval '24 hours'
         )
         or (
           n.notification_type = 'expired'
           and b.trial_ends_at <= p_now
           and b.trial_ends_at > p_now - interval '1 hour'
           and n.created_at > p_now - interval '1 hour'
         )
       )
     order by n.created_at asc
     limit greatest(1, least(coalesce(p_limit, 2), 2))
     for update of n skip locked
  ),
  claimed as (
    update public.business_trial_notifications n
       set status = 'processing',
           attempts = n.attempts + 1,
           last_error_code = null,
           updated_at = p_now
      from candidates c
     where n.id = c.id
    returning n.id, n.business_id, n.notification_type
  )
  select
    c.id,
    c.business_id,
    c.notification_type,
    u.email::text,
    b.name::text,
    b.trial_ends_at
  from claimed c
  join public.businesses b on b.id = c.business_id
  left join auth.users u on u.id = b.owner_id;
end;
$function$;

revoke all on function public.agendaflow_claim_due_trial_notifications_for_business(
  uuid, timestamptz, integer
) from public, anon, authenticated;

grant execute on function public.agendaflow_claim_due_trial_notifications_for_business(
  uuid, timestamptz, integer
) to service_role;

notify pgrst, 'reload schema';
commit;
