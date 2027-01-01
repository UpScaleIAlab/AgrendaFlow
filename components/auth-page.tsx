'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowUpRight, CalendarDays, CheckCircle2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { BrandLogo } from '@/components/brand-logo';
import { WhatsAppHelp } from '@/components/whatsapp-help';
import { useLanguage } from '@/components/language-provider';

const REMEMBER_SESSION_COOKIE = 'fmdg-remember-session';
const REMEMBER_SESSION_MAX_AGE = 60 * 60 * 24 * 30;

function saveRememberSessionPreference(remember: boolean) {
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  const expiry = remember ? '; Max-Age=' + REMEMBER_SESSION_MAX_AGE : '; Max-Age=0';
  const value = remember ? '=1' : '=';
  document.cookie = REMEMBER_SESSION_COOKIE + value + '; Path=/; SameSite=Lax' + expiry + secure;
}

export default function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { t } = useLanguage();
  const router = useRouter();
  const [name, setName] = useState('');
  const [sector, setSector] = useState('independent');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [checkingSession, setCheckingSession] = useState(mode === 'login');
  const register = mode === 'register';

  useEffect(() => {
    if (register) {
      setCheckingSession(false);
      return;
    }

    let active = true;

    const checkExistingSession = async () => {
      try {
        const { data: { user }, error } = await createClient().auth.getUser();
        if (!active) return;

        if (!error && user) {
          window.location.replace('/dashboard');
          return;
        }
      } catch {
        // No valid session: the normal login form remains available.
      }

      if (active) setCheckingSession(false);
    };

    void checkExistingSession();
    return () => {
      active = false;
    };
  }, [register]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);

    try {
      if (register) {
        saveRememberSessionPreference(true);
        const supabase = createClient();
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/verified`,
            data: { business_name: name, sector, referral_code: (new URLSearchParams(window.location.search).get('ref') || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12) || null, fm_digital_growth_tutorial_pending: true },
          },
        });

        if (error) throw error;

        if (data.session) {
          window.location.assign('/dashboard');
        } else {
          setNotice('Cuenta creada. Revisa tu correo para confirmar el registro y luego inicia sesión.');
        }
      } else {
        // Set the preference before the shared browser client is created.
        // AgendaProvider is intentionally inactive on /login and /registro,
        // so this is the first Supabase browser client for this page.
        saveRememberSessionPreference(rememberMe);
        const supabase = createClient();
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;

        window.location.assign('/dashboard');
        return;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos completar la operación. Revisa tus datos.');
    } finally {
      setBusy(false);
    }
  }

  if (!register && checkingSession) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#F5F7F4] p-5">
        <div className="panel w-full max-w-sm p-6 text-center">
          <BrandLogo compact className="mx-auto mb-5"/>
          <div className="text-sm font-semibold text-[#172B3A]">Comprobando tu sesión...</div>
          <p className="mt-2 text-xs text-[#718087]">Estamos verificando si ya tienes acceso a tu agenda.</p>
        </div>
        <WhatsAppHelp/>
      </main>
    );
  }

  return (
    <main className="auth-layout grid min-h-screen lg:grid-cols-[.85fr_1.15fr]">
      <aside className="hidden flex-col justify-between bg-[#172B3A] p-12 text-white lg:flex">
        <Link href="/" className="inline-flex items-center">
          <BrandLogo variant="light" className="h-16 w-auto max-w-full" />
        </Link>
        <div className="max-w-md">
          <div className="text-[11px] font-semibold uppercase tracking-[.2em] text-[#A9D1C7]">{t('Simple desde el primer día')}</div>
          <p className="mt-4 text-5xl font-semibold leading-[1.08] tracking-[-.05em]">{t('Menos tiempo coordinando. Más tiempo atendiendo.')}</p>
          <p className="mt-5 text-sm leading-7 text-white/65">{t('Agenda para profesionales, negocios, empresas y equipos. Organiza servicios, horarios y reservas en un solo lugar.')}</p>
          <div className="mt-8 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <CalendarDays className="mb-2 text-[#A9D1C7]" size={20} />
              <p className="text-xs font-semibold">{t('Agenda organizada')}</p>
              <p className="mt-1 text-[10px] leading-5 text-white/55">{t('Todo a la vista.')}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <CheckCircle2 className="mb-2 text-[#A9D1C7]" size={20} />
              <p className="text-xs font-semibold">{t('Plan Free desde el primer día')}</p>
              <p className="mt-1 text-[10px] leading-5 text-white/55">{t('Empieza a organizar tus reservas.')}</p>
            </div>
          </div>
        </div>
        <p className="text-[10px] text-white/40">© 2026 FM Digital Growth · Tu agenda online, simple y efectiva</p>
      </aside>

      <section className="auth-form-area relative flex items-center justify-center overflow-hidden px-4 py-7 sm:px-5 sm:py-12">
        <div className="auth-orb auth-orb-one" />
        <div className="auth-orb auth-orb-two" />
        <div className="relative z-10 w-full max-w-[450px]">
          <Link href="/" className="mb-8 inline-flex items-center gap-2 text-xs font-semibold text-[#397D78]">
            <ArrowLeft size={14} /> Volver al inicio
          </Link>

          <div className="auth-card rounded-[24px] border border-[#DDE7E2] bg-white/90 p-5 shadow-xl shadow-[#172B3A0b] sm:rounded-[28px] sm:p-9">
            <BrandLogo compact className="mb-6 lg:hidden" />
            <div className="eyebrow">{register ? 'Crea tu espacio de trabajo' : 'Qué bueno verte de nuevo'}</div>
            <h1 className="mt-2 text-[32px] font-semibold tracking-[-.05em]">{register ? 'Comienza gratis con el plan Free' : 'Iniciar sesión'}</h1>
            <p className="mt-2 text-[13px] leading-6 text-[#718087]">
              {register
                ? 'Comienza gratis con FM Digital Growth. El plan Free incluye una agenda, hasta 3 servicios activos y 50 reservas nuevas al mes. Activa Premium por $7.990 CLP mensuales cuando necesites más capacidad.'
                : 'Ingresa a tu cuenta para revisar tus reservas y mantener tu negocio en orden.'}
            </p>

            <form onSubmit={submit} className="mt-7 space-y-4">
              {register && (
                <>
                  <label className="block text-[11px] font-semibold text-[#294553]">
                    {t('Nombre del negocio')}
                    <input required className="field mt-1.5" value={name} onChange={e => setName(e.target.value)} placeholder="Ej. Estudio Central" />
                  </label>
                  <label className="block text-[11px] font-semibold text-[#294553]">
                    {t('Actividad o tipo de negocio')}
                    <select className="field mt-1.5" value={sector} onChange={e => setSector(e.target.value)}>
                      <option value="barber_beauty">Barbería / Peluquería</option>
                      <option value="beauty">Belleza / Estética</option>
                      <option value="health">Salud / Atención clínica</option>
                      <option value="professional">Servicios profesionales</option>
                      <option value="technical">Servicios técnicos</option>
                      <option value="education">Educación / Capacitación</option>
                      <option value="business">Empresa / Institución / Equipo</option>
                      <option value="home">Atención a domicilio</option>
                      <option value="independent">Profesional independiente</option>
                    </select>
                  </label>
                </>
              )}

              <label className="block text-[11px] font-semibold text-[#294553]">
                {t('Correo electrónico')}
                <input required type="email" name="email" autoComplete="username" autoCapitalize="none" spellCheck={false} className="field mt-1.5" value={email} onChange={e => setEmail(e.target.value)} placeholder="tu@negocio.cl" />
              </label>

              <label className="block text-[11px] font-semibold text-[#294553]">
                {t('Contraseña')}
                <input required type="password" name="password" minLength={6} autoComplete={register ? 'new-password' : 'current-password'} className="field mt-1.5" value={password} onChange={e => setPassword(e.target.value)} placeholder="Mínimo 6 caracteres" />
              </label>

              {!register && (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-[11px] font-medium text-[#52666B]">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={e => setRememberMe(e.target.checked)}
                      className="h-4 w-4 accent-[#397D78]"
                    />
                    Mantener sesión iniciada
                  </label>
                  <Link href="/recuperar-clave" className="text-[11px] font-semibold text-[#397D78] hover:underline">
                    ¿Olvidaste tu contraseña?
                  </Link>
                </div>
              )}

              {error && <p role="alert" className="rounded-xl bg-[#f8eae7] p-3 text-[11px] text-[#9c5147]">{error}</p>}
              {notice && <p role="status" className="rounded-xl bg-[#DCEBE6] p-3 text-[11px] text-[#24514E]">{notice}</p>}

              <button disabled={busy} className="btn-primary w-full py-3.5 disabled:opacity-60">
                {busy ? 'Un momento...' : register ? 'Crear mi agenda gratis' : 'Entrar'} <ArrowUpRight size={15} />
              </button>
            </form>

            {register && <p className="mt-4 text-center text-[10px] leading-5 text-[#718087]">Al crear tu cuenta podrás revisar y aceptar los <Link href="/terminos" className="font-semibold text-[#397D78] underline">Términos</Link>, la <Link href="/privacidad" className="font-semibold text-[#397D78] underline">Política de privacidad</Link> y el <Link href="/acuerdo-tratamiento" className="font-semibold text-[#397D78] underline">Acuerdo de tratamiento de datos</Link> antes de acceder al panel.</p>}

            <p className="mt-6 text-center text-[11px] text-[#718087]">
              {register ? '¿Ya tienes cuenta?' : '¿Primera vez en FM Digital Growth?'}{' '}
              <Link className="font-semibold text-[#397D78]" href={register ? '/login' : '/registro'}>
                {register ? 'Inicia sesión' : 'Crear cuenta'}
              </Link>
            </p>

            <p className="mt-5 text-center text-[10px] leading-5 text-[#9aa4a3]">
              Tu cuenta comienza en Free, sin tarjeta ni período de prueba. Premium cuesta $7.990 CLP al mes y se activa después de confirmar el pago. Puedes cancelar futuras renovaciones.
            </p>
          </div>
        </div>
      </section>
      <WhatsAppHelp />
    </main>
  );
}
