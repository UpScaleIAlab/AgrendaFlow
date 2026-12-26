import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

const MP_API = 'https://api.mercadopago.com';
const MONTHLY_PRICE_CLP = 7990;

class MercadoPagoApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = 'MercadoPagoApiError';
  }
}

type MercadoPagoPreapproval = {
  id?: string;
  status?: string;
  init_point?: string;
};

async function mpRequest<T>(path: string, token: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${MP_API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
    cache: 'no-store',
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    console.error('Mercado Pago API request failed:', response.status, detail.slice(0, 1200));
    throw new MercadoPagoApiError(response.status, `Mercado Pago respondió con estado ${response.status}.`);
  }

  return response.json() as Promise<T>;
}

function safeCheckoutUrl(value?: string) {
  if (!value) return null;
  try {
    const parsed = new URL(value);
    const host = parsed.hostname.toLowerCase();
    const allowedHost =
      host === 'mercadopago.cl' ||
      host.endsWith('.mercadopago.cl') ||
      host === 'mercadopago.com' ||
      host.endsWith('.mercadopago.com') ||
      host === 'mercadopago.com.ar' ||
      host.endsWith('.mercadopago.com.ar');

    return parsed.protocol === 'https:' && allowedHost ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  // Browser-origin check protects this cookie-authenticated state-changing route
  // against cross-site request forgery. The external Mercado Pago webhook has
  // its own signature validation and is intentionally not subject to this check.
  const origin = request.headers.get('origin');
  try {
    if (!origin || new URL(origin).origin !== new URL(request.url).origin) {
      return NextResponse.json({ error: 'Solicitud no válida.' }, { status: 403 });
    }
  } catch {
    return NextResponse.json({ error: 'Solicitud no válida.' }, { status: 403 });
  }

  const token = process.env.MERCADOPAGO_ACCESS_TOKEN?.trim();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!token || !supabaseUrl || !serviceKey) {
    return NextResponse.json(
      { error: 'La integración de pagos aún no está configurada. Contacta a soporte.' },
      { status: 503 }
    );
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user || !user.email) {
    return NextResponse.json({ error: 'Inicia sesión para continuar.' }, { status: 401 });
  }

  const { data: business, error: businessError } = await supabase
    .from('businesses')
    .select('id,name,subscription_status,subscription_period_end,mp_preapproval_id')
    .eq('owner_id', user.id)
    .maybeSingle();

  if (businessError || !business) {
    return NextResponse.json({ error: 'No encontramos tu negocio.' }, { status: 404 });
  }

  if (business.subscription_status === 'internal') {
    return NextResponse.json({ error: 'Esta cuenta ya tiene acceso interno permanente.' }, { status: 409 });
  }

  if (
    (business.subscription_status === 'active' || business.subscription_status === 'cancelled') &&
    business.subscription_period_end &&
    new Date(business.subscription_period_end).getTime() > Date.now()
  ) {
    return NextResponse.json({ error: 'Tu suscripción ya está activa.' }, { status: 409 });
  }

  const admin = createSupabaseAdmin(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  let previousSubscriptionId: string | null = business.mp_preapproval_id || null;

  // Reuse an unfinished checkout instead of creating multiple recurring contracts.
  if (previousSubscriptionId) {
    try {
      const existing = await mpRequest<MercadoPagoPreapproval>(
        `/preapproval/${encodeURIComponent(previousSubscriptionId)}`,
        token
      );
      const existingUrl = safeCheckoutUrl(existing.init_point);

      if (existing.status === 'pending' && existingUrl) {
        return NextResponse.json({ checkoutUrl: existingUrl, reused: true });
      }

      if (existing.status === 'authorized') {
        return NextResponse.json(
          { error: 'Mercado Pago ya autorizó tu suscripción. Estamos esperando la confirmación del primer pago; vuelve a comprobar tu acceso en unos instantes.' },
          { status: 409 }
        );
      }

      if (existing.status !== 'cancelled' && existing.status !== 'paused') {
        return NextResponse.json(
          { error: 'Ya existe una solicitud de suscripción en curso. Contacta a soporte para evitar cobros duplicados.' },
          { status: 409 }
        );
      }
    } catch (error) {
      // Only replace a subscription that Mercado Pago explicitly says no longer
      // exists. Network/auth/server errors must never create a duplicate contract.
      if (!(error instanceof MercadoPagoApiError) || error.status !== 404) {
        return NextResponse.json(
          { error: 'No pudimos verificar tu suscripción anterior en Mercado Pago. No creamos otro cobro para evitar duplicados. Inténtalo nuevamente más tarde.' },
          { status: 502 }
        );
      }
    }
  }

  const requestOrigin = new URL(request.url).origin;
  const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const siteUrl = (
    process.env.VERCEL_ENV === 'production' && configuredSiteUrl
      ? configuredSiteUrl
      : requestOrigin
  ).replace(/\/$/, '');
  let created: MercadoPagoPreapproval;

  try {
    created = await mpRequest<MercadoPagoPreapproval>('/preapproval', token, {
      method: 'POST',
      headers: { 'X-Idempotency-Key': randomUUID() },
      body: JSON.stringify({
        reason: 'FM Digital Growth - Agenda online',
        external_reference: business.id,
        payer_email: user.email,
        back_url: `${siteUrl}/pago/resultado`,
        auto_recurring: {
          frequency: 1,
          frequency_type: 'months',
          transaction_amount: MONTHLY_PRICE_CLP,
          currency_id: 'CLP',
        },
        status: 'pending',
      }),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'No pudimos iniciar el checkout.' },
      { status: 502 }
    );
  }

  const subscriptionId = String(created.id || '');
  const checkoutUrl = safeCheckoutUrl(created.init_point);

  if (!subscriptionId || !checkoutUrl) {
    return NextResponse.json(
      { error: 'Mercado Pago no devolvió un enlace de pago válido. No se modificó tu suscripción.' },
      { status: 502 }
    );
  }

  let storeQuery = admin
    .from('businesses')
    .update({ mp_preapproval_id: subscriptionId })
    .eq('id', business.id);

  storeQuery = previousSubscriptionId
    ? storeQuery.eq('mp_preapproval_id', previousSubscriptionId)
    : storeQuery.is('mp_preapproval_id', null);

  const { data: storedBusiness, error: storeError } = await storeQuery
    .select('id')
    .maybeSingle();

  if (storeError || !storedBusiness) {
    // A payment webhook can be delivered before this request stores the ID.
    // Accept the race only when the exact newly created subscription is linked.
    const { data: linkedBusiness, error: linkedError } = await admin
      .from('businesses')
      .select('mp_preapproval_id')
      .eq('id', business.id)
      .maybeSingle();

    if (linkedError || linkedBusiness?.mp_preapproval_id !== subscriptionId) {
      // Do not leave an untracked recurring contract if another checkout won a race.
      await mpRequest(
        `/preapproval/${encodeURIComponent(subscriptionId)}`,
        token,
        { method: 'PUT', body: JSON.stringify({ status: 'cancelled' }) }
      ).catch((error) => console.error('Could not cancel an unlinked Mercado Pago subscription:', error));

      return NextResponse.json(
        { error: 'No pudimos asociar el checkout a tu negocio. No continúes con un enlace anterior; vuelve a intentarlo.' },
        { status: 409 }
      );
    }
  }

  return NextResponse.json({ checkoutUrl, reused: false });
}
