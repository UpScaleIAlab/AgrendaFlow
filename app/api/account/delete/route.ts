import { NextResponse } from 'next/server';
import { createClient as createSupabaseAdmin, createClient as createSupabaseAuth } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

const MP_API = 'https://api.mercadopago.com';
const STORAGE_BUCKETS = ['business-logos'];

type StorageEntry = {
  name: string;
  id?: string | null;
  metadata?: Record<string, unknown> | null;
};

type AccountDeletionJob = {
  id: string;
  owner_id: string | null;
  business_id: string | null;
  subscription_status: string | null;
  mp_preapproval_id: string | null;
  billing_cancelled: boolean;
  storage_deleted: boolean;
  business_data_deleted: boolean;
  auth_deleted: boolean;
  status: 'processing' | 'failed' | 'completed';
  stage: string;
};

async function collectStorageFiles(
  bucket: ReturnType<ReturnType<typeof createSupabaseAdmin>['storage']['from']>,
  folder: string,
  depth = 0
): Promise<string[]> {
  if (depth > 10) {
    throw new Error('La estructura de archivos de la cuenta supera la profundidad permitida para una eliminación segura.');
  }

  const paths: string[] = [];
  let offset = 0;

  while (true) {
    const { data, error } = await bucket.list(folder, {
      limit: 100,
      offset,
      sortBy: { column: 'name', order: 'asc' },
    });

    if (error) throw new Error('No pudimos revisar todos los archivos de tu cuenta.');

    const entries = (data || []) as StorageEntry[];
    for (const entry of entries) {
      const path = `${folder}/${entry.name}`;
      const isFile = Boolean(entry.id) || (entry.metadata !== null && entry.metadata !== undefined);

      if (isFile) {
        paths.push(path);
      } else {
        paths.push(...await collectStorageFiles(bucket, path, depth + 1));
      }
    }

    if (entries.length < 100) break;
    offset += entries.length;
  }

  return paths;
}

async function cancelMercadoPagoSubscription(subscriptionId: string, token: string) {
  const getSubscription = async () => {
    const response = await fetch(
      `${MP_API}/preapproval/${encodeURIComponent(subscriptionId)}`,
      { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' }
    );

    if (!response.ok) {
      throw new Error('No pudimos verificar el estado de tu suscripción en Mercado Pago.');
    }

    return response.json() as Promise<{ status?: string }>;
  };

  const current = await getSubscription();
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
    throw new Error('No pudimos cancelar el cobro recurrente. No eliminamos tus datos.');
  }

  // A successful PUT is not enough: confirm the persisted provider state before
  // deleting customer data. A retry is safe because cancelled is idempotent.
  const verified = await getSubscription();
  if (verified.status !== 'cancelled') {
    throw new Error('Mercado Pago todavía no confirma la cancelación. Tus datos siguen intactos; vuelve a intentarlo.');
  }
}

function isAuthUserAlreadyDeleted(error: unknown) {
  if (!error || typeof error !== 'object') return false;
  const value = error as { status?: number; code?: string; message?: string };
  return value.status === 404
    || value.code === 'user_not_found'
    || /user not found|no user found/i.test(value.message || '');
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
  const password = typeof payload.password === 'string' ? payload.password : '';
  if (payload.confirmation !== 'ELIMINAR' || password.length < 6 || password.length > 256) {
    return NextResponse.json({ error: 'Confirma la acción y vuelve a introducir tu contraseña actual.' }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: 'Tu sesión venció. Inicia sesión nuevamente.' }, { status: 401 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !publishableKey || !serviceKey || !user.email) {
    return NextResponse.json({ error: 'La eliminación segura de cuentas no está configurada. Contacta a soporte.' }, { status: 503 });
  }

  // Reauthenticate at the server boundary. A client-side password check alone
  // can be bypassed by calling this destructive endpoint directly.
  const reauthClient = createSupabaseAuth(supabaseUrl, publishableKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  const { data: reauthData, error: reauthError } = await reauthClient.auth.signInWithPassword({
    email: user.email,
    password,
  });
  if (reauthError || reauthData.user?.id !== user.id) {
    await reauthClient.auth.signOut({ scope: 'local' }).catch(() => undefined);
    return NextResponse.json({ error: 'La contraseña no es correcta. No se eliminó ningún dato.' }, { status: 401 });
  }
  await reauthClient.auth.signOut({ scope: 'local' }).catch(() => undefined);

  const admin = createSupabaseAdmin(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  let job: AccountDeletionJob;

  // Find the durable job first. If an earlier attempt stopped after one of the
  // destructive stages, the next authenticated request resumes from its flags.
  const { data: existingJob, error: jobLookupError } = await admin
    .from('account_deletion_jobs')
    .select('*')
    .eq('owner_id', user.id)
    .maybeSingle();

  if (jobLookupError) {
    console.error('Account deletion job lookup failed:', jobLookupError.message);
    return NextResponse.json({ error: 'No pudimos recuperar el estado de tu solicitud. Tus datos no fueron eliminados en este paso.' }, { status: 500 });
  }

  if (existingJob) {
    job = existingJob as AccountDeletionJob;
  } else {
    const { data: business, error: businessError } = await admin
      .from('businesses')
      .select('id,subscription_status,mp_preapproval_id')
      .eq('owner_id', user.id)
      .maybeSingle();

    if (businessError) {
      return NextResponse.json({ error: 'No pudimos verificar tu cuenta. Inténtalo nuevamente.' }, { status: 500 });
    }

    const { data: createdJob, error: createJobError } = await admin
      .from('account_deletion_jobs')
      .insert({
        owner_id: user.id,
        business_id: business?.id || null,
        subscription_status: business?.subscription_status || null,
        mp_preapproval_id: business?.mp_preapproval_id || null,
        billing_cancelled: !business?.mp_preapproval_id && business?.subscription_status !== 'active',
        business_data_deleted: !business,
        status: 'processing',
        stage: 'requested',
      })
      .select('*')
      .single();

    if (createJobError || !createdJob) {
      // A simultaneous request may have created the job. Re-read rather than
      // starting a second deletion workflow.
      const { data: racedJob, error: racedLookupError } = await admin
        .from('account_deletion_jobs')
        .select('*')
        .eq('owner_id', user.id)
        .maybeSingle();

      if (racedLookupError || !racedJob) {
        console.error('Account deletion job creation failed:', createJobError?.message);
        return NextResponse.json({ error: 'No pudimos iniciar una solicitud segura de eliminación. Inténtalo nuevamente.' }, { status: 500 });
      }

      job = racedJob as AccountDeletionJob;
    } else {
      job = createdJob as AccountDeletionJob;
    }
  }

  const checkpoint = async (patch: Record<string, unknown>) => {
    const { data, error } = await admin
      .from('account_deletion_jobs')
      .update({ ...patch, status: 'processing', updated_at: new Date().toISOString() })
      .eq('id', job.id)
      .select('*')
      .single();

    if (error || !data) {
      throw new Error('No pudimos guardar el avance de la eliminación. Puedes reintentar sin volver a borrar lo que ya se completó.');
    }

    job = data as AccountDeletionJob;
  };

  const fail = async (stage: string, errorCode: string, message: string, status = 502) => {
    const { error } = await admin
      .from('account_deletion_jobs')
      .update({
        status: 'failed',
        stage,
        last_error_code: errorCode,
        updated_at: new Date().toISOString(),
      })
      .eq('id', job.id);

    if (error) console.error('Could not persist account deletion failure state:', error.message);
    return NextResponse.json({ error: message, stage, resumable: true }, { status });
  };

  // Stage 1: cancel recurring billing and verify the provider's stored status.
  if (!job.billing_cancelled) {
    if (job.mp_preapproval_id) {
      const paymentToken = process.env.MERCADOPAGO_ACCESS_TOKEN?.trim();
      if (!paymentToken) {
        return fail(
          'billing_cancellation_pending',
          'mercadopago_not_configured',
          'Tu negocio tiene una suscripción vinculada, pero Mercado Pago no está configurado para cancelarla. No eliminamos tus datos. Configura el acceso y vuelve a intentarlo.',
          503
        );
      }

      try {
        await cancelMercadoPagoSubscription(job.mp_preapproval_id, paymentToken);
      } catch (error) {
        console.error('Account deletion Mercado Pago cancellation failed:', error);
        return fail(
          'billing_cancellation_pending',
          'mercadopago_cancellation_not_verified',
          error instanceof Error ? error.message : 'No pudimos confirmar la cancelación de tu suscripción. No eliminamos tus datos.'
        );
      }
    } else if (job.subscription_status === 'active') {
      return fail(
        'billing_cancellation_pending',
        'active_subscription_without_preapproval_id',
        'Tu cuenta figura con una suscripción activa, pero no tiene un identificador de Mercado Pago. No eliminamos tus datos hasta verificar que no existan cobros recurrentes.',
        409
      );
    }

    await checkpoint({ billing_cancelled: true, stage: 'billing_cancelled', last_error_code: null });
  }

  // Stage 2: remove every file in the account folder. If the process stops
  // mid-way, retrying lists the remaining files and continues safely.
  if (!job.storage_deleted) {
    try {
      for (const bucketName of STORAGE_BUCKETS) {
        const bucket = admin.storage.from(bucketName);
        const paths = await collectStorageFiles(bucket, user.id);

        for (let index = 0; index < paths.length; index += 100) {
          const { error } = await bucket.remove(paths.slice(index, index + 100));
          if (error) throw new Error('No pudimos eliminar todos los archivos almacenados de tu cuenta.');
        }
      }

      await checkpoint({ storage_deleted: true, stage: 'storage_deleted', last_error_code: null });
    } catch (error) {
      console.error('Account storage cleanup failed:', error);
      return fail(
        'storage_cleanup_pending',
        'storage_cleanup_failed',
        error instanceof Error ? error.message : 'No pudimos limpiar los archivos de tu cuenta.'
      );
    }
  }

  // Stage 3: remove operational data. The SQL function is idempotent, so a
  // retry after a lost HTTP response does not fail just because the business
  // row was already removed.
  if (!job.business_data_deleted) {
    if (job.business_id) {
      const { data: businessDeleted, error: businessDeleteError } = await admin.rpc(
        'agendaflow_delete_business_data',
        { p_business_id: job.business_id, p_owner_id: user.id }
      );

      if (businessDeleteError || businessDeleted !== true) {
        console.error('Business data deletion failed:', businessDeleteError?.message || 'Business data not confirmed as deleted');
        return fail(
          'business_data_cleanup_pending',
          'business_data_cleanup_failed',
          'No pudimos confirmar la eliminación de los datos del negocio. Tu usuario sigue activo; vuelve a intentarlo para reanudar el proceso.'
        );
      }
    }

    await checkpoint({ business_data_deleted: true, stage: 'business_data_deleted', last_error_code: null });
  }

  // Stage 4: delete the Auth user last. Do not globally sign out before this
  // step: a failed Auth deletion must leave the user able to retry this job.
  if (!job.auth_deleted) {
    const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);

    if (deleteError && !isAuthUserAlreadyDeleted(deleteError)) {
      console.error('Supabase account deletion failed:', deleteError.message);
      const { data: currentUser, error: verifyError } = await admin.auth.admin.getUserById(user.id);

      if (currentUser?.user) {
        return fail(
          'auth_deletion_pending',
          'supabase_auth_delete_failed',
          'Los archivos y datos del negocio ya fueron eliminados, pero Supabase todavía no pudo borrar el usuario. Tu cuenta permanece disponible para reintentar la eliminación.'
        );
      }

      if (verifyError && !isAuthUserAlreadyDeleted(verifyError)) {
        return fail(
          'auth_deletion_pending',
          'supabase_auth_delete_unverified',
          'No pudimos verificar si Supabase eliminó el usuario. Vuelve a intentarlo; el proceso retomará desde el último paso confirmado.'
        );
      }
    }

    // No personal or business identifiers are retained after successful deletion.
    const { error: completedError } = await admin
      .from('account_deletion_jobs')
      .update({
        owner_id: null,
        business_id: null,
        subscription_status: null,
        mp_preapproval_id: null,
        auth_deleted: true,
        status: 'completed',
        stage: 'completed',
        last_error_code: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', job.id);

    if (completedError) {
      // Auth is already gone; this is a cleanup/audit marker, not a reason to
      // report that the account still exists.
      console.error('Could not anonymize completed account deletion job:', completedError.message);
    }

    await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
    return NextResponse.json({ deleted: true });
  }

  return NextResponse.json({ deleted: true });
}
