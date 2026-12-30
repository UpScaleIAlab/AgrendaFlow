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

Keep the private key in Vercel environment variables only. Do not commit it to Git.

## Database

Apply migration `20261230155500_booking_web_push_notifications.sql` after the current AgendaFlow schema baseline is present. It creates owner-scoped device subscriptions and server-only claim/finalize RPCs. It does not expose subscription endpoints or key material to anonymous users.

## How the owner enables it

1. Sign in to FM Digital Growth.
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
