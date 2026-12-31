-- PROPOSAL ONLY — do not apply until POST /api/booking/create is deployed to Production and verified.
-- The browser must no longer invoke the appointment-creation RPCs directly.
-- Public availability lookup remains granted to anon/authenticated.

begin;

revoke execute on function public.create_public_appointment(text, uuid, timestamp with time zone, text, text, text, text)
  from public, anon, authenticated;
revoke execute on function public.create_public_appointment(text, uuid, uuid, timestamp with time zone, text, text, text, text)
  from public, anon, authenticated;

revoke execute on function public.create_public_appointment_with_notification_token(text, uuid, timestamp with time zone, text, text, text, text)
  from public, anon, authenticated;
revoke execute on function public.create_public_appointment_with_notification_token(text, uuid, uuid, timestamp with time zone, text, text, text, text)
  from public, anon, authenticated;

grant execute on function public.create_public_appointment_with_notification_token(text, uuid, uuid, timestamp with time zone, text, text, text, text)
  to service_role;

commit;

-- Keep the public read-only availability RPC accessible:
-- public.get_public_booking_data(text) remains callable by anon/authenticated.
