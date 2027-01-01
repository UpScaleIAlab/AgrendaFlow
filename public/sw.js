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

  const tag = typeof data.tag === 'string' && data.tag
    ? data.tag
    : 'fmdg-notification';

  const options = {
    body: data.body || 'Tienes una nueva solicitud. Revisa y confirma desde tu agenda.',
    icon: '/notification-icon.svg',
    badge: '/notification-badge.svg',
    tag,
    renotify: true,
    requireInteraction: true,
    lang: 'es-CL',
    dir: 'ltr',
    timestamp: Number.isFinite(data.timestamp) ? data.timestamp : Date.now(),
    vibrate: [160, 80, 160],
    actions: [{ action: 'open-agenda', title: 'Abrir agenda' }],
    data: {
      url: typeof data.url === 'string' ? data.url : '/dashboard',
    },
  };

  event.waitUntil(self.registration.showNotification(
    data.title || 'Nueva reserva pendiente',
    options,
  ));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();

  const rawUrl = event.notification.data && event.notification.data.url;
  let target = new URL('/dashboard', self.location.origin);

  try {
    const candidate = new URL(rawUrl || '/dashboard', self.location.origin);
    if (candidate.origin === self.location.origin) target = candidate;
  } catch {
    // Keep the safe dashboard fallback.
  }

  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({
      type: 'window',
      includeUncontrolled: true,
    });

    const existing = windows.find(client => {
      try {
        return new URL(client.url).origin === self.location.origin;
      } catch {
        return false;
      }
    });

    if (existing) {
      try {
        const navigated = 'navigate' in existing
          ? await existing.navigate(target.href)
          : existing;
        const activeClient = navigated || existing;
        await activeClient.focus();
        return;
      } catch (error) {
        // If navigation/focus fails, open a fresh agenda window below.
        console.warn('No se pudo reutilizar la ventana de FM Digital Growth:', error);
      }
    }

    await self.clients.openWindow(target.href);
  })());
});
