import { NextResponse } from 'next/server';
import { getPlatformAdminContext } from '@/lib/admin';

export const runtime = 'nodejs';

export async function PATCH(
  request: Request,
  contextParams: { params: Promise<{ id: string }> }
) {
  const context = await getPlatformAdminContext();
  if (!context.user || !context.admin) {
    return NextResponse.json({ error: context.error || 'No autorizado.' }, { status: 403 });
  }

  const { id } = await contextParams.params;
  const body = await request.json().catch(() => null);
  const action = body?.action === 'approve' ? 'approve' : body?.action === 'reject' ? 'reject' : null;
  const rejectionReason = String(body?.rejectionReason || '').trim();

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) || !action) {
    return NextResponse.json({ error: 'Solicitud o acción no válida.' }, { status: 400 });
  }
  if (action === 'reject' && !rejectionReason) {
    return NextResponse.json({ error: 'Indica el motivo del rechazo.' }, { status: 400 });
  }

  const { data, error } = await context.admin.rpc('platform_admin_review_manual_payment', {
    p_actor_id: context.user.id,
    p_request_id: id,
    p_action: action,
    p_rejection_reason: action === 'reject' ? rejectionReason : null,
  });

  if (error) {
    const status = error.code === '42501' ? 403 : error.message.includes('ya fue revisada') ? 409 : 400;
    return NextResponse.json({ error: error.message }, { status });
  }

  return NextResponse.json({ success: true, result: data });
}
