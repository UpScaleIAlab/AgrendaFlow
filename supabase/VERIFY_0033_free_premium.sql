-- Read-only structural verification for FMDG migration 0033.
-- Run after 0033 has been applied to the target Supabase project. This script is read-only.
-- This file performs no INSERT, UPDATE, DELETE, DDL, or migration-history changes.

do $verify$
declare
  v_definition text;
begin
  if not exists (
    select 1 from information_schema.columns
     where table_schema='public' and table_name='businesses'
       and column_name='free_service_limit'
  ) then
    raise exception 'FAIL: businesses.free_service_limit no existe';
  end if;

  if not exists (
    select 1 from pg_catalog.pg_attrdef d
    join pg_catalog.pg_attribute a on a.attrelid=d.adrelid and a.attnum=d.adnum
    where d.adrelid='public.businesses'::regclass
      and a.attname='subscription_status'
      and pg_catalog.pg_get_expr(d.adbin,d.adrelid) in ('free', '''free''::text')
  ) then
    raise exception 'FAIL: subscription_status no tiene default Free';
  end if;

  if exists (select 1 from public.businesses where subscription_status='trial') then
    raise exception 'FAIL: quedan negocios en estado trial';
  end if;

  if exists (
    select 1
      from public.businesses b
     where b.free_service_limit < 3
        or b.free_service_limit < (
          select count(*)::integer from public.services s
           where s.business_id=b.id and s.active=true
        )
  ) then
    raise exception 'FAIL: el límite Free es menor que los servicios activos existentes';
  end if;

  if exists (
    select 1 from public.appointments where professional_id is null
  ) or exists (
    select 1 from public.working_hours where professional_id is null
  ) or exists (
    select 1 from public.blocked_times where professional_id is null
  ) or exists (
    select 1 from public.weekly_blocked_times where professional_id is null
  ) then
    raise exception 'FAIL: hay registros operativos sin profesional asignado';
  end if;

  if exists (
    select 1 from public.professionals p
    where p.is_default=true
    group by p.business_id having count(*) > 1
  ) then
    raise exception 'FAIL: hay más de un profesional predeterminado por negocio';
  end if;

  v_definition := pg_catalog.pg_get_functiondef(
    'public.handle_new_agendaflow_user()'::regprocedure
  );
  if pg_catalog.strpos(v_definition, 'business_referrals')=0
     or pg_catalog.strpos(v_definition, 'referral_code')=0
     or pg_catalog.strpos(v_definition, 'free')=0 then
    raise exception 'FAIL: el trigger de alta Free perdió el registro de referidos';
  end if;

  if (pg_catalog.pg_get_functiondef(
    'public.create_public_appointment(text,uuid,timestamp with time zone,text,text,text,text)'::regprocedure
  ) not ilike '%v_professional_id%') then
    raise exception 'FAIL: el RPC público antiguo no reenvía al calendario predeterminado';
  end if;

  if not has_function_privilege(
    'anon',
    'public.create_public_appointment(text,uuid,timestamp with time zone,text,text,text,text)',
    'EXECUTE'
  ) then
    raise exception 'FAIL: anon no tiene EXECUTE en el RPC público compatible';
  end if;

  if not has_function_privilege(
    'anon',
    'public.create_public_appointment(text,uuid,uuid,timestamp with time zone,text,text,text,text)',
    'EXECUTE'
  ) then
    raise exception 'FAIL: anon no tiene EXECUTE en el RPC público por profesional';
  end if;

  if has_function_privilege(
    'authenticated',
    'public.platform_admin_update_business_access(uuid,uuid,text)',
    'EXECUTE'
  ) then
    raise exception 'FAIL: la función administrativa quedó expuesta a authenticated';
  end if;

  if not has_function_privilege(
    'service_role',
    'public.platform_admin_update_business_access(uuid,uuid,text)',
    'EXECUTE'
  ) then
    raise exception 'FAIL: service_role perdió EXECUTE en la función administrativa';
  end if;

  if to_regprocedure('public.agendaflow_confirm_referral_first_payment(uuid)') is null
     or to_regprocedure('public.agendaflow_apply_confirmed_subscription_payment(uuid,text,text,timestamp with time zone)') is null
     or to_regclass('public.account_deletion_jobs') is null then
    raise exception 'FAIL: falta una pieza del flujo de referidos, pagos o eliminación de cuenta';
  end if;


  if has_function_privilege(
    'anon',
    'public.agendaflow_public_professional_availability(uuid,uuid)',
    'EXECUTE'
  ) or has_function_privilege(
    'authenticated',
    'public.agendaflow_public_professional_availability(uuid,uuid)',
    'EXECUTE'
  ) then
    raise exception 'FAIL: la función auxiliar de disponibilidad quedó expuesta directamente';
  end if;

  if not exists (
    select 1 from pg_catalog.pg_policies
     where schemaname='public' and tablename='businesses'
       and policyname='af_business_owner_insert_free'
       and cmd='INSERT'
  ) then
    raise exception 'FAIL: falta la política INSERT para negocios Free';
  end if;

  if not exists (
    select 1 from pg_catalog.pg_trigger
     where tgrelid='public.businesses'::regclass
       and tgname='agendaflow_protect_free_service_limit'
       and not tgisinternal
  ) then
    raise exception 'FAIL: falta la protección de free_service_limit';
  end if;

  raise notice 'PASS: estructura base, Free-first, grandfathering, referidos, RPC compatible, pagos y eliminación verificados.';
end;
$verify$;

-- Summary for human review.
select subscription_status, count(*) as businesses
  from public.businesses
 group by subscription_status
 order by subscription_status;

select b.id,
       b.subscription_status,
       b.free_service_limit,
       count(s.id) filter (where s.active=true) as active_services
  from public.businesses b
  left join public.services s on s.business_id=b.id
 group by b.id, b.subscription_status, b.free_service_limit
 order by b.created_at;

select count(*) as appointments_without_professional
  from public.appointments
 where professional_id is null;
