-- FM Digital Growth 0023: preserve historical services and validate
-- recurring weekly blocks for every appointment write path.

begin;

create or replace function public.agendaflow_validate_appointment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_timezone text;
  v_weekday smallint;
  v_open time;
  v_close time;
  v_duration integer;
  v_service_active boolean;
  v_same_service boolean := false;
  v_local_start time;
  v_local_end time;
begin
  if new.status = 'cancelled' then
    return new;
  end if;

  if new.ends_at <= new.starts_at then
    raise exception 'La hora de término debe ser posterior al inicio';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(new.business_id::text, 0));

  select b.timezone
    into v_timezone
    from public.businesses b
   where b.id = new.business_id;

  if not found then
    raise exception 'Negocio no encontrado';
  end if;

  if new.service_id is null and tg_op = 'INSERT' then
    raise exception 'Selecciona un servicio para crear la reserva';
  end if;

  if new.service_id is not null then
    select s.duration_minutes, s.active
      into v_duration, v_service_active
      from public.services s
     where s.id = new.service_id
       and s.business_id = new.business_id;

    if not found then
      raise exception 'Servicio no disponible';
    end if;

    if tg_op = 'UPDATE' then
      v_same_service := old.service_id is not distinct from new.service_id;
    end if;

    -- An inactive service can remain attached to an existing historical
    -- appointment, but cannot be selected for a new/different appointment.
    if not v_service_active and not v_same_service then
      raise exception 'Servicio no disponible';
    end if;

    if new.ends_at <> new.starts_at + make_interval(mins => v_duration) then
      raise exception 'La duración de la reserva no coincide con el servicio';
    end if;
  end if;

  v_weekday := extract(dow from new.starts_at at time zone v_timezone)::smallint;
  v_local_start := (new.starts_at at time zone v_timezone)::time;
  v_local_end := (new.ends_at at time zone v_timezone)::time;

  select h.opens_at, h.closes_at
    into v_open, v_close
    from public.working_hours h
   where h.business_id = new.business_id
     and h.weekday = v_weekday
     and h.enabled = true;

  if not found
     or v_local_start < v_open
     or v_local_end > v_close then
    raise exception 'Fuera del horario de atención';
  end if;

  if exists (
    select 1
      from public.blocked_times b
     where b.business_id = new.business_id
       and tstzrange(b.starts_at, b.ends_at, '[)') &&
           tstzrange(new.starts_at, new.ends_at, '[)')
  ) then
    raise exception 'Horario bloqueado';
  end if;

  if exists (
    select 1
      from public.weekly_blocked_times w
     where w.business_id = new.business_id
       and v_weekday = any(w.weekdays)
       and v_local_start < w.ends_at
       and v_local_end > w.starts_at
  ) then
    raise exception 'Horario bloqueado semanalmente';
  end if;

  if exists (
    select 1
      from public.appointments a
     where a.business_id = new.business_id
       and a.id is distinct from new.id
       and a.status <> 'cancelled'
       and tstzrange(a.starts_at, a.ends_at, '[)') &&
           tstzrange(new.starts_at, new.ends_at, '[)')
  ) then
    raise exception 'Horario ocupado';
  end if;

  return new;
end;
$$;

revoke all on function public.agendaflow_validate_appointment()
from public, anon, authenticated;

drop trigger if exists agendaflow_validate_appointment on public.appointments;
create trigger agendaflow_validate_appointment
before insert or update of business_id, starts_at, ends_at, status, service_id
on public.appointments
for each row execute function public.agendaflow_validate_appointment();

notify pgrst, 'reload schema';
commit;
