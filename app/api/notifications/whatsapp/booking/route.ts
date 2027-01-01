import { createHash, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';

export const runtime = 'nodejs';

type NotificationAuthorization = {
  business_id: string;
  whatsapp_status: 'pending' | 'processing' | 'sent' | 'failed';
  whatsapp_notification_token_hash: string | null;
  whatsapp_notification_token_expires_at: string | null;
  whatsapp_attempt_count: number;
};

type ClaimedBookingNotification = {
  id: string;
  business_id: string;
  customer_name: string;
  customer_phone: string;
  service_name: string;
  starts_at: string;
  whatsapp_attempt_count: number;
};

type BusinessNotificationSettings = {
  name: string;
  sector: string;
  whatsapp_notification_phone: string | null;
  whatsapp_notifications_enabled: boolean;
};

function formatDateTime(value: string) {
  const date = new Date(value);
  return {
    date: new Intl.DateTimeFormat('es-CL', {
      timeZone: 'America/Santiago',
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date),
    time: new Intl.DateTimeFormat('es-CL', {
      timeZone: 'America/Santiago',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(date),
  };
}

function validNotificationToken(token: unknown): token is string {
  return typeof token === 'string' && /^[0-9a-f]{64}$/.test(token);
}

function tokenMatches(token: string, storedHash: string | null) {
  if (!storedHash || !/^[0-9a-f]{64}$/.test(storedHash)) return false;

  const received = createHash('sha256').update(token, 'utf8').digest();
  const expected = Buffer.from(storedHash, 'hex');

  return received.length === expected.length && timingSafeEqual(received, expected);
}

export async function POST(request: Request) {
  const origin = request.headers.get('origin');
  try {
    if (!origin || new URL(origin).origin !== new URL(request.url).origin) {
      return NextResponse.json({ error: 'Solicitud no válida.' }, { status: 403 });
    }
  } catch {
    return NextResponse.json({ error: 'Solicitud no válida.' }, { status: 403 });
  }

  const payload = await request.json().catch(() => ({}));
  const appointmentId = String(payload.appointmentId || '');
  const notificationToken = payload.notificationToken;

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(appointmentId)
      || !validNotificationToken(notificationToken)) {
    return NextResponse.json({ error: 'Autorización de notificación no válida.' }, { status: 401 });
  }

  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const templateName = process.env.WHATSAPP_BOOKING_TEMPLATE_NAME?.trim();
  const graphVersion = process.env.WHATSAPP_GRAPH_API_VERSION?.trim() || 'v27.0';
  const languageCode = process.env.WHATSAPP_BOOKING_TEMPLATE_LANGUAGE?.trim() || 'es_CL';
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  // A reservation remains successful even when WhatsApp is not configured.
  if (!token || !phoneNumberId || !templateName || !supabaseUrl || !serviceKey) {
    return NextResponse.json({ sent: false, reason: 'not_configured' }, { status: 202 });
  }

  if (!/^v\d+\.\d+$/.test(graphVersion)) {
    return NextResponse.json({ error: 'Versión de Graph API no válida.' }, { status: 503 });
  }

  const admin = createSupabaseAdmin(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  let claimedNotificationId: string | null = null;

  try {
    // The appointment UUID alone is not authorization. The secret token is
    // created by the booking RPC, and only its digest is persisted in Supabase.
    const { data: authorization, error: lookupError } = await admin
      .from('appointment_notifications')
      .select('business_id,whatsapp_status,whatsapp_notification_token_hash,whatsapp_notification_token_expires_at,whatsapp_attempt_count')
      .eq('appointment_id', appointmentId)
      .maybeSingle();

    if (lookupError) throw lookupError;
    if (!authorization) return NextResponse.json({ sent: false }, { status: 404 });

    const auth = authorization as NotificationAuthorization;
    if (!tokenMatches(notificationToken, auth.whatsapp_notification_token_hash)) {
      return NextResponse.json({ error: 'Autorización de notificación no válida.' }, { status: 401 });
    }

    const tokenExpiry = auth.whatsapp_notification_token_expires_at
      ? new Date(auth.whatsapp_notification_token_expires_at).getTime()
      : 0;

    if (!Number.isFinite(tokenExpiry) || tokenExpiry <= Date.now() || auth.whatsapp_attempt_count >= 3) {
      return NextResponse.json({ sent: false, reason: 'expired_or_max_attempts' }, { status: 202 });
    }

    const { data: business, error: businessError } = await admin
      .from('businesses')
      .select('name,sector,whatsapp_notification_phone,whatsapp_notifications_enabled')
      .eq('id', auth.business_id)
      .maybeSingle();

    if (businessError) throw businessError;
    const settings = business as BusinessNotificationSettings | null;

    if (settings?.sector === 'health') {
      return NextResponse.json({ sent: false, reason: 'health_sector_privacy' }, { status: 202 });
    }

    if (!settings?.whatsapp_notifications_enabled || !settings.whatsapp_notification_phone) {
      return NextResponse.json({ sent: false, reason: 'disabled' }, { status: 202 });
    }

    const recipient = settings.whatsapp_notification_phone.replace(/\D/g, '');
    if (!/^[1-9][0-9]{7,14}$/.test(recipient)) {
      return NextResponse.json({ sent: false, reason: 'invalid_recipient' }, { status: 422 });
    }

    // Atomic database claim: only one caller can claim a pending notice. A
    // failed attempt is retryable after 1 minute, and a crashed processing
    // lease is reclaimable after 5 minutes. The database caps attempts at 3.
    const { data: claimedData, error: claimError } = await admin.rpc(
      'agendaflow_claim_whatsapp_notification',
      {
        p_appointment_id: appointmentId,
        p_notification_token: notificationToken,
      }
    );

    if (claimError) throw claimError;
    const notice = claimedData as ClaimedBookingNotification | null;

    if (!notice?.id) {
      return NextResponse.json({ sent: false, reason: 'already_claimed_or_not_retryable' }, { status: 202 });
    }

    claimedNotificationId = notice.id;

    const { date, time } = formatDateTime(notice.starts_at);
    const parameters = [
      settings.name,
      notice.customer_name,
      notice.service_name,
      date,
      time,
      notice.customer_phone,
    ];

    const response = await fetch(
      `https://graph.facebook.com/${graphVersion}/${encodeURIComponent(phoneNumberId)}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: recipient,
          type: 'template',
          template: {
            name: templateName,
            language: { code: languageCode },
            components: [{
              type: 'body',
              parameters: parameters.map(text => ({ type: 'text', text })),
            }],
          },
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(15_000),
      }
    );

    const responseBody = await response.json().catch(() => ({}));
    if (!response.ok) {
      const errorCode = String(responseBody?.error?.code || response.status);
      const { error: statusError } = await admin
        .from('appointment_notifications')
        .update({ whatsapp_status: 'failed', whatsapp_error_code: errorCode })
        .eq('id', notice.id)
        .eq('whatsapp_status', 'processing');

      if (statusError) throw statusError;

      claimedNotificationId = null;
      console.error('WhatsApp Cloud API send failed:', response.status, JSON.stringify(responseBody).slice(0, 1200));
      return NextResponse.json({ sent: false, reason: 'provider_error' }, { status: 502 });
    }

    const messageId = String(responseBody?.messages?.[0]?.id || '');
    const { data: completed, error: updateError } = await admin
      .from('appointment_notifications')
      .update({
        whatsapp_status: 'sent',
        whatsapp_message_id: messageId || null,
        whatsapp_sent_at: new Date().toISOString(),
        whatsapp_error_code: null,
        whatsapp_notification_token_hash: null,
        whatsapp_notification_token_expires_at: null,
      })
      .eq('id', notice.id)
      .eq('whatsapp_status', 'processing')
      .select('id')
      .maybeSingle();

    if (updateError) throw updateError;
    if (!completed) throw new Error('La notificación dejó de estar en estado processing antes de confirmar el envío.');

    claimedNotificationId = null;
    return NextResponse.json({ sent: true });
  } catch (error) {
    if (claimedNotificationId) {
      const { error: recoveryError } = await admin
        .from('appointment_notifications')
        .update({
          whatsapp_status: 'failed',
          whatsapp_error_code: 'internal_error',
        })
        .eq('id', claimedNotificationId)
        .eq('whatsapp_status', 'processing');

      if (recoveryError) {
        console.error('WhatsApp notification recovery state failed:', recoveryError.message);
      }
    }

    console.error('WhatsApp booking notification failed:', error);
    return NextResponse.json({ error: 'No pudimos procesar el aviso de WhatsApp.' }, { status: 500 });
  }
}
