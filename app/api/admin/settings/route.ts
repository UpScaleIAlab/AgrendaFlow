import { NextResponse } from 'next/server';
import { getPlatformAdminContext } from '@/lib/admin';

export const runtime = 'nodejs';

function validateMercadoPagoUrl(value: string) {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    const allowed = host === 'mercadopago.cl' || host.endsWith('.mercadopago.cl') ||
      host === 'mercadopago.com' || host.endsWith('.mercadopago.com') ||
      host === 'mercadopago.com.ar' || host.endsWith('.mercadopago.com.ar') ||
      host === 'mpago.li';
    return url.protocol === 'https:' && allowed ? url.toString() : null;
  } catch {
    return null;
  }
}

export async function PUT(request: Request) {
  const context = await getPlatformAdminContext();
  if (!context.user || !context.admin) {
    return NextResponse.json({ error: context.error || 'No autorizado.' }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const monthlyRaw = String(body?.mercadopagoSubscriptionUrl || '').trim();
  const annualRaw = String(body?.mercadopagoAnnualSubscriptionUrl || '').trim();
  const monthlyUrl = monthlyRaw ? validateMercadoPagoUrl(monthlyRaw) : null;
  const annualUrl = annualRaw ? validateMercadoPagoUrl(annualRaw) : null;

  if (monthlyRaw && !monthlyUrl) {
    return NextResponse.json({ error: 'El enlace mensual debe ser una URL HTTPS válida de Mercado Pago Chile.' }, { status: 400 });
  }
  if (annualRaw && !annualUrl) {
    return NextResponse.json({ error: 'El enlace anual debe ser una URL HTTPS válida de Mercado Pago Chile.' }, { status: 400 });
  }

  const { error } = await context.admin
    .from('platform_settings')
    .upsert({
      id: 1,
      mercadopago_subscription_url: monthlyUrl,
      mercadopago_annual_subscription_url: annualUrl,
      updated_by: context.user.id,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'id' });

  if (error) {
    console.error('Admin payment links update failed:', error);
    return NextResponse.json({ error: 'No pudimos guardar los enlaces de suscripción.' }, { status: 500 });
  }

  return NextResponse.json({
    success: true,
    mercadopagoSubscriptionUrl: monthlyUrl,
    mercadopagoAnnualSubscriptionUrl: annualUrl,
  });
}
