'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowUpRight, CheckCircle2, KeyRound, ShieldCheck } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { BrandLogo } from '@/components/brand-logo';

type RecoveryState = 'checking' | 'confirm' | 'ready' | 'invalid' | 'updated';

const RECOVERY_MARKER = 'fmdg:password-recovery-verified';

function cleanRecoveryUrl() {
  window.history.replaceState({}, document.title, window.location.pathname);
}

export default function ResetPasswordPage() {
  const [state, setState] = useState<RecoveryState>('checking');
  const [pendingTokenHash, setPendingTokenHash] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const supabase = createClient();

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active || !session) return;

      if (event === 'PASSWORD_RECOVERY') {
        try {
          window.sessionStorage.setItem(RECOVERY_MARKER, '1');
        } catch {
          // Recovery remains valid for this render even if storage is unavailable.
        }
        cleanRecoveryUrl();
        setPendingTokenHash('');
        setState('ready');
      }
    });

    async function prepareRecovery() {
      const params = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
      const tokenHash = params.get('token_hash');
      const code = params.get('code');
      const authError =
        params.get('error_description') ||
        params.get('error') ||
        hashParams.get('error_description') ||
        hashParams.get('error');

      if (authError) {
        if (active) setState('invalid');
        return;
      }

      // IMPORTANT: never verify token_hash automatically on page load.
      // Email security scanners can open links. Wait for the user's explicit
      // button click before consuming the one-time recovery token.
      if (tokenHash && params.get('type') === 'recovery') {
        if (active) {
          setPendingTokenHash(tokenHash);
          setState('confirm');
        }
        return;
      }

      // Backward compatibility for older PKCE links already sent before the
      // recovery email template is changed to use TokenHash.
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (!active) return;
        if (error) {
          setState('invalid');
          return;
        }
        try {
          window.sessionStorage.setItem(RECOVERY_MARKER, '1');
        } catch {
          // Marker is a convenience only; Supabase session is the authority.
        }
        cleanRecoveryUrl();
        setState('ready');
        return;
      }

      // Backward compatibility for an older implicit-flow recovery email.
      if (hashParams.get('type') === 'recovery') {
        const { data: { session } } = await supabase.auth.getSession();
        if (!active) return;
        if (session) {
          try {
            window.sessionStorage.setItem(RECOVERY_MARKER, '1');
          } catch {
            // Ignore unavailable storage.
          }
          cleanRecoveryUrl();
          setState('ready');
          return;
        }
      }

      // A refresh after a successful manual verify should not require the
      // one-time link again, but a normal signed-in session alone is not enough.
      let recoveryWasVerified = false;
      try {
        recoveryWasVerified = window.sessionStorage.getItem(RECOVERY_MARKER) === '1';
      } catch {
        // Ignore unavailable storage.
      }

      if (recoveryWasVerified) {
        const { data: { session } } = await supabase.auth.getSession();
        if (!active) return;
        if (session) {
          setState('ready');
          return;
        }
      }

      if (active) setState('invalid');
    }

    void prepareRecovery().catch(() => {
      if (active) setState('invalid');
    });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  async function validateRecoveryLink() {
    if (!pendingTokenHash || busy) return;

    setBusy(true);
    setError('');

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.verifyOtp({
        token_hash: pendingTokenHash,
        type: 'recovery',
      });

      if (error) {
        setError('No pudimos validar el enlace. Puede haber sido utilizado o haber vencido. Solicita uno nuevo e inténtalo otra vez.');
        setState('invalid');
        return;
      }

      try {
        window.sessionStorage.setItem(RECOVERY_MARKER, '1');
      } catch {
        // The authenticated recovery session remains valid without this marker.
      }

      cleanRecoveryUrl();
      setPendingTokenHash('');
      setState('ready');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos validar el enlace. Solicita uno nuevo.');
      setState('invalid');
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');

    if (password.length < 12) {
      setError('La contraseña debe tener al menos 12 caracteres.');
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
      try {
        window.sessionStorage.removeItem(RECOVERY_MARKER);
      } catch {
        // Ignore unavailable storage.
      }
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
            <h1 className="mt-2 text-2xl font-semibold text-[#172B3A]">Preparando la recuperación...</h1>
            <p className="mt-3 text-sm text-[#718087]">Estamos comprobando el enlace.</p>
          </div>
        )}

        {state === 'confirm' && (
          <div className="text-center">
            <div className="brand-mark mx-auto mb-5"><ShieldCheck size={20}/></div>
            <p className="eyebrow">Enlace recibido</p>
            <h1 className="mt-2 text-2xl font-semibold text-[#172B3A]">Confirma que deseas cambiar tu contraseña</h1>
            <p className="mt-3 text-sm leading-6 text-[#718087]">
              El enlace está listo. Pulsa el botón para validarlo y continuar. Este paso evita que los sistemas automáticos que revisan correos consuman tu enlace antes que tú.
            </p>
            {error && <p role="alert" className="mt-4 rounded-xl bg-[#f8eae7] p-3 text-left text-[11px] text-[#9c5147]">{error}</p>}
            <button type="button" onClick={() => void validateRecoveryLink()} disabled={busy} className="btn-primary mt-7 w-full py-3.5 disabled:opacity-60">
              {busy ? 'Validando enlace...' : 'Validar enlace y crear contraseña'} <ArrowUpRight size={15}/>
            </button>
            <p className="mt-4 text-[10px] leading-5 text-[#9aa4a3]">El enlace se valida solamente cuando presionas este botón.</p>
          </div>
        )}

        {state === 'ready' && (
          <>
            <div className="brand-mark mx-auto mb-5"><KeyRound size={20}/></div>
            <p className="eyebrow">Nueva contraseña</p>
            <h1 className="mt-2 text-2xl font-semibold text-[#172B3A]">Crea una contraseña nueva</h1>
            <p className="mt-3 text-sm leading-6 text-[#718087]">Utiliza al menos 12 caracteres. Después podrás iniciar sesión con tu nueva contraseña.</p>
            <form onSubmit={submit} className="mt-7 space-y-4">
              <label className="block text-[11px] font-semibold text-[#294553]">
                Nueva contraseña
                <input required minLength={12} type="password" autoComplete="new-password" className="field mt-1.5" value={password} onChange={event => setPassword(event.target.value)}/>
              </label>
              <label className="block text-[11px] font-semibold text-[#294553]">
                Repite la contraseña
                <input required minLength={12} type="password" autoComplete="new-password" className="field mt-1.5" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)}/>
              </label>
              {error && <p role="alert" className="rounded-xl bg-[#f8eae7] p-3 text-[11px] text-[#9c5147]">{error}</p>}
              <button disabled={busy} className="btn-primary w-full py-3.5 disabled:opacity-60">
                {busy ? 'Guardando...' : 'Guardar nueva contraseña'} <ArrowUpRight size={15}/>
              </button>
            </form>
          </>
        )}

        {state === 'invalid' && (
          <div className="text-center">
            <p className="eyebrow">Enlace no válido</p>
            <h1 className="mt-2 text-2xl font-semibold text-[#172B3A]">No pudimos validar el enlace</h1>
            <p className="mt-3 text-sm leading-6 text-[#718087]">Puede haber sido utilizado o haber vencido. Solicita otro enlace para continuar.</p>
            {error && <p role="alert" className="mt-3 rounded-xl bg-[#f8eae7] p-3 text-[11px] text-[#9c5147]">{error}</p>}
            <Link href="/recuperar-clave" className="btn-primary mt-7 w-full">Solicitar otro enlace</Link>
          </div>
        )}

        {state === 'updated' && (
          <div className="text-center">
            <CheckCircle2 className="mx-auto mb-4 text-[#397D78]" size={42}/>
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
