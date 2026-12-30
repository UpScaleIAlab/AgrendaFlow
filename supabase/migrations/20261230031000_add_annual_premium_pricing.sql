-- Add monthly and annual subscription links and apply the selected term after manual review.
begin;

alter table public.platform_settings
  add column if not exists mercadopago_annual_subscription_url text;

alter table public.manual_payment_requests
  add column if not exists plan_period text not null default 'monthly';

alter table public.manual_payment_requests
  drop constraint if exists manual_payment_requests_amount_clp_check;

alter table public.manual_payment_requests
  drop constraint if exists manual_payment_requests_plan_period_check;

alter table public.manual_payment_requests
  add constraint manual_payment_requests_plan_period_check
  check (plan_period in ('monthly','annual'));

alter table public.manual_payment_requests
  add constraint manual_payment_requests_amount_clp_check
  check (
    (plan_period = 'monthly' and amount_clp = 7990)
    or (plan_period = 'annual' and amount_clp = 90000)
  );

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
  v_period interval;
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
    v_period := case when v_request.plan_period = 'annual'
                     then interval '1 year'
                     else interval '30 days'
                end;
    v_period_start := greatest(coalesce(v_business.subscription_period_end, now()), now());
    v_period_end := v_period_start + v_period;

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
    'plan_period', v_request.plan_period,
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

commit;
