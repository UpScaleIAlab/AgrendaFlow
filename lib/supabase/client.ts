import { createBrowserClient } from '@supabase/ssr';

const REMEMBER_COOKIE = 'fmdg-remember-session';
const REMEMBER_MAX_AGE = 60 * 60 * 24 * 30;

type BrowserCookieOptions = {
  domain?: string;
  expires?: Date | string;
  maxAge?: number;
  path?: string;
  sameSite?: boolean | 'lax' | 'strict' | 'none';
  secure?: boolean;
};

type BrowserCookie = {
  name: string;
  value: string;
  options?: BrowserCookieOptions;
};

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
  return document.cookie.split(';').some(cookie => cookie.trim() === REMEMBER_COOKIE + '=1');
}

function getBrowserCookies() {
  if (typeof document === 'undefined') return [];

  return document.cookie
    .split(';')
    .map(cookie => cookie.trim())
    .filter(Boolean)
    .map(cookie => {
      const separator = cookie.indexOf('=');
      const name = separator >= 0 ? cookie.slice(0, separator) : cookie;
      const rawValue = separator >= 0 ? cookie.slice(separator + 1) : '';
      let value = rawValue;

      try {
        value = decodeURIComponent(rawValue);
      } catch {
        // Keep the original cookie value if it is not URI-encoded.
      }

      return { name, value };
    });
}

/**
 * @supabase/ssr 0.7.0 deliberately resets browser cookie maxAge to its
 * default when it serializes auth cookies. Override that final serialization
 * here so "Mantener sesión iniciada" really writes a persistent cookie.
 */
function setBrowserCookies(cookies: BrowserCookie[]) {
  if (typeof document === 'undefined') return;

  const remember = shouldRememberSession();
  const secureContext = window.location.protocol === 'https:';

  cookies.forEach(({ name, value, options = {} }) => {
    const parts = [name + '=' + encodeURIComponent(value)];
    const path = options.path || '/';
    parts.push('Path=' + path);

    if (options.domain) parts.push('Domain=' + options.domain);

    if (value === '') {
      parts.push('Max-Age=0');
    } else if (remember) {
      parts.push('Max-Age=' + REMEMBER_MAX_AGE);
    } else if (typeof options.maxAge === 'number') {
      parts.push('Max-Age=' + Math.trunc(options.maxAge));
    }

    if (options.expires instanceof Date) {
      parts.push('Expires=' + options.expires.toUTCString());
    } else if (typeof options.expires === 'string') {
      parts.push('Expires=' + options.expires);
    }

    const sameSite = typeof options.sameSite === 'string'
      ? options.sameSite
      : 'lax';
    parts.push('SameSite=' + sameSite.charAt(0).toUpperCase() + sameSite.slice(1));

    if (options.secure || secureContext || sameSite === 'none') {
      parts.push('Secure');
    }

    document.cookie = parts.join('; ');
  });
}

export function createClient() {
  const { url, key } = getSupabaseConfig();

  return createBrowserClient(url, key, {
    cookies: {
      getAll: getBrowserCookies,
      setAll: setBrowserCookies,
    },
  });
}
