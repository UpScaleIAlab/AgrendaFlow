import { createBrowserClient } from '@supabase/ssr';

const REMEMBER_COOKIE = 'fmdg-remember-session';
const REMEMBER_MAX_AGE = 60 * 60 * 24 * 30;

function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error('Configura NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY en .env.local.');
  }

  return { url, key };
}

function shouldRememberSession() {
  if (typeof document === 'undefined') return false;

  return document.cookie
    .split(';')
    .some(cookie => cookie.trim() === REMEMBER_COOKIE + '=1');
}

export function createClient() {
  const { url, key } = getSupabaseConfig();

  return createBrowserClient(url, key, {
    cookieOptions: shouldRememberSession()
      ? { maxAge: REMEMBER_MAX_AGE }
      : {},
  });
}

/**
 * Dedicated login client: applies the selected cookie lifetime at sign-in.
 * The same preference is recorded in a non-sensitive cookie so the Next.js
 * Proxy can preserve the lifetime when Supabase refreshes the access token.
 */
export function createAuthClient(rememberMe: boolean) {
  const { url, key } = getSupabaseConfig();

  return createBrowserClient(url, key, {
    isSingleton: false,
    cookieOptions: rememberMe
      ? { maxAge: REMEMBER_MAX_AGE }
      : {},
  });
}
