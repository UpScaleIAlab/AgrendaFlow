import { NextResponse } from 'next/server';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import { sendNotification, setVapidDetails } from 'web-push';

export const runtime = 'nodejs';

type PushSubscriptionRecord = { endpoint: string; p256dh: string; auth: string };
type ClaimedNotification = {
  notification_id: string;
  business_id: string;
  customer_name: string;
  service_name: string;
  starts_at: string;
  subscriptions: PushSubscriptionRecord[] | null;
};

function validToken(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);
}

function formatBookingDate(value: string) {
  const date = new Date(value);
  const formattedDay = new Intl.DateTimeFormat('es-CL', {
    timeZone: 'America/Santiago',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(date).replace(/\./g, '');
  return {
    day: new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Santiago',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date),
    dateLabel: formattedDay.charAt(0).toUpperCase() + formattedDay.slice(1),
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
  const forwardedHost = request.headers.get('x-forwarded-host');
  const host = (forwardedHost || request.headers.get('host') || '').split(',')[0].trim();
  const forwardedProto = request.headers.get('x-forwarded-proto');
  const protocol = (forwardedProto || new URL(request.url).protocol.replace(':', '')).split(',')[0].trim();
  try {
    const parsedOrigin = origin ? new URL(origin) : null;
    if (!parsedOrigin || !host || parsedOrigin.host.toLowerCase() !== host.toLowerCase()
        || parsedOrigin.protocol !== protocol + ':') {
      return NextResponse.json({ error: 'Solicitud no válida.' }, { status: 403 });
    }
  } catch {
    return NextResponse.json({ error: 'Solicitud no válida.' }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const appointmentId = String(body.appointmentId || '');
  const notificationToken = body.notificationToken;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(appointmentId)
      || !validToken(notificationToken)) {
    return NextResponse.json({ error: 'Autorización de notificación no válida.' }, { status: 401 });
  }

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject = process.env.VAPID_SUBJECT?.trim() || 'https://fmdigital.cl';
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  // A booking remains successful when push is not configured or the provider is unavailable.
  if (!publicKey || !privateKey || !supabaseUrl || !serviceKey) {
    return NextResponse.json({ sent: false, reason: 'not_configured' }, { status: 202 });
  }

  const admin = createSupabaseAdmin(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  let notificationId: string | null = null;
  try {
    setVapidDetails(subject, publicKey, privateKey);
    const { data, error } = await admin.rpc('agendaflow_claim_push_notification', {
      p_appointment_id: appointmentId,
      p_notification_token: notificationToken,
    });
    if (error) throw error;

    const claimed = (Array.isArray(data) ? data[0] : data) as ClaimedNotification | null;
    if (!claimed?.notification_id) {
      return NextResponse.json({ sent: false, reason: 'already_claimed_or_not_retryable' }, { status: 202 });
    }
    notificationId = claimed.notification_id;
    const subscriptions = Array.isArray(claimed.subscriptions) ? claimed.subscriptions : [];
    if (subscriptions.length === 0) {
      const { error: finishError } = await admin.rpc('agendaflow_finish_push_notification', {
        p_notification_id: notificationId,
        p_status: 'no_subscribers',
        p_error_code: null,
      });
      if (finishError) throw finishError;
      return NextResponse.json({ sent: false, reason: 'no_subscribers' }, { status: 202 });
    }

    const { day, dateLabel, time } = formatBookingDate(claimed.starts_at);
    const { data: appointment, error: appointmentError } = await admin
      .from('appointments')
      .select('professional_id')
      .eq('id', appointmentId)
      .eq('business_id', claimed.business_id)
      .maybeSingle();
    if (appointmentError) throw appointmentError;
    const agendaParams = new URLSearchParams({ date: day, appointment: appointmentId });
    if (appointment?.professional_id) agendaParams.set('professional', appointment.professional_id);
    const customerName = String(claimed.customer_name || 'Un cliente').trim().replace(/\s+/g, ' ').slice(0, 70);
    const serviceName = String(claimed.service_name || 'Servicio reservado').trim().replace(/\s+/g, ' ').slice(0, 70);
    const { data: business, error: businessError } = await admin
      .from('businesses').select('sector').eq('id', claimed.business_id).maybeSingle();
    if (businessError) throw businessError;
    const healthSector = business?.sector === 'health';
    const payload = JSON.stringify({
      title: healthSector ? 'Nueva solicitud de reserva' : 'Nueva reserva: ' + (customerName || 'Un cliente'),
      body: healthSector
        ? 'Tienes una nueva solicitud. Ingresa a AgendaFlow para revisar los detalles.'
        : serviceName + ' · ' + dateLabel + ', ' + time + ' h. Toca «Abrir agenda» para revisar y confirmar.',
      url: '/dashboard?' + agendaParams.toString(),
      tag: 'booking-' + appointmentId,
      timestamp: Date.now(),
    });

    const results = await Promise.allSettled(subscriptions.map(subscription => (
      sendNotification({
        endpoint: subscription.endpoint,
        keys: { p256dh: subscription.p256dh, auth: subscription.auth },
      }, payload, { TTL: 60, urgency: 'high' })
    )));

    const expiredEndpoints = subscriptions
      .filter((_subscription, index) => {
        const result = results[index];
        return result.status === 'rejected'
          && [404, 410].includes(Number((result.reason as { statusCode?: number })?.statusCode));
      })
      .map(subscription => subscription.endpoint);

    if (expiredEndpoints.length) {
      await admin.from('push_subscriptions').delete().in('endpoint', expiredEndpoints);
    }

    const delivered = results.filter(result => result.status === 'fulfilled').length;
    const firstFailure = results.find(result => result.status === 'rejected');
    const errorCode = firstFailure?.status === 'rejected'
      ? String((firstFailure.reason as { statusCode?: number })?.statusCode || 'provider_error')
      : null;

    const { error: finishError } = await admin.rpc('agendaflow_finish_push_notification', {
      p_notification_id: notificationId,
      p_status: delivered > 0 ? 'sent' : 'failed',
      p_error_code: errorCode,
    });
    if (finishError) throw finishError;

    return NextResponse.json({ sent: delivered > 0, delivered, failed: results.length - delivered });
  } catch (error) {
    if (notificationId) {
      try {
        await admin.rpc('agendaflow_finish_push_notification', {
          p_notification_id: notificationId,
          p_status: 'failed',
          p_error_code: 'internal_error',
        });
      } catch {
        // The reservation must remain saved even if notification cleanup fails.
      }
    }
    console.error('Web Push booking notification failed:', error);
    return NextResponse.json({ error: 'No pudimos enviar el aviso push.' }, { status: 500 });
  }
}
