import { NextResponse } from 'next/server';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';

export const runtime = 'nodejs';

type BookingNotification = {
  id: string;
  business_id: string;
  customer_name: string;
  customer_phone: string;
  service_name: string;
  starts_at: string;
  whatsapp_status: 'pending' | 'processing' | 'sent' | 'failed';
};

type BusinessNotificationSettings = {
  name: string;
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

export async function POST(request: Request) {
  const origin = request.headers.get('origin');
  if (!origin || new URL(origin).origin !== new URL(request.url).origin) {
    return NextResponse.json({ error: 'Solicitud no válida.' }, { status: 403 });
  }

  const payload = await request.json().catch(() => ({}));
  const appointmentId = String(payload.appointmentId || '');

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(appointmentId)) {
    return NextResponse.json({ error: 'Reserva no válida.' }, { status: 400 });
  }

  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const templateName = process.env.WHATSAPP_BOOKING_TEMPLATE_NAME?.trim();
  const graphVersion = process.env.WHATSAPP_GRAPH_API_VERSION?.trim() || 'v27.0';
  const languageCode = process.env.WHATSAPP_BOOKING_TEMPLATE_LANGUAGE?.trim() || 'es_CL';
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  // A booking still succeeds even while the external provider is not configured.
  if (!token || !phoneNumberId || !templateName || !supabaseUrl || !serviceKey) {
    return NextResponse.json({ sent: false, reason: 'not_configured' }, { status: 202 });
  }

  if (!/^v\d+\.\d+$/.test(graphVersion)) {
    return NextResponse.json({ error: 'Versión de Graph API no válida.' }, { status: 503 });
  }

  const admin = createSupabaseAdmin(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  try {
    const { data: notification, error: lookupError } = await admin
      .from('appointment_notifications')
      .select('id,business_id,customer_name,customer_phone,service_name,starts_at,whatsapp_status')
      .eq('appointment_id', appointmentId)
      .maybeSingle();

    if (lookupError) throw lookupError;
    if (!notification) return NextResponse.json({ sent: false, reason: 'not_found' }, { status: 404 });

    const notice = notification as BookingNotification;

    if (notice.whatsapp_status === 'sent') {
      return NextResponse.json({ sent: true, alreadySent: true });
    }
    if (notice.whatsapp_status !== 'pending') {
      return NextResponse.json({ sent: false, reason: notice.whatsapp_status }, { status: 202 });
    }

    const { data: business, error: businessError } = await admin
      .from('businesses')
      .select('name,whatsapp_notification_phone,whatsapp_notifications_enabled')
      .eq('id', notice.business_id)
      .maybeSingle();

    if (businessError) throw businessError;
    const settings = business as BusinessNotificationSettings | null;

    if (!settings?.whatsapp_notifications_enabled || !settings.whatsapp_notification_phone) {
      return NextResponse.json({ sent: false, reason: 'disabled' }, { status: 202 });
    }

    const recipient = settings.whatsapp_notification_phone.replace(/\D/g, '');
    if (!/^[1-9][0-9]{7,14}$/.test(recipient) || recipient === phoneNumberId) {
      return NextResponse.json({ sent: false, reason: 'invalid_recipient' }, { status: 422 });
    }

    // Claim this notification before sending so duplicate browser requests or
    // webhook retries cannot send the same WhatsApp alert twice.
    const { data: claimed, error: claimError } = await admin
      .from('appointment_notifications')
      .update({ whatsapp_status: 'processing', whatsapp_attempted_at: new Date().toISOString() })
      .eq('id', notice.id)
      .eq('whatsapp_status', 'pending')
      .select('id')
      .maybeSingle();

    if (claimError) throw claimError;
    if (!claimed) return NextResponse.json({ sent: false, reason: 'already_claimed' }, { status: 202 });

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
      }
    );

    const responseBody = await response.json().catch(() => ({}));
    if (!response.ok) {
      const errorCode = String(responseBody?.error?.code || response.status);
      await admin
        .from('appointment_notifications')
        .update({ whatsapp_status: 'failed', whatsapp_error_code: errorCode })
        .eq('id', notice.id);
      console.error('WhatsApp Cloud API send failed:', response.status, JSON.stringify(responseBody).slice(0, 1200));
      return NextResponse.json({ sent: false, reason: 'provider_error' }, { status: 502 });
    }

    const messageId = String(responseBody?.messages?.[0]?.id || '');
    const { error: updateError } = await admin
      .from('appointment_notifications')
      .update({
        whatsapp_status: 'sent',
        whatsapp_message_id: messageId || null,
        whatsapp_sent_at: new Date().toISOString(),
        whatsapp_error_code: null,
      })
      .eq('id', notice.id);

    if (updateError) throw updateError;

    return NextResponse.json({ sent: true });
  } catch (error) {
    console.error('WhatsApp booking notification failed:', error);
    return NextResponse.json({ error: 'No pudimos procesar el aviso de WhatsApp.' }, { status: 500 });
  }
}
