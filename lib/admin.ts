import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import { createClient as createServerClient } from '@/lib/supabase/server';

export async function getPlatformAdminMembership() {
  const sessionClient = await createServerClient();
  const { data: { user }, error: authError } = await sessionClient.auth.getUser();

  if (authError || !user) {
    return { user: null, isAdmin: false, error: 'Debes iniciar sesión.' };
  }

  // This query uses the signed-in user's JWT. The platform_admins_read_own
  // policy exposes only the caller's own membership row.
  const { data: membership, error: membershipError } = await sessionClient
    .from('platform_admins')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle();

  if (membershipError) {
    console.error('Platform admin membership lookup failed:', membershipError);
    return { user, isAdmin: false, error: 'No pudimos verificar tus permisos administrativos.' };
  }

  return { user, isAdmin: Boolean(membership), error: null };
}

export async function getPlatformAdminContext() {
  const membership = await getPlatformAdminMembership();

  if (!membership.user || !membership.isAdmin) {
    return { user: null, admin: null, error: membership.error || 'No tienes permisos de administrador de plataforma.' };
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    return { user: membership.user, admin: null, error: 'Falta configurar SUPABASE_SERVICE_ROLE_KEY en Vercel Preview.' };
  }

  const admin = createSupabaseAdmin(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  return { user: membership.user, admin, error: null };
}
