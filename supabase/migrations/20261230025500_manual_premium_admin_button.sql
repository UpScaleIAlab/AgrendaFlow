-- Manual Premium activation directly from the platform admin Businesses tab.
begin;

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
      'manual_premium_rejected',
      'manual_premium_activated'
    ]::text[])
  );

create or replace function public.platform_admin_activate_business_premium(
  p_actor_id uuid,
  p_business_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_business public.businesses%rowtype;
  v_period_start timestamptz;
  v_period_end timestamptz;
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

  select * into v_business
  from public.businesses
  where id = p_business_id
  for update;

  if not found then raise exception 'Negocio no encontrado'; end if;
  if v_business.subscription_status = 'internal' then
    raise exception 'La cuenta interna no requiere activación Premium';
  end if;

  v_period_start := greatest(coalesce(v_business.subscription_period_end, now()), now());
  v_period_end := v_period_start + interval '30 days';

  update public.businesses
     set subscription_status = 'active',
         subscription_period_end = v_period_end
   where id = p_business_id;

  insert into public.platform_admin_audit_log (
    actor_user_id, business_id, action, previous_status, new_status
  )
  values (
    p_actor_id, p_business_id, 'manual_premium_activated',
    v_business.subscription_status, 'active'
  );

  return jsonb_build_object(
    'business_id', p_business_id,
    'previous_status', v_business.subscription_status,
    'new_status', 'active',
    'period_start', v_period_start,
    'period_end', v_period_end,
    'days_granted', 30
  );
end;
$function$;

revoke all on function public.platform_admin_activate_business_premium(uuid,uuid)
  from public, anon, authenticated;
grant execute on function public.platform_admin_activate_business_premium(uuid,uuid)
  to service_role;

commit;
