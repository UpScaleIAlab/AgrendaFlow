import { NextResponse } from 'next/server';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import { verifyTurnstile } from '@/lib/turnstile/server';

export const runtime = 'nodejs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SLUG = /^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/i;
const MAX_BODY_BYTES = 16 * 1024;

function isSameOrigin(request: Request) {
  const origin = request.headers.get('origin');
  const forwardedHost = request.headers.get('x-forwarded-host');
  const host = (forwardedHost || request.headers.get('host') || '').split(',')[0].trim();
  const forwardedProto = request.headers.get('x-forwarded-proto');
  const protocol = (forwardedProto || new URL(request.url).protocol.replace(':', '')).split(',')[0].trim();
  try {
    const parsed = origin ? new URL(origin) : null;
    return Boolean(parsed && host && parsed.host.toLowerCase() === host.toLowerCase() && parsed.protocol === protocol + ':');
  } catch {
    return false;
  }
}

function clientMessage(message: string) {
  const normalized = message.toLowerCase();
  if (normalized.includes('horario ocupado')) return 'Alguien acaba de reservar esa hora. Selecciona otra disponible.';
  if (normalized.includes('horario bloqueado')) return 'Ese horario ya no está disponible. Selecciona otra hora.';
  if (normalized.includes('fuera del horario')) return 'La hora seleccionada está fuera del horario de atención.';
  if (normalized.includes('50 reservas')) return 'Este negocio alcanzó el límite de reservas de su plan Free.';
  if (normalized.includes('profesional')) return 'El profesional seleccionado ya no está disponible.';
  if (normalized.includes('servicio')) return 'El servicio seleccionado ya no está disponible.';
  if (normalized.includes('rut')) return 'Revisa el RUT solicitado para este tipo de atención.';
  return 'No pudimos registrar la solicitud. Actualiza la agenda e inténtalo nuevamente.';
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: 'Solicitud no válida.' }, { status: 403 });
  }

  const contentLength = Number(request.headers.get('content-length') || 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return NextResponse.json({ error: 'La solicitud es demasiado extensa.' }, { status: 413 });
  }

  if (!(request.headers.get('content-type') || '').toLowerCase().includes('application/json')) {
    return NextResponse.json({ error: 'Formato de solicitud no válido.' }, { status: 415 });
  }

  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
      return NextResponse.json({ error: 'La solicitud es demasiado extensa.' }, { status: 413 });
    }
    body = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'No pudimos leer los datos de la reserva.' }, { status: 400 });
  }

  const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
  const serviceId = typeof body.serviceId === 'string' ? body.serviceId : '';
  const professionalId = typeof body.professionalId === 'string' ? body.professionalId : '';
  const startsAt = typeof body.startsAt === 'string' ? body.startsAt : '';
  const fullName = typeof body.fullName === 'string' ? body.fullName.trim().replace(/\s+/g, ' ') : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const rut = typeof body.rut === 'string' ? body.rut.trim() : null;
  const captchaToken = typeof body.captchaToken === 'string' ? body.captchaToken : null;
  const notes = typeof body.notes === 'string' ? body.notes.trim() : null;

  if (!SLUG.test(slug) || !UUID.test(serviceId) || !UUID.test(professionalId)
      || !startsAt || !Number.isFinite(Date.parse(startsAt))
      || !fullName || fullName.length > 120
      || !phone || phone.length > 32
      || (rut !== null && rut.length > 16)
      || (notes !== null && notes.length > 500)) {
    return NextResponse.json({ error: 'Revisa los datos ingresados e inténtalo nuevamente.' }, { status: 400 });
  }

  const captcha = await verifyTurnstile(captchaToken, request);
  if (!captcha.valid) {
    return NextResponse.json({ error: captcha.reason === 'not_configured' ? 'La verificación antispam todavía no está configurada.' : 'Completa nuevamente la verificación de seguridad.' }, { status: captcha.reason === 'not_configured' ? 503 : 400 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json({ error: 'El sistema de reservas no está disponible en este momento.' }, { status: 503 });
  }

  try {
    const admin = createSupabaseAdmin(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data, error } = await admin.rpc('create_public_appointment_with_notification_token', {
      p_slug: slug,
      p_service_id: serviceId,
      p_professional_id: professionalId,
      p_starts_at: startsAt,
      p_full_name: fullName,
      p_phone: phone,
      p_rut: rut || null,
      p_notes: notes || null,
    });

    if (error) {
      console.warn('Public booking rejected by database validation:', error.code || 'DB_ERROR');
      return NextResponse.json({ error: clientMessage(error.message || '') }, { status: 400 });
    }

    const result = (Array.isArray(data) ? data[0] : data) as { appointment_id?: string; notification_token?: string } | null;
    if (!result?.appointment_id || !result.notification_token) {
      console.error('Public booking response did not contain the notification authorization token.');
      return NextResponse.json({ error: 'No pudimos preparar la solicitud. Inténtalo nuevamente.' }, { status: 500 });
    }

    return NextResponse.json({
      appointment_id: result.appointment_id,
      notification_token: result.notification_token,
    }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch {
    console.error('Public booking server route failed.');
    return NextResponse.json({ error: 'No pudimos registrar la solicitud. Inténtalo nuevamente.' }, { status: 500 });
  }
}
