import { NextResponse } from 'next/server';
import { getPlatformAdminContext } from '@/lib/admin';

export const runtime = 'nodejs';

export async function POST(
  _request: Request,
  contextParams: { params: Promise<{ id: string }> }
) {
  const context = await getPlatformAdminContext();
  if (!context.user || !context.admin) {
    return NextResponse.json(
      { error: context.error || 'No autorizado.' },
      { status: 403 }
    );
  }

  const { id } = await contextParams.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return NextResponse.json({ error: 'Identificador de negocio no válido.' }, { status: 400 });
  }

  const { data, error } = await context.admin.rpc('platform_admin_activate_business_premium', {
    p_actor_id: context.user.id,
    p_business_id: id,
  });

  if (error) {
    console.error('Manual Premium activation failed:', error);
    const status = error.code === '42501' ? 403 : error.message.includes('no requiere') ? 409 : 400;
    return NextResponse.json({ error: error.message }, { status });
  }

  return NextResponse.json({ success: true, result: data });
}
