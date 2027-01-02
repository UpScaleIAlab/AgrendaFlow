'use client';

import { useEffect } from 'react';

/**
 * Register the root service worker early, without requesting notification
 * permission. This lets it cache the lightweight PWA launcher before users
 * reach the dashboard and keeps push notifications on the same registration.
 */
export function PwaServiceWorker() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    void navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(error => {
      console.warn('No se pudo registrar el service worker de FM Digital Growth.', error);
    });
  }, []);

  return null;
}
