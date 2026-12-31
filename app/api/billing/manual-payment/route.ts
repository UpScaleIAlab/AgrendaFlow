import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import { verifyTurnstile } from '@/lib/turnstile/server';
import { createClient as createServerClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

const BUCKET = 'manual-payment-proofs';
const MAX_FILE_SIZE = 4 * 1024 * 1024;
const MAX_REQUEST_SIZE = 4.4 * 1024 * 1024;

function matchesImageSignature(bytes: Buffer, mime: string) {
  if (mime === 'image/jpeg') return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mime === 'image/png') return bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]));
  if (mime === 'image/webp') return bytes.length >= 12 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
  return false;
}
const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const PRICING = {
  monthly: { amount: 7990, label: 'Mensual' },
  annual: { amount: 90000, label: 'Anual' },
} as const;

function safeMercadoPagoSubscriptionUrl(value?: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    const allowedHost =
      host === 'mercadopago.cl' || host.endsWith('.mercadopago.cl') ||
      host === 'mercadopago.com' || host.endsWith('.mercadopago.com') ||
      host === 'mercadopago.com.ar' || host.endsWith('.mercadopago.com.ar') ||
      host === 'mpago.li';
    return url.protocol === 'https:' && allowedHost ? url.toString() : null;
  } catch {
    return null;
  }
}

function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) throw new Error('La configuración de almacenamiento no está disponible.');
  return createSupabaseAdmin(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

async function getCurrentBusiness() {
  const session = await createServerClient();
  const { data: { user }, error: authError } = await session.auth.getUser();
  if (authError || !user) return { error: 'Inicia sesión para continuar.', status: 401 as const };

  const admin = createAdminClient();
  const { data: business, error } = await admin
    .from('businesses')
    .select('id,name,subscription_status,subscription_period_end')
    .eq('owner_id', user.id)
    .maybeSingle();

  if (error || !business) return { error: 'No encontramos tu negocio.', status: 404 as const };
  return { user, business, admin };
}

export async function GET() {
  try {
    const context = await getCurrentBusiness();
    if ('error' in context) return NextResponse.json({ error: context.error }, { status: context.status });

    const [{ data: settings, error: settingsError }, { data: requests, error: requestError }] = await Promise.all([
      context.admin
        .from('platform_settings')
        .select('mercadopago_subscription_url,mercadopago_annual_subscription_url')
        .eq('id', 1)
        .maybeSingle(),
      context.admin
        .from('manual_payment_requests')
        .select('id,status,amount_clp,plan_period,currency_code,created_at,reviewed_at,admin_note,approved_period_end')
        .eq('business_id', context.business.id)
        .order('created_at', { ascending: false })
        .limit(5),
    ]);

    if (settingsError || requestError) {
      console.error('Manual payment GET query failed:', { settingsError, requestError });
      return NextResponse.json({ error: 'No pudimos consultar el estado de tu solicitud.' }, { status: 500 });
    }

    const latestRequest = requests?.[0] || null;
    const periodEnd = context.business.subscription_period_end
      ? new Date(context.business.subscription_period_end).getTime()
      : 0;
    const premiumActive = context.business.subscription_status === 'internal' ||
      (context.business.subscription_status === 'active' && periodEnd > Date.now());

    return NextResponse.json({
      // Database settings take precedence; the existing production environment
      // variable remains a fallback so the previously configured monthly link
      // is reused without copying it into source code.
      subscriptionUrl: safeMercadoPagoSubscriptionUrl(
        settings?.mercadopago_subscription_url || process.env.MERCADOPAGO_SUBSCRIPTION_URL
      ),
      annualSubscriptionUrl: safeMercadoPagoSubscriptionUrl(
        settings?.mercadopago_annual_subscription_url || process.env.MERCADOPAGO_ANNUAL_SUBSCRIPTION_URL
      ),
      latestRequest,
      requests: requests || [],
      premiumActive,
      planStatus: context.business.subscription_status,
    });
  } catch (error) {
    console.error('Manual payment status lookup failed:', error);
    return NextResponse.json({ error: 'No pudimos cargar las opciones de Premium.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get('content-length') || 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_SIZE) {
    return NextResponse.json({ error: 'El envío supera el límite permitido. Adjunta una captura de hasta 4 MB.' }, { status: 413 });
  }

  let admin: ReturnType<typeof createAdminClient> | null = null;
  let uploadedPath: string | null = null;

  try {
    const context = await getCurrentBusiness();
    if ('error' in context) return NextResponse.json({ error: context.error }, { status: context.status });
    admin = context.admin;

    if (context.business.subscription_status === 'internal') {
      return NextResponse.json({ error: 'Esta cuenta tiene acceso interno permanente.' }, { status: 409 });
    }

    const periodEnd = context.business.subscription_period_end
      ? new Date(context.business.subscription_period_end).getTime()
      : 0;
    if (context.business.subscription_status === 'active' && periodEnd > Date.now()) {
      return NextResponse.json({ error: 'Tu cuenta ya tiene Premium vigente.' }, { status: 409 });
    }

    const formData = await request.formData();
    const captchaToken = String(formData.get('captchaToken') || '') || null;
    const captcha = await verifyTurnstile(captchaToken, request);
    if (!captcha.valid) {
      return NextResponse.json({ error: captcha.reason === 'not_configured' ? 'La verificación antispam todavía no está configurada.' : 'Completa nuevamente la verificación de seguridad.' }, { status: captcha.reason === 'not_configured' ? 503 : 400 });
    }

    const planPeriod = String(formData.get('planPeriod') || 'monthly');
    if (planPeriod !== 'monthly' && planPeriod !== 'annual') {
      return NextResponse.json({ error: 'Selecciona un plan mensual o anual.' }, { status: 400 });
    }

    const pricing = PRICING[planPeriod];
    const { data: settings, error: settingsError } = await admin
      .from('platform_settings')
      .select('mercadopago_subscription_url,mercadopago_annual_subscription_url')
      .eq('id', 1)
      .maybeSingle();

    if (settingsError) {
      console.error('Manual payment settings lookup failed:', settingsError);
      return NextResponse.json({ error: 'No pudimos consultar los enlaces de pago.' }, { status: 500 });
    }

    const selectedSubscriptionUrl = safeMercadoPagoSubscriptionUrl(
      planPeriod === 'annual'
        ? settings?.mercadopago_annual_subscription_url || process.env.MERCADOPAGO_ANNUAL_SUBSCRIPTION_URL
        : settings?.mercadopago_subscription_url || process.env.MERCADOPAGO_SUBSCRIPTION_URL
    );

    if (!selectedSubscriptionUrl) {
      return NextResponse.json({
        error: planPeriod === 'annual'
          ? 'El enlace del plan anual todavía no está configurado. Contacta a soporte.'
          : 'El enlace del plan mensual todavía no está configurado. Contacta a soporte.',
      }, { status: 503 });
    }

    const { data: pending, error: pendingError } = await admin
      .from('manual_payment_requests')
      .select('id')
      .eq('business_id', context.business.id)
      .eq('status', 'pending')
      .maybeSingle();

    if (pendingError) return NextResponse.json({ error: 'No pudimos comprobar tus solicitudes anteriores.' }, { status: 500 });
    if (pending) return NextResponse.json({ error: 'Ya tienes un comprobante pendiente de revisión.' }, { status: 409 });

    const proof = formData.get('proof');
    const paymentReference = String(formData.get('paymentReference') || '').trim().slice(0, 120);
    const customerNote = String(formData.get('customerNote') || '').trim().slice(0, 500);

    if (!(proof instanceof File)) {
      return NextResponse.json({ error: 'Adjunta la captura del comprobante de pago.' }, { status: 400 });
    }
    const extension = EXTENSIONS[proof.type];
    if (!extension) {
      return NextResponse.json({ error: 'El comprobante debe ser JPG, PNG o WEBP.' }, { status: 400 });
    }
    if (proof.size <= 0 || proof.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: 'La imagen debe pesar como máximo 5 MB.' }, { status: 400 });
    }

    const requestId = randomUUID();
    uploadedPath = `${context.business.id}/${requestId}.${extension}`;
    const bytes = Buffer.from(await proof.arrayBuffer());
    if (!matchesImageSignature(bytes, proof.type)) {
      uploadedPath = null;
      return NextResponse.json({ error: 'El archivo no coincide con el formato de imagen declarado.' }, { status: 400 });
    }
    const { error: uploadError } = await admin.storage.from(BUCKET).upload(uploadedPath, bytes, {
      contentType: proof.type,
      cacheControl: '3600',
      upsert: false,
    });

    if (uploadError) {
      console.error('Payment proof upload failed:', uploadError);
      uploadedPath = null;
      return NextResponse.json({ error: 'No pudimos guardar el comprobante. Intenta nuevamente.' }, { status: 500 });
    }

    const { data: created, error: insertError } = await admin
      .from('manual_payment_requests')
      .insert({
        id: requestId,
        business_id: context.business.id,
        owner_id: context.user.id,
        amount_clp: pricing.amount,
        plan_period: planPeriod,
        currency_code: 'CLP',
        payment_method: 'mercadopago_link',
        proof_bucket: BUCKET,
        proof_path: uploadedPath,
        payment_reference: paymentReference || null,
        customer_note: customerNote || null,
      })
      .select('id,status,amount_clp,plan_period,created_at')
      .single();

    if (insertError || !created) {
      await admin.storage.from(BUCKET).remove([uploadedPath]);
      uploadedPath = null;
      if (insertError?.code === '23505') {
        return NextResponse.json({ error: 'Ya existe un comprobante pendiente de revisión.' }, { status: 409 });
      }
      console.error('Payment request insert failed:', insertError);
      return NextResponse.json({ error: 'No pudimos registrar tu comprobante.' }, { status: 500 });
    }

    return NextResponse.json({ request: created }, { status: 201 });
  } catch (error) {
    if (admin && uploadedPath) await admin.storage.from(BUCKET).remove([uploadedPath]).catch(() => undefined);
    console.error('Manual premium request failed:', error);
    return NextResponse.json({ error: 'No pudimos enviar tu comprobante. Intenta nuevamente.' }, { status: 500 });
  }
}
