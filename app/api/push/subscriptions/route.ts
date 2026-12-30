import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

type SubscriptionPayload = {
  endpoint?: unknown;
  keys?: { p256dh?: unknown; auth?: unknown };
};

function validSubscription(value: unknown): value is SubscriptionPayload {
  if (!value || typeof value !== 'object') return false;
  const subscription = value as SubscriptionPayload;
  if (typeof subscription.endpoint !== 'string' || subscription.endpoint.length > 4096) return false;
  try {
    if (new URL(subscription.endpoint).protocol !== 'https:') return false;
  } catch {
    return false;
  }
  return typeof subscription.keys?.p256dh === 'string'
    && subscription.keys.p256dh.length >= 20
    && subscription.keys.p256dh.length <= 200
    && typeof subscription.keys?.auth === 'string'
    && subscription.keys.auth.length >= 8
    && subscription.keys.auth.length <= 100;
}

async function getOwnerContext() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { error: 'Inicia sesión para activar las notificaciones.', status: 401 as const };

  const { data: business, error: businessError } = await supabase
    .from('businesses')
    .select('id')
    .eq('owner_id', user.id)
    .maybeSingle();

  if (businessError || !business) {
    return { error: 'No encontramos un negocio asociado a tu cuenta.', status: 403 as const };
  }
  return { supabase, user, business };
}

export async function POST(request: Request) {
  const context = await getOwnerContext();
  if ('error' in context) return NextResponse.json({ error: context.error }, { status: context.status });

  const body = await request.json().catch(() => null);
  if (!validSubscription(body?.subscription)) {
    return NextResponse.json({ error: 'La suscripción del navegador no es válida.' }, { status: 400 });
  }

  const subscription = body.subscription;
  const { error } = await context.supabase
    .from('push_subscriptions')
    .upsert({
      business_id: context.business.id,
      user_id: context.user.id,
      endpoint: subscription.endpoint as string,
      p256dh: subscription.keys!.p256dh as string,
      auth_key: subscription.keys!.auth as string,
      user_agent: request.headers.get('user-agent')?.slice(0, 500) || null,
      updated_at: new Date().toISOString(),
      last_used_at: new Date().toISOString(),
    }, { onConflict: 'business_id,user_id,endpoint' });

  if (error) {
    console.error('Push subscription save failed:', error.message);
    return NextResponse.json({ error: 'No pudimos guardar la suscripción de este dispositivo.' }, { status: 500 });
  }
  return NextResponse.json({ success: true });
}

export async function DELETE(request: Request) {
  const context = await getOwnerContext();
  if ('error' in context) return NextResponse.json({ error: context.error }, { status: context.status });

  const body = await request.json().catch(() => null);
  const endpoint = typeof body?.endpoint === 'string' ? body.endpoint : '';
  if (!endpoint || endpoint.length > 4096 || !endpoint.startsWith('https://')) {
    return NextResponse.json({ error: 'El dispositivo indicado no es válido.' }, { status: 400 });
  }

  const { error } = await context.supabase
    .from('push_subscriptions')
    .delete()
    .eq('business_id', context.business.id)
    .eq('user_id', context.user.id)
    .eq('endpoint', endpoint);

  if (error) {
    console.error('Push subscription removal failed:', error.message);
    return NextResponse.json({ error: 'No pudimos desactivar este dispositivo.' }, { status: 500 });
  }
  return NextResponse.json({ success: true });
}
