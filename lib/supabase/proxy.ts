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
    return response;
  }

  const rememberSession = request.cookies.get(REMEMBER_COOKIE)?.value === '1';

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        // Keep the refreshed values available to Server Components in this request.
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });

        response = NextResponse.next({ request });

        // @supabase/ssr 0.7.0 resets cookie maxAge to its default before calling
        // setAll. Apply the user's preference at this final response boundary.
        cookiesToSet.forEach(({ name, value, options }) => {
          const cookieOptions = { ...options };

          if (!value) {
            cookieOptions.maxAge = 0;
          } else if (rememberSession) {
            cookieOptions.maxAge = REMEMBER_MAX_AGE;
          } else {
            delete cookieOptions.maxAge;
          }

          response.cookies.set(name, value, cookieOptions);
        });
      },
    },
  });

  // The Proxy refreshes tokens before Server Components read the session.
  await supabase.auth.getClaims();

  return response;
}
