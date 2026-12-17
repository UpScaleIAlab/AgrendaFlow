import { NextResponse } from 'next/server';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

const MP_API = 'https://api.mercadopago.com';
const STORAGE_BUCKETS = ['business-logos'];

type StorageEntry = {
  name: string;
  id?: string | null;
  metadata?: Record<string, unknown> | null;
};

async function collectStorageFiles(
  bucket: ReturnType<ReturnType<typeof createSupabaseAdmin>['storage']['from']>,
  folder: string,
  depth = 0
): Promise<string[]> {
  const paths: string[] = [];
  let offset = 0;

  while (true) {
    const { data, error } = await bucket.list(folder, {
      limit: 100,
      offset,
      sortBy: { column: 'name', order: 'asc' },
    });

    if (error) throw new Error('No pudimos revisar los archivos de tu cuenta.');

    const entries = (data || []) as StorageEntry[];
    for (const entry of entries) {
      const path = `${folder}/${entry.name}`;
      const isFile = Boolean(entry.id) || entry.metadata !== null && entry.metadata !== undefined;

      if (isFile) {
        paths.push(path);
      } else if (depth < 4) {
        paths.push(...await collectStorageFiles(bucket, path, depth + 1));
      }
    }

    if (entries.length < 100) break;
    offset += entries.length;
  }

  return paths;
}

async function cancelMercadoPagoSubscription(subscriptionId: string, token: string) {
  const currentResponse = await fetch(
    `${MP_API}/preapproval/${encodeURIComponent(subscriptionId)}`,
    { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' }
  );

  if (!currentResponse.ok) {
    throw new Error('No pudimos verificar el estado de tu suscripción en Mercado Pago.');
  }

  const current = await currentResponse.json() as { status?: string };
  if (current.status === 'cancelled') return;

  const response = await fetch(
    `${MP_API}/preapproval/${encodeURIComponent(subscriptionId)}`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ status: 'cancelled' }),
      cache: 'no-store',
    }
  );

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    console.error('Mercado Pago cancellation failed:', response.status, detail.slice(0, 1000));
    throw new Error('No pudimos cancelar el cobro recurrente. Tu cuenta sigue activa y no eliminamos tus datos.');
  }
}

export async function POST(request: Request) {
  const origin = request.headers.get('origin');
  if (!origin || new URL(origin).origin !== new URL(request.url).origin) {
    return NextResponse.json({ error: 'Solicitud no válida.' }, { status: 403 });
  }

  const payload = await request.json().catch(() => ({}));
  if (payload.confirmation !== 'ELIMINAR') {
    return NextResponse.json({ error: 'Escribe ELIMINAR para confirmar la solicitud.' }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: 'Tu sesión venció. Inicia sesión nuevamente.' }, { status: 401 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return NextResponse.json({ error: 'La eliminación segura de cuentas no está configurada. Contacta a soporte.' }, { status: 503 });
  }

  const admin = createSupabaseAdmin(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: business, error: businessError } = await admin
    .from('businesses')
    .select('id,subscription_status,mp_preapproval_id')
    .eq('owner_id', user.id)
    .maybeSingle();

  if (businessError) {
    return NextResponse.json({ error: 'No pudimos verificar tu cuenta. Inténtalo nuevamente.' }, { status: 500 });
  }

  const subscriptionId = business?.mp_preapproval_id || null;
  const paymentToken = process.env.MERCADOPAGO_ACCESS_TOKEN?.trim();

  if (subscriptionId) {
    if (!paymentToken) {
      return NextResponse.json(
        { error: 'Tu negocio tiene una suscripción vinculada, pero la conexión de Mercado Pago no está configurada para cancelarla. Contacta a soporte antes de eliminar la cuenta.' },
        { status: 503 }
      );
    }

    try {
      await cancelMercadoPagoSubscription(subscriptionId, paymentToken);
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : 'No pudimos cancelar tu suscripción.' },
        { status: 502 }
      );
    }
  } else if (business?.subscription_status === 'active') {
    return NextResponse.json(
      { error: 'Tu cuenta figura con una suscripción activa, pero no tiene un identificador de Mercado Pago asociado. Contacta a soporte para verificar y cancelar cualquier cobro antes de eliminar tus datos.' },
      { status: 409 }
    );
  }

  try {
    for (const bucketName of STORAGE_BUCKETS) {
      const bucket = admin.storage.from(bucketName);
      const paths = await collectStorageFiles(bucket, user.id);

      for (let index = 0; index < paths.length; index += 100) {
        const { error } = await bucket.remove(paths.slice(index, index + 100));
        if (error) throw new Error('No pudimos eliminar los archivos almacenados de tu cuenta.');
      }
    }
  } catch (error) {
    console.error('Account storage cleanup failed:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'No pudimos limpiar los archivos de tu cuenta.' },
      { status: 500 }
    );
  }

  // Invalidate refresh tokens and clear the browser session before deleting the Auth user.
  if (business) {
    const { data: businessDeleted, error: businessDeleteError } = await admin.rpc(
      'agendaflow_delete_business_data',
      { p_business_id: business.id, p_owner_id: user.id }
    );

    if (businessDeleteError || businessDeleted !== true) {
      console.error('Business data deletion failed:', businessDeleteError?.message || 'Business row not deleted');
      return NextResponse.json(
        { error: 'No pudimos eliminar los datos operativos del negocio. Tu usuario no se eliminó; contacta a soporte para completar el proceso.' },
        { status: 500 }
      );
    }
  }

  const { error: signOutError } = await supabase.auth.signOut({ scope: 'global' });
  if (signOutError) {
    return NextResponse.json({ error: 'No pudimos cerrar las sesiones activas. Vuelve a intentarlo.' }, { status: 500 });
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
  if (deleteError) {
    console.error('Supabase account deletion failed:', deleteError.message);
    return NextResponse.json(
      { error: 'Supabase no pudo eliminar la cuenta. La suscripción ya fue cancelada; contacta a soporte para completar la eliminación de los datos.' },
      { status: 500 }
    );
  }

  return NextResponse.json({ deleted: true });
}
