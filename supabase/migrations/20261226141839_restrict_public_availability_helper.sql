-- FMDG 0034: keep the professional availability helper private.
-- Public booking clients must use get_public_booking_data(slug).
begin;
revoke all on function public.agendaflow_public_professional_availability(uuid, uuid)
  from public, anon, authenticated;
notify pgrst, 'reload schema';
commit;
