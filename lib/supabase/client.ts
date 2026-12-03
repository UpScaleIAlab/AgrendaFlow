import { createBrowserClient } from '@supabase/ssr';

function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error('Configura NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY en .env.local.');
  }

  return { url, key };
}

export function createClient() {
  const { url, key } = getSupabaseConfig();
  return createBrowserClient(url, key);
}

/**
 * Cliente específico para iniciar sesión. Si el usuario marca "Mantener sesión
 * iniciada", la cookie tendrá una duración de 30 días. Si no, será una cookie
 * de sesión del navegador y desaparecerá al cerrar el navegador.
 *
 * isSingleton:false evita que la configuración de una sesión anterior
 * (o del cliente global) anule la elección realizada en el formulario.
 */
export function createAuthClient(rememberMe: boolean) {
  const { url, key } = getSupabaseConfig();

  return createBrowserClient(url, key, {
    isSingleton: false,
    cookieOptions: {
      maxAge: rememberMe ? 60 * 60 * 24 * 30 : undefined,
    },
  });
}
