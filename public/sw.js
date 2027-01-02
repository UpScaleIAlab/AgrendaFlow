/* FM Digital Growth service worker: push notifications + instant PWA launch shell. */
const APP_SHELL_CACHE = 'fmdg-pwa-shell-v3';
const APP_SHELL_FILES = ['/pwa-launch.html', '/pwa-launch.js'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(APP_SHELL_CACHE);
    // Do not block the service worker install if a CDN or connection hiccup
    // prevents one shell file from being cached. The network fallback remains.
    await Promise.all(APP_SHELL_FILES.map(async path => {
      try {
        await cache.add(path);
      } catch (error) {
        console.warn('No se pudo precargar el inicio del PWA:', path, error);
      }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith('fmdg-pwa-shell-') && key !== APP_SHELL_CACHE)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

// Only the tiny, non-sensitive launcher is cached. Dashboard HTML, customer
// data, appointments, and authenticated API responses are never cached.
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (!APP_SHELL_FILES.includes(url.pathname)) return;

  event.respondWith((async () => {
    const cache = await caches.open(APP_SHELL_CACHE);
    const cached = await cache.match(url.pathname);
    if (cached) return cached;

    const response = await fetch(request);
    if (response.ok) {
      await cache.put(url.pathname, response.clone());
    }
    return response;
  })());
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
        console.warn('No se pudo reutilizar la ventana de FM Digital Growth:', error);
      }
    }

    await self.clients.openWindow(target.href);
  })());
});
