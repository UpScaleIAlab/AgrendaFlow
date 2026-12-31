'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowLeft, ArrowUpRight, MailCheck } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { BrandLogo } from '@/components/brand-logo';
import { TurnstileChallenge } from '@/components/turnstile-challenge';

export default function RecoverPasswordPage() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaResetKey, setCaptchaResetKey] = useState(0);
  const captchaEnabled = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');

    try {
      if (captchaEnabled && !captchaToken) throw new Error('Completa la verificación de seguridad para continuar.');
      const supabase = createClient();
      // Send the recovery email back to the same host the user is testing.
      // This keeps Preview testing on Preview and production on production.
      const redirectTo = window.location.origin;
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo,
        ...(captchaToken ? { captchaToken } : {}),
      });

      if (error) throw error;
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos enviar el correo. Inténtalo nuevamente.');
    } finally {
      setBusy(false);
      setCaptchaToken(null);
      setCaptchaResetKey(value => value + 1);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#F5F7F4] p-4 sm:p-6">
      <section className="panel w-full max-w-md p-6 sm:p-9">
        <BrandLogo compact className="mx-auto mb-7 w-[190px]" />
        {sent ? (
          <div className="text-center">
            <MailCheck className="mx-auto mb-4 text-[#397D78]" size={42} />
            <p className="eyebrow">Revisa tu correo</p>
            <h1 className="mt-2 text-2xl font-semibold text-[#172B3A]">Te enviamos las instrucciones de recuperación</h1>
            <p className="mt-3 text-sm leading-6 text-[#718087]">
              Abre el correo y pulsa «Restablecer contraseña». En la pantalla siguiente tendrás que confirmar el enlace para crear tu nueva contraseña.
              Si no aparece, revisa la carpeta de spam.
            </p>
            <Link href="/login" className="btn-primary mt-7 w-full">Volver a iniciar sesión</Link>
          </div>
        ) : (
          <>
            <Link href="/login" className="mb-7 inline-flex items-center gap-2 text-xs font-semibold text-[#397D78]">
              <ArrowLeft size={14} /> Volver a iniciar sesión
            </Link>
            <p className="eyebrow">Recuperación de acceso</p>
            <h1 className="mt-2 text-2xl font-semibold text-[#172B3A]">¿Olvidaste tu contraseña?</h1>
            <p className="mt-3 text-sm leading-6 text-[#718087]">
              Escribe el correo asociado a tu cuenta y te enviaremos un enlace para crear una contraseña nueva.
            </p>
            <form onSubmit={submit} className="mt-7 space-y-4">
              <label className="block text-[11px] font-semibold text-[#294553]">
                Correo electrónico
                <input
                  required
                  type="email"
                  autoComplete="email"
                  className="field mt-1.5"
                  value={email}
                  onChange={event => setEmail(event.target.value)}
                  placeholder="tu@negocio.cl"
                />
              </label>
              {captchaEnabled && <TurnstileChallenge onToken={setCaptchaToken} resetKey={captchaResetKey}/>}
              {error && <p role="alert" className="rounded-xl bg-[#f8eae7] p-3 text-[11px] text-[#9c5147]">{error}</p>}
              <button disabled={busy} className="btn-primary w-full py-3.5 disabled:opacity-60">
                {busy ? 'Enviando enlace...' : 'Enviar enlace de recuperación'} <ArrowUpRight size={15} />
              </button>
            </form>
          </>
        )}
      </section>
    </main>
  );
}
