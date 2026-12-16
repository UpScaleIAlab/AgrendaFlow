import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

const REMEMBER_COOKIE = 'fmdg-remember-session';
const REMEMBER_MAX_AGE = 60 * 60 * 24 * 30;

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    // Do not break public pages when Supabase environment variables are absent.
    return response;
  }

  const rememberSession = request.cookies.get(REMEMBER_COOKIE)?.value === '1';

  const supabase = createServerClient(url, key, {
    cookieOptions: rememberSession ? { maxAge: REMEMBER_MAX_AGE } : {},
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });

        response = NextResponse.next({ request });

        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  // Refresh the access token when necessary and persist the updated cookie.
  // In @supabase/ssr 0.7.0, setAll receives only the cookie array.
  await supabase.auth.getClaims();

  return response;
}
