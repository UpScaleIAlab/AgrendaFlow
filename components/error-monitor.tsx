'use client';

import { useEffect } from 'react';
import { captureFmdgError } from '@/lib/monitoring/sentry-envelope';

function routeCategory(pathname: string) {
  if (pathname.startsWith('/reservar/') || pathname.startsWith('/reservas/')) return '/reservar/[slug]';
  if (pathname.startsWith('/dashboard')) return '/dashboard';
  if (pathname.startsWith('/api/')) return '/api/[route]';
  return pathname === '/' ? '/' : pathname.split('/').slice(0, 3).join('/');
}

export function ErrorMonitor() {
  useEffect(() => {
    const onError = (event: ErrorEvent) => {
      const error = event.error;
      void captureFmdgError({
        errorType: error instanceof Error ? error.name : 'BrowserError',
        route: routeCategory(window.location.pathname),
        runtime: 'browser',
        stack: error instanceof Error ? error.stack : undefined,
      });
    };
    const onRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      void captureFmdgError({
        errorType: reason instanceof Error ? reason.name : 'UnhandledRejection',
        route: routeCategory(window.location.pathname),
        runtime: 'browser',
        stack: reason instanceof Error ? reason.stack : undefined,
      });
    };

    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);

  return null;
}
