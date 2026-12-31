import { createHmac, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';

const MP_API = 'https://api.mercadopago.com';

type MercadoPagoPayment = {
  id?: string | number;
  status?: string;
  date_approved?: string;
  preapproval_id?: string | number;
  metadata?: { preapproval_id?: string | number };
};

type MercadoPagoAuthorizedPayment = {
  id?: string | number;
  preapproval_id?: string | number;
  status?: string;
  payment_id?: string | number;
  payment?: { id?: string | number; status?: string };
};

type MercadoPagoSubscription = {
  id?: string | number;
  external_reference?: string;
  status?: string;
  auto_recurring?: { next_payment_date?: string };
};

type LinkedBusiness = {
  id: string;
  mp_preapproval_id: string | null;
  mp_last_payment_id: string | null;
  subscription_status: string;
  subscription_period_end: string | null;
};

function validSignature(signature: string | null, requestId: string | null, dataId: string, secret: string) {
  if (!signature || !requestId || !dataId) return false;

  const parts = Object.fromEntries(
    signature.split(',').map((part) => {
      const [key, value] = part.trim().split('=');
      return [key, value];
    })
  );

  if (!parts.ts || !parts.v1) return false;

  const manifest = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${parts.ts};`;
  const expected = createHmac('sha256', secret).update(manifest).digest();

  let received: Buffer;
  try {
    received = Buffer.from(parts.v1, 'hex');
  } catch {
    return false;
  }

  return expected.length === received.length && timingSafeEqual(expected, received);
}

async function getMpResource<T>(path: string, token: string): Promise<T> {
  const response = await fetch(`${MP_API}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`Mercado Pago resource returned ${response.status}`);
  }

  return response.json() as Promise<T>;
}

async function findBusiness(
  admin: any,
  subscriptionId: string,
  externalReference?: string
): Promise<LinkedBusiness | null> {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(externalReference || '');

  if (isUuid && externalReference) {
    const { data, error } = await admin
      .from('businesses')
      .select('id,mp_preapproval_id,mp_last_payment_id,subscription_status,subscription_period_end')
      .eq('id', externalReference)
      .maybeSingle();

    if (error) throw error;

    if (data) {
      if (data.mp_preapproval_id && data.mp_preapproval_id !== subscriptionId) {
        return null;
      }
      return data as LinkedBusiness;
    }
  }

  const { data, error } = await admin
    .from('businesses')
    .select('id,mp_preapproval_id,mp_last_payment_id,subscription_status,subscription_period_end')
    .eq('mp_preapproval_id', subscriptionId)
    .maybeSingle();

  if (error) throw error;
  return (data as LinkedBusiness | null) || null;
}

async function linkSubscription(
  admin: any,
  business: LinkedBusiness,
  subscription: MercadoPagoSubscription,
  subscriptionId: string
) {
  if (
    business.subscription_status === 'internal' ||
    (business.mp_preapproval_id && business.mp_preapproval_id !== subscriptionId)
  ) {
    return business;
  }

  const status = subscription.status;

  if (status === 'cancelled') {
    const hasPaidAccess =
      business.subscription_status === 'active' &&
      !!business.subscription_period_end &&
      new Date(business.subscription_period_end).getTime() > Date.now();

    const { error } = await admin
      .from('businesses')
      .update({
        mp_preapproval_id: subscriptionId,
        subscription_status: hasPaidAccess ? 'active' : 'cancelled',
        subscription_period_end: hasPaidAccess ? business.subscription_period_end : null,
      })
      .eq('id', business.id);

    if (error) throw error;
  } else if (status === 'paused' || status === 'past_due') {
    // Keep access until the end of a period that has already been paid.
    const hasPaidAccess =
      business.subscription_status === 'active' &&
      !!business.subscription_period_end &&
      new Date(business.subscription_period_end).getTime() > Date.now();

    const { error } = await admin
      .from('businesses')
      .update({
        mp_preapproval_id: subscriptionId,
        subscription_status: hasPaidAccess ? 'active' : 'past_due',
        subscription_period_end: hasPaidAccess ? business.subscription_period_end : null,
      })
      .eq('id', business.id);

    if (error) throw error;
  } else if (!business.mp_preapproval_id) {
    const { error } = await admin
      .from('businesses')
      .update({ mp_preapproval_id: subscriptionId })
      .eq('id', business.id);

    if (error) throw error;
  }

  // "authorized" means a payment method is attached. It is not proof that
  // the first payment was approved, so it never activates access by itself.
  return business;
}

async function processApprovedPayment(
  admin: any,
  token: string,
  subscriptionId: string,
  payment: MercadoPagoPayment
) {
  const paymentId = String(payment.id || '');
  if (!paymentId || payment.status !== 'approved') return;

  const subscription = await getMpResource<MercadoPagoSubscription>(
    `/preapproval/${encodeURIComponent(subscriptionId)}`,
    token
  );

  const linkedBusiness = await findBusiness(
    admin,
    subscriptionId,
    subscription.external_reference
  );

  if (!linkedBusiness || linkedBusiness.subscription_status === 'internal') return;

  const nextPaymentDate = subscription.auto_recurring?.next_payment_date;
  let periodEnd = nextPaymentDate ? new Date(nextPaymentDate) : new Date(NaN);

  if (!Number.isFinite(periodEnd.getTime()) || periodEnd.getTime() <= Date.now()) {
    periodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  }

  const { error } = await admin.rpc('agendaflow_apply_confirmed_subscription_payment', {
    p_business_id: linkedBusiness.id,
    p_subscription_id: subscriptionId,
    p_payment_id: paymentId,
    p_period_end: periodEnd.toISOString(),
  });

  if (error) throw error;
}

async function processSubscriptionStatus(
  admin: any,
  token: string,
  subscriptionId: string
) {
  const subscription = await getMpResource<MercadoPagoSubscription>(
    `/preapproval/${encodeURIComponent(subscriptionId)}`,
    token
  );

  const business = await findBusiness(admin, subscriptionId, subscription.external_reference);
  if (!business) return;

  await linkSubscription(admin, business, subscription, subscriptionId);
}

async function getPaymentForAuthorizedInvoice(
  token: string,
  authorizedPayment: MercadoPagoAuthorizedPayment
) {
  const paymentId = String(
    authorizedPayment.payment?.id ||
    authorizedPayment.payment_id ||
    ''
  );

  if (!paymentId) return null;

  return getMpResource<MercadoPagoPayment>(
    `/v1/payments/${encodeURIComponent(paymentId)}`,
    token
  );
}

export async function POST(request: Request) {
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!token || !secret || !supabaseUrl || !serviceKey) {
    console.error('Mercado Pago webhook environment variables are missing.');
    return NextResponse.json({ error: 'Webhook not configured' }, { status: 500 });
  }

  const url = new URL(request.url);
  const dataId = (url.searchParams.get('data.id') || url.searchParams.get('id') || '').trim();
  const requestId = request.headers.get('x-request-id');

  if (!validSignature(request.headers.get('x-signature'), requestId, dataId, secret)) {
    return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const topic = String(url.searchParams.get('type') || url.searchParams.get('topic') || body.type || '');
  if (!dataId) return NextResponse.json({ received: true });

  const admin: any = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  try {
    if (topic === 'subscription_preapproval' || topic === 'preapproval') {
      await processSubscriptionStatus(admin, token, dataId);
      return NextResponse.json({ received: true });
    }

    if (topic === 'subscription_authorized_payment') {
      const authorizedPayment = await getMpResource<MercadoPagoAuthorizedPayment>(
        `/authorized_payments/${encodeURIComponent(dataId)}`,
        token
      );

      const subscriptionId = String(authorizedPayment.preapproval_id || '');
      if (!subscriptionId) return NextResponse.json({ received: true });

      const payment = await getPaymentForAuthorizedInvoice(token, authorizedPayment);
      if (payment?.status === 'approved') {
        await processApprovedPayment(admin, token, subscriptionId, payment);
      }

      return NextResponse.json({ received: true });
    }

    if (topic === 'payment') {
      const payment = await getMpResource<MercadoPagoPayment>(
        `/v1/payments/${encodeURIComponent(dataId)}`,
        token
      );

      if (payment.status !== 'approved') return NextResponse.json({ received: true });

      let subscriptionId = String(
        payment.preapproval_id ||
        payment.metadata?.preapproval_id ||
        ''
      );

      if (!subscriptionId) {
        const search = await getMpResource<{
          results?: MercadoPagoAuthorizedPayment[];
        }>(
          `/authorized_payments/search?payment_id=${encodeURIComponent(dataId)}&limit=1`,
          token
        );

        subscriptionId = String(search.results?.[0]?.preapproval_id || '');
      }

      if (subscriptionId) {
        await processApprovedPayment(admin, token, subscriptionId, payment);
      }

      return NextResponse.json({ received: true });
    }

    // Ignore unrelated Mercado Pago event types.
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('Mercado Pago webhook processing failed:', error);
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 });
  }
}
