import { NextResponse } from 'next/server';
import { getPlatformAdminContext } from '@/lib/platform-admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const context = await getPlatformAdminContext();
    if (!context) {
      return NextResponse.json({ error: 'No autorizado.' }, { status: 403 });
    }

    const { data, error } = await context.adminClient
      .from('businesses')
      .select(
        'id,name,slug,sector,owner_id,subscription_status,trial_started_at,trial_ends_at,subscription_period_end,created_at,customers(count),appointments(count)'
      )
      .order('created_at', { ascending: false })
      .limit(500);

    if (error) throw error;

    const businesses = (data || []).map((business: any) => ({
      id: business.id,
      name: business.name,
      slug: business.slug,
      sector: business.sector,
      ownerId: business.owner_id,
      subscriptionStatus: business.subscription_status,
      trialStartedAt: business.trial_started_at,
      trialEndsAt: business.trial_ends_at,
      subscriptionPeriodEnd: business.subscription_period_end,
      createdAt: business.created_at,
      customersCount: Number(business.customers?.[0]?.count ?? 0),
      appointmentsCount: Number(business.appointments?.[0]?.count ?? 0),
    }));

    return NextResponse.json({ businesses });
  } catch (error) {
    console.error('Platform admin business listing failed:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'No se pudieron cargar los negocios.' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const requestOrigin = request.headers.get('origin');
    if (requestOrigin && requestOrigin !== new URL(request.url).origin) {
      return NextResponse.json({ error: 'Origen no permitido.' }, { status: 403 });
    }

    const context = await getPlatformAdminContext();
    if (!context) {
      return NextResponse.json({ error: 'No autorizado.' }, { status: 403 });
    }

    const body = await request.json().catch(() => null);
    const businessId = typeof body?.businessId === 'string' ? body.businessId : '';
    const action = body?.action;

    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(businessId)) {
      return NextResponse.json({ error: 'Identificador de negocio no válido.' }, { status: 400 });
    }

    const allowedActions = [
      'make_internal',
      'activate_30_days',
      'reset_trial_15_days',
      'pause',
    ] as const;

    if (!allowedActions.includes(action)) {
      return NextResponse.json({ error: 'Acción administrativa no válida.' }, { status: 400 });
    }

    const { data, error } = await context.adminClient.rpc('platform_admin_update_business_access', {
      p_actor_id: context.user.id,
      p_business_id: businessId,
      p_action: action,
    });

    if (error) {
      const status = error.code === '42501' ? 403 : error.message.includes('no encontrado') ? 404 : 400;
      return NextResponse.json({ error: error.message }, { status });
    }

    return NextResponse.json({ result: data });
  } catch (error) {
    console.error('Platform admin business update failed:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'No se pudo actualizar el negocio.' },
      { status: 500 }
    );
  }
}
