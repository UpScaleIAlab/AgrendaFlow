# Web Push notifications

FM Digital Growth uses the browser Push API and a Service Worker to notify the business owner when a new booking request is created.

## Environment variables

Generate a VAPID key pair with:

```bash
npx web-push generate-vapid-keys
```

Set these variables in Vercel:

- `NEXT_PUBLIC_VAPID_PUBLIC_KEY`: public application server key; exposed to the browser for PushManager.subscribe.
- `VAPID_PRIVATE_KEY`: private key; server-only encrypted secret. Never use a `NEXT_PUBLIC_` prefix.
- `VAPID_SUBJECT`: a valid mailto or HTTPS contact for the application operator.

The VAPID public key, server-only private key, contact subject, and Supabase service-role credential are configured for both Preview and Production in Vercel. Keep private credentials in Vercel environment variables only. Never commit them to Git or expose them to the browser.

## Database

Migration `20261230174159_booking_web_push_notifications.sql` is registered in AgendaFlow's Supabase migration history and has already been applied to the shared Supabase database. Its repository filename is aligned with the recorded migration version. Do not reapply it manually.

It creates owner-scoped device subscriptions and server-only claim/finalize RPCs. RLS limits subscription management to the authenticated business owner; the server RPCs are executable only by `service_role`.

## How the owner enables it

1. Sign in to FM Digital Growth Preview.
2. Open the bell-shaped Notifications panel.
3. Choose **Activar notificaciones** and accept the browser permission.
4. Repeat on each device/browser where the owner wants to receive alerts.

On iPhone/iPad, add FM Digital Growth to the Home Screen first and open it from the installed icon before enabling Web Push.

## Delivery

When the public booking flow saves a pending appointment, it uses the single-use notification token to call the server-side push endpoint before the optional WhatsApp attempt. The server claims the notification atomically and sends to all active devices registered for that business. A failed push never rolls back the reservation.

The existing in-app bell and Supabase Realtime remain as a fallback while the dashboard is open.

## Verification checklist

- Test one browser/device after permission is granted.
- Close the app/tab and create a booking from a separate browser/device.
- Confirm the operating-system notification appears and opens the matching appointment.
- Repeat on iOS after installing the Home Screen web app.
- Revoke one device subscription and confirm only that device stops receiving push.
- Test a business with no push subscribers; the booking must still save normally.

A preview booking test uses the shared AgendaFlow database and creates a real appointment row. Use a slot you can cancel or remove after the test.
