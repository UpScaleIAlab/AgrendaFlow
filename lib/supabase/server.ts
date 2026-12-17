import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

const REMEMBER_COOKIE = 'fmdg-remember-session';
const REMEMBER_MAX_AGE = 60 * 60 * 24 * 30;

export async function createClient() {
  const cookieStore = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const rememberSession = cookieStore.get(REMEMBER_COOKIE)?.value === '1';

  if (!url || !key) {
    throw new Error('Faltan NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY');
  }

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            const nextOptions = { ...options };

            if (!value) {
              nextOptions.maxAge = 0;
            } else if (rememberSession) {
              nextOptions.maxAge = REMEMBER_MAX_AGE;
            } else {
              delete nextOptions.maxAge;
            }

            cookieStore.set(name, value, nextOptions);
          });
        } catch {
          // Server Components cannot write cookies; the Next.js Proxy refreshes them.
        }
      },
    },
  });
}
