/* FM Digital Growth web-push service worker. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', event => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }

  const title = data.title || 'Nueva reserva pendiente';
  const options = {
    body: data.body || 'Tienes una nueva solicitud. Revisa y confirma desde tu agenda.',
    icon: '/notification-icon.svg',
    badge: '/notification-badge.svg',
    tag: data.tag || 'fmdg-notification',
    renotify: Boolean(data.tag),
    lang: 'es-CL',
    dir: 'ltr',
    timestamp: Number.isFinite(data.timestamp) ? data.timestamp : Date.now(),
    vibrate: [120, 60, 120],
    actions: [{ action: 'view-booking', title: 'Revisar reserva' }],
    data: { url: typeof data.url === 'string' ? data.url : '/dashboard' },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const rawUrl = event.notification.data && event.notification.data.url;
  let target = new URL('/dashboard', self.location.origin);
  try {
    const candidate = new URL(rawUrl || '/dashboard', self.location.origin);
    if (candidate.origin === self.location.origin) target = candidate;
  } catch {}

  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if ('focus' in client) {
        if ('navigate' in client) await client.navigate(target.href);
        return client.focus();
      }
    }
    return self.clients.openWindow(target.href);
  })());
});
