'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowUpRight, CheckCircle2, KeyRound } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { BrandLogo } from '@/components/brand-logo';

type RecoveryState = 'checking' | 'ready' | 'invalid' | 'updated';

export default function ResetPasswordPage() {
  const [state, setState] = useState<RecoveryState>('checking');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const supabase = createClient();
    let recoveryDetected = false;

    // Supabase puede entregar el token como PKCE (?code=...) o en el hash
    // (#access_token=...&type=recovery). Escuchamos PASSWORD_RECOVERY para
    // cubrir ambos flujos y evitar declarar inválido un enlace válido por
    // consultar la sesión antes de que el cliente termine de procesarlo.
    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY' && session) {
        recoveryDetected = true;
        setState('ready');
      }
    });

    async function prepareRecovery() {
      const params = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
      const code = params.get('code');
      const tokenHash = params.get('token_hash');
      const authError =
        params.get('error_description') ||
        params.get('error') ||
        hashParams.get('error_description') ||
        hashParams.get('error');

      if (authError) {
        if (active) setState('invalid');
        return;
      }

      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) {
          if (active) setState('invalid');
          return;
        }
        if (active) setState('ready');
        return;
      }

      if (tokenHash) {
        const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'recovery' });
        if (error) {
          if (active) setState('invalid');
          return;
        }
        if (active) setState('ready');
        return;
      }

      // En el flujo implícito, supabase-js procesa automáticamente los tokens
      // del hash al crear el cliente. Damos prioridad a la sesión resultante.
      const { data: { session } } = await supabase.auth.getSession();
      if (!active) return;

      // No aceptamos una sesión normal ya iniciada como prueba de recuperación:
      // debe venir marcada como recovery o disparar PASSWORD_RECOVERY.
      if (session && (hashParams.get('type') === 'recovery' || recoveryDetected)) {
        setState('ready');
        return;
      }

      // La notificación PASSWORD_RECOVERY puede llegar justo después de
      // getSession; dejamos que el listener la procese antes de marcar error.
      window.setTimeout(async () => {
        if (!active) return;
        const { data: { session: latestSession } } = await supabase.auth.getSession();
        if (active && !recoveryDetected) {
          setState(latestSession && hashParams.get('type') === 'recovery' ? 'ready' : 'invalid');
        }
      }, 500);
    }

    void prepareRecovery().catch(() => {
      if (active) setState('invalid');
    });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');

    if (password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;

      await supabase.auth.signOut();
      setState('updated');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos actualizar la contraseña. Solicita un nuevo enlace.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#F5F7F4] p-4 sm:p-6">
      <section className="panel w-full max-w-md p-6 sm:p-9">
        <BrandLogo compact className="mx-auto mb-7 w-[190px]" />

        {state === 'checking' && (
          <div className="py-6 text-center">
            <p className="eyebrow">Seguridad de tu cuenta</p>
            <h1 className="mt-2 text-2xl font-semibold text-[#172B3A]">Validando el enlace...</h1>
            <p className="mt-3 text-sm text-[#718087]">Estamos comprobando que el enlace sea válido.</p>
          </div>
        )}

        {state === 'ready' && (
          <>
            <div className="brand-mark mx-auto mb-5"><KeyRound size={20} /></div>
            <p className="eyebrow">Nueva contraseña</p>
            <h1 className="mt-2 text-2xl font-semibold text-[#172B3A]">Crea una contraseña nueva</h1>
            <p className="mt-3 text-sm leading-6 text-[#718087]">Utiliza al menos 8 caracteres. Después podrás iniciar sesión con tu nueva contraseña.</p>
            <form onSubmit={submit} className="mt-7 space-y-4">
              <label className="block text-[11px] font-semibold text-[#294553]">
                Nueva contraseña
                <input required minLength={8} type="password" autoComplete="new-password" className="field mt-1.5" value={password} onChange={event => setPassword(event.target.value)} />
              </label>
              <label className="block text-[11px] font-semibold text-[#294553]">
                Repite la contraseña
                <input required minLength={8} type="password" autoComplete="new-password" className="field mt-1.5" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} />
              </label>
              {error && <p role="alert" className="rounded-xl bg-[#f8eae7] p-3 text-[11px] text-[#9c5147]">{error}</p>}
              <button disabled={busy} className="btn-primary w-full py-3.5 disabled:opacity-60">
                {busy ? 'Guardando...' : 'Guardar nueva contraseña'} <ArrowUpRight size={15} />
              </button>
            </form>
          </>
        )}

        {state === 'invalid' && (
          <div className="text-center">
            <p className="eyebrow">Enlace no válido</p>
            <h1 className="mt-2 text-2xl font-semibold text-[#172B3A]">Este enlace venció o ya fue utilizado</h1>
            <p className="mt-3 text-sm leading-6 text-[#718087]">Solicita un nuevo enlace de recuperación e inténtalo nuevamente.</p>
            <Link href="/recuperar-clave" className="btn-primary mt-7 w-full">Solicitar otro enlace</Link>
          </div>
        )}

        {state === 'updated' && (
          <div className="text-center">
            <CheckCircle2 className="mx-auto mb-4 text-[#397D78]" size={42} />
            <p className="eyebrow">Contraseña actualizada</p>
            <h1 className="mt-2 text-2xl font-semibold text-[#172B3A]">Ya puedes volver a tu cuenta</h1>
            <p className="mt-3 text-sm leading-6 text-[#718087]">Tu contraseña se cambió correctamente. Inicia sesión con tus nuevos datos.</p>
            <Link href="/login" className="btn-primary mt-7 w-full">Ir a iniciar sesión</Link>
          </div>
        )}
      </section>
    </main>
  );
}
