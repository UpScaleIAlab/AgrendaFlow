-- AgendaFlow 0020: preserve historical services while allowing existing bookings to be edited.
-- A service referenced by a reservation is paused (active=false), never hard-deleted.
-- Existing reservations may keep their original inactive service; new bookings still require active services.

create or replace function public.agendaflow_validate_appointment()
returns trigger
language plpgsql
security definer
set search_path=public
as $$
declare
  v_timezone text;
  v_weekday smallint;
  v_open time;
  v_close time;
  v_duration integer;
  v_service_active boolean;
  v_existing_same_service boolean := false;
begin
  if new.status='cancelled' then
    return new;
  end if;
  if new.ends_at<=new.starts_at then
    raise exception 'La hora de término debe ser posterior al inicio';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(new.business_id::text,0));

  select timezone into v_timezone from public.businesses where id=new.business_id;
  if not found then raise exception 'Negocio no encontrado'; end if;

  if new.service_id is not null then
    select duration_minutes,active into v_duration,v_service_active
    from public.services
    where id=new.service_id and business_id=new.business_id;
    if not found then raise exception 'Servicio no disponible'; end if;

    if tg_op='UPDATE' then
      v_existing_same_service := old.service_id is not distinct from new.service_id;
    end if;
    if not v_service_active and not v_existing_same_service then
      raise exception 'Servicio no disponible';
    end if;
    if new.ends_at<>new.starts_at+make_interval(mins=>v_duration) then
      raise exception 'La duración de la reserva no coincide con el servicio';
    end if;
  end if;

  v_weekday:=extract(dow from new.starts_at at time zone v_timezone)::smallint;
  select opens_at,closes_at into v_open,v_close
  from public.working_hours
  where business_id=new.business_id and weekday=v_weekday and enabled=true;
  if not found
    or (new.starts_at at time zone v_timezone)::time<v_open
    or (new.ends_at at time zone v_timezone)::time>v_close then
    raise exception 'Fuera del horario de atención';
  end if;

  if exists(
    select 1 from public.blocked_times b
    where b.business_id=new.business_id
      and tstzrange(b.starts_at,b.ends_at,'[)') && tstzrange(new.starts_at,new.ends_at,'[)')
  ) then raise exception 'Horario bloqueado'; end if;

  if exists(
    select 1 from public.appointments a
    where a.business_id=new.business_id
      and a.id is distinct from new.id
      and a.status<>'cancelled'
      and tstzrange(a.starts_at,a.ends_at,'[)') && tstzrange(new.starts_at,new.ends_at,'[)')
  ) then raise exception 'Horario ocupado'; end if;

  return new;
end;
$$;

revoke all on function public.agendaflow_validate_appointment() from public;

notify pgrst,'reload schema';
