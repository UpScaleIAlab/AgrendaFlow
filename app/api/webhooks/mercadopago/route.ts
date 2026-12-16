import { createHmac, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';

const MP_API = 'https://api.mercadopago.com';

type MercadoPagoSubscription = {
  id?: string | number;
  external_reference?: string;
  status?: string;
  auto_recurring?: { next_payment_date?: string };
};

type MercadoPagoAuthorizedPayment = {
  preapproval_id?: string | number;
  status?: string;
  payment?: { id?: string | number; status?: string };
};

type MercadoPagoPayment = {
  id?: string | number;
  preapproval_id?: string | number;
  status?: string;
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

async function getMpResource(path: string, token: string) {
  const response = await fetch(`${MP_API}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (!response.ok) throw new Error(`Mercado Pago resource returned ${response.status}`);
  return response.json();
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

  try {
    let subscription: MercadoPagoSubscription;
    let verifiedPayment = false;

    if (topic === 'subscription_authorized_payment') {
      const authorizedPayment = await getMpResource(
        `/authorized_payments/${encodeURIComponent(dataId)}`,
        token
      ) as MercadoPagoAuthorizedPayment;

      if (!authorizedPayment.preapproval_id) return NextResponse.json({ received: true });

      // "processed" describes the invoice, not necessarily a successful payment.
      // Verify the associated payment resource and reward only on status=approved.
      if (authorizedPayment.payment?.id) {
        const payment = await getMpResource(
          `/v1/payments/${encodeURIComponent(String(authorizedPayment.payment.id))}`,
          token
        ) as MercadoPagoPayment;
        verifiedPayment = payment.status === 'approved';
      }

      subscription = await getMpResource(
        `/preapproval/${encodeURIComponent(String(authorizedPayment.preapproval_id))}`,
        token
      ) as MercadoPagoSubscription;

      if (verifiedPayment) {
        subscription.status = 'authorized';
      } else if (
        authorizedPayment.status === 'cancelled' ||
        authorizedPayment.payment?.status === 'rejected'
      ) {
        subscription.status = 'past_due';
      }
    } else if (topic === 'payment') {
      const payment = await getMpResource(
        `/v1/payments/${encodeURIComponent(dataId)}`,
        token
      ) as MercadoPagoPayment;

      if (payment.status !== 'approved' || !payment.preapproval_id) {
        return NextResponse.json({ received: true });
      }

      verifiedPayment = true;
      subscription = await getMpResource(
        `/preapproval/${encodeURIComponent(String(payment.preapproval_id))}`,
        token
      ) as MercadoPagoSubscription;
      subscription.status = 'authorized';
    } else if (topic === 'subscription_preapproval' || topic === 'preapproval') {
      subscription = await getMpResource(
        `/preapproval/${encodeURIComponent(dataId)}`,
        token
      ) as MercadoPagoSubscription;
    } else {
      return NextResponse.json({ received: true });
    }

    const externalBusinessId = String(subscription.external_reference || '').trim();
    const subscriptionId = String(subscription.id || '').trim();
    if (!subscriptionId) return NextResponse.json({ received: true });

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    let linkedBusiness: {
      id: string;
      mp_preapproval_id: string | null;
      subscription_status: string;
    } | null = null;

    // external_reference must be a UUID belonging to the business. If older
    // subscriptions lack it, fall back to the preapproval ID already stored.
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(externalBusinessId)) {
      const { data, error } = await admin
        .from('businesses')
        .select('id,mp_preapproval_id,subscription_status')
        .eq('id', externalBusinessId)
        .maybeSingle();
      if (error) throw error;
      linkedBusiness = data;
    }

    if (!linkedBusiness) {
      const { data, error } = await admin
        .from('businesses')
        .select('id,mp_preapproval_id,subscription_status')
        .eq('mp_preapproval_id', subscriptionId)
        .maybeSingle();
      if (error) throw error;
      linkedBusiness = data;
    }

    if (!linkedBusiness) return NextResponse.json({ received: true });

    const status = subscription.status;
    let subscriptionStatus: 'active' | 'past_due' | 'cancelled' | null = null;
    if (status === 'authorized') subscriptionStatus = 'active';
    else if (status === 'cancelled') subscriptionStatus = 'cancelled';
    else if (status === 'paused' || status === 'past_due') subscriptionStatus = 'past_due';

    if (
      subscriptionStatus &&
      linkedBusiness.subscription_status !== 'internal' &&
      (!linkedBusiness.mp_preapproval_id || linkedBusiness.mp_preapproval_id === subscriptionId)
    ) {
      const nextPayment = subscription.auto_recurring?.next_payment_date;
      const periodEnd = subscriptionStatus === 'active'
        ? (nextPayment && new Date(nextPayment) > new Date()
          ? new Date(nextPayment).toISOString()
          : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString())
        : null;

      const { error } = await admin
        .from('businesses')
        .update({
          subscription_status: subscriptionStatus,
          subscription_period_end: periodEnd,
          mp_preapproval_id: subscriptionId,
        })
        .eq('id', linkedBusiness.id);

      if (error) throw error;
    }

    if (verifiedPayment && linkedBusiness.subscription_status !== 'internal') {
      const { error } = await admin.rpc('agendaflow_confirm_referral_first_payment', {
        p_referred_business_id: linkedBusiness.id,
      });
      if (error) throw error;
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('Mercado Pago webhook processing failed:', error);
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 });
  }
}
