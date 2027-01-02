import { randomBytes } from 'node:crypto';
import { NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/proxy';

function buildContentSecurityPolicy(nonce: string) {
  const developmentEval =
    process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : '';

  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${developmentEval}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://*.supabase.co https://images.unsplash.com https://plus.unsplash.com",
    "font-src 'self' data:",
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://o4512698522599424.ingest.us.sentry.io",
    "frame-src 'self' https://*.mercadopago.cl https://*.mercadopago.com",
    "form-action 'self' https://*.mercadopago.cl https://*.mercadopago.com",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "upgrade-insecure-requests",
  ].join('; ');
}

export async function proxy(request: NextRequest) {
  // A fresh cryptographically random nonce is generated for every request.
  // Next.js reads the request CSP during dynamic rendering and attaches the
  // nonce to its own framework scripts.
  const nonce = randomBytes(18).toString('base64');
  const csp = buildContentSecurityPolicy(nonce);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('Content-Security-Policy', csp);
  requestHeaders.set('x-nonce', nonce);

  const requestWithCsp = new NextRequest(request, {
    headers: requestHeaders,
  });

  const response = await updateSession(requestWithCsp);
  response.headers.set('Content-Security-Policy', csp);

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|pwa-launch\\.html$|pwa-launch\\.js$|sw\\.js$|manifest\\.webmanifest$|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};