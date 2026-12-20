import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';
export const maxDuration = 60;

type TrialNotification = {
  notification_id: string;
  business_id: string;
  notification_type: 'last_day' | 'expired';
  recipient_email: string | null;
  business_name: string;
  trial_ends_at: string;
};

type NotificationResult = 'sent' | 'failed' | 'skipped';

function authorized(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  const received = request.headers.get('authorization') || '';
  if (!secret) return false;

  const expectedBytes = Buffer.from('Bearer ' + secret);
  const receivedBytes = Buffer.from(received);
  return expectedBytes.length === receivedBytes.length
    && timingSafeEqual(expectedBytes, receivedBytes);
}

function escapeHtml(value: string) {
  const entities: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  };
  return value.replace(/[&<>"']/g, character => entities[character] || character);
}

function emailContent(event: TrialNotification, actionUrl: string) {
  const businessName = escapeHtml(event.business_name || 'tu negocio');
  const endDate = new Intl.DateTimeFormat('es-CL', {
    timeZone: 'America/Santiago',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(event.trial_ends_at));

  if (event.notification_type === 'last_day') {
    return {
      subject: 'Tu prueba de FM Digital Growth está por terminar',
      text: [
        'Hola, ' + (event.business_name || 'tu negocio') + '.',
        'Tu prueba gratuita de FM Digital Growth está en su último día. Quedan 24 horas o menos para que termine.',
        'La fecha de término registrada es ' + endDate + ' (hora de Chile).',
        'Puedes continuar con la suscripción mensual de $7.990 CLP.',
        'Al finalizar la prueba, la agenda se pausará, pero tus datos se conservarán.',
        'Revisa tu cuenta: ' + actionUrl,
      ].join('\n\n'),
      html:
        '<p>Hola, <strong>' + businessName + '</strong>.</p>' +
        '<p>Tu prueba gratuita de <strong>FM Digital Growth</strong> está en su último día. Quedan 24 horas o menos para que termine.</p>' +
        '<p>La fecha de término registrada es <strong>' + escapeHtml(endDate) + '</strong> (hora de Chile).</p>' +
        '<p>Puedes continuar con la suscripción mensual de <strong>$7.990 CLP</strong>.</p>' +
        '<p>Al finalizar la prueba, tu agenda se pausará, pero tus datos se conservarán.</p>' +
        '<p><a href="' + escapeHtml(actionUrl) + '">Revisar mi cuenta</a></p>' +
        '<p>FM Digital Growth · FM Digital</p>',
    };
  }

  return {
    subject: 'Tu prueba de FM Digital Growth finalizó',
    text: [
      'Hola, ' + (event.business_name || 'tu negocio') + '.',
      'Tu prueba gratuita de FM Digital Growth llegó a su fecha de término: ' + endDate + ' (hora de Chile).',
      'Tu agenda está pausada. Para recuperar el acceso, activa la suscripción mensual de $7.990 CLP mediante Mercado Pago.',
      'Tus datos permanecen guardados. No se eliminan automáticamente.',
      'Activa tu suscripción: ' + actionUrl,
    ].join('\n\n'),
    html:
      '<p>Hola, <strong>' + businessName + '</strong>.</p>' +
      '<p>Tu prueba gratuita de <strong>FM Digital Growth</strong> llegó a su fecha de término: <strong>' + escapeHtml(endDate) + '</strong> (hora de Chile).</p>' +
      '<p>Tu agenda está pausada. Para recuperar el acceso, activa la suscripción mensual de <strong>$7.990 CLP</strong> mediante Mercado Pago.</p>' +
      '<p>Tus datos permanecen guardados. No se eliminan automáticamente.</p>' +
      '<p><a href="' + escapeHtml(actionUrl) + '">Activar mi suscripción</a></p>' +
      '<p>FM Digital Growth · FM Digital</p>',
  };
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  const workers = Array.from(
    { length: Math.min(concurrency, items.length) },
    async () => {
      while (true) {
        const index = nextIndex++;
        if (index >= items.length) return;
        results[index] = await worker(items[index]);
      }
    }
  );
  await Promise.all(workers);
  return results;
}

export async function POST(request: Request) {
  if (!process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'CRON_SECRET no está configurado.' }, { status: 503 });
  }
  if (!authorized(request)) {
    return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const resendApiKey = process.env.RESEND_API_KEY;
  const resendFrom = process.env.RESEND_FROM_EMAIL;
  const configuredSiteUrl =
    process.env.VERCEL_ENV === 'preview' && process.env.VERCEL_URL
      ? 'https://' + process.env.VERCEL_URL
      : process.env.NEXT_PUBLIC_SITE_URL || 'https://www.fmdigitalgrowth.cl';

  if (!supabaseUrl || !serviceRoleKey || !resendApiKey || !resendFrom) {
    return NextResponse.json(
      { error: 'Faltan variables de servidor para Supabase o Resend.' },
      { status: 503 }
    );
  }

  let dashboardUrl: string;
  let expiredUrl: string;
  try {
    dashboardUrl = new URL('/dashboard', configuredSiteUrl).toString();
    expiredUrl = new URL('/cuenta-expirada', configuredSiteUrl).toString();
  } catch {
    return NextResponse.json({ error: 'NEXT_PUBLIC_SITE_URL no es válido.' }, { status: 503 });
  }

  const isPreview = process.env.VERCEL_ENV === 'preview';
  const testBusinessId = process.env.TRIAL_NOTIFICATION_TEST_BUSINESS_ID?.trim();
  const testEmail = process.env.TRIAL_NOTIFICATION_TEST_EMAIL?.trim();

  if (
    isPreview &&
    (
      !testBusinessId ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(testBusinessId) ||
      !testEmail ||
      !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(testEmail)
    )
  ) {
    return NextResponse.json(
      { error: 'Preview requiere TRIAL_NOTIFICATION_TEST_BUSINESS_ID y TRIAL_NOTIFICATION_TEST_EMAIL válidos. No se procesaron avisos.' },
      { status: 503 }
    );
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data, error } = isPreview
    ? await supabase.rpc('agendaflow_claim_due_trial_notifications_for_business', {
        p_business_id: testBusinessId,
        p_now: new Date().toISOString(),
        p_limit: 2,
      })
    : await supabase.rpc('agendaflow_claim_due_trial_notifications', {
        p_now: new Date().toISOString(),
        p_limit: 100,
      });

  if (error) {
    console.error('Trial notification claim failed:', error.message);
    return NextResponse.json({ error: 'No pudimos obtener los avisos pendientes.' }, { status: 500 });
  }

  const events = (data || []) as TrialNotification[];

  const results = await mapWithConcurrency(events, 8, async (event): Promise<NotificationResult> => {
    // Preview sends only to the explicitly configured test inbox, never to the
    // account owner's email. Production retains the real recipient address.
    const recipientEmail = isPreview ? testEmail : event.recipient_email;

    if (!recipientEmail) {
      const { error: updateError } = await supabase
        .from('business_trial_notifications')
        .update({
          status: 'skipped',
          last_error_code: 'owner_email_missing',
          updated_at: new Date().toISOString(),
        })
        .eq('id', event.notification_id);
      if (updateError) console.error('Could not mark a notice without email:', updateError.message);
      return 'skipped';
    }

    const actionUrl = event.notification_type === 'last_day' ? dashboardUrl : expiredUrl;
    const content = emailContent(event, actionUrl);
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + resendApiKey,
          'Content-Type': 'application/json',
          'Idempotency-Key': 'fmdg-trial-' + event.notification_id,
        },
        body: JSON.stringify({
          from: resendFrom,
          to: [recipientEmail],
          subject: content.subject,
          html: content.html,
          text: content.text,
        }),
        cache: 'no-store',
      });

      if (!response.ok) {
        const providerError = await response.text().catch(() => '');
        console.error('Resend rejected a trial notice:', response.status, providerError.slice(0, 500));
        await supabase
          .from('business_trial_notifications')
          .update({
            status: 'failed',
            last_error_code: 'resend_http_' + response.status,
            updated_at: new Date().toISOString(),
          })
          .eq('id', event.notification_id);
        return 'failed';
      }

      const result = await response.json().catch(() => ({})) as { id?: string };
      const { error: markSentError } = await supabase
        .from('business_trial_notifications')
        .update({
          status: 'sent',
          sent_at: new Date().toISOString(),
          provider_message_id: result.id || null,
          last_error_code: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', event.notification_id);

      if (markSentError) {
        console.error('Email sent but trial notice status could not be saved:', markSentError.message);
        return 'failed';
      }
      return 'sent';
    } catch (sendError) {
      console.error('Trial notice delivery failed:', sendError);
      await supabase
        .from('business_trial_notifications')
        .update({
          status: 'failed',
          last_error_code: 'resend_request_failed',
          updated_at: new Date().toISOString(),
        })
        .eq('id', event.notification_id);
      return 'failed';
    }
  });

  const summary = {
    claimed: events.length,
    sent: results.filter(result => result === 'sent').length,
    failed: results.filter(result => result === 'failed').length,
    skipped: results.filter(result => result === 'skipped').length,
    ...(isPreview ? { testMode: true, businessId: testBusinessId, recipient: testEmail } : {}),
  };

  console.info('Trial notification run completed:', summary);
  return NextResponse.json(summary);
}
