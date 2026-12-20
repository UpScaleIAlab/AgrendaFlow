'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppShell } from '@/components/app-shell';
import { createClient } from '@/lib/supabase/client';
import { buildWhatsAppContactHref } from '@/lib/contact';
import { Check, Copy, Gift, LoaderCircle, Share2, Users, WalletCards } from 'lucide-react';

type Referral = {
  id: string;
  status: 'registered' | 'qualified' | 'rejected';
  created_at: string;
  qualified_at: string | null;
};

type ReferralCredit = {
  id: string;
  months: number;
  status: 'available' | 'applied';
  credited_at: string;
};

const dateFormatter = new Intl.DateTimeFormat('es-CL', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

export default function ReferralsPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [code, setCode] = useState('');
  const [referralUrl, setReferralUrl] = useState('');
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [credits, setCredits] = useState<ReferralCredit[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError('');

      try {
        const supabase = createClient();
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        if (userError || !user) throw new Error('Tu sesión no está disponible. Vuelve a iniciar sesión.');

        const { data: business, error: businessError } = await supabase
          .from('businesses')
          .select('id,referral_code')
          .eq('owner_id', user.id)
          .maybeSingle();

        if (businessError || !business) {
          throw new Error(businessError?.message || 'No encontramos tu negocio.');
        }

        const [referralResult, creditResult] = await Promise.all([
          supabase
            .from('business_referrals')
            .select('id,status,created_at,qualified_at')
            .eq('referrer_business_id', business.id)
            .order('created_at', { ascending: false }),
          supabase
            .from('business_referral_credits')
            .select('id,months,status,credited_at')
            .eq('referrer_business_id', business.id)
            .order('credited_at', { ascending: false }),
        ]);

        if (referralResult.error) throw referralResult.error;
        if (creditResult.error) throw creditResult.error;

        if (!active) return;
        setCode(business.referral_code);
        setReferralUrl(window.location.origin + '/registro?ref=' + encodeURIComponent(business.referral_code));
        setReferrals((referralResult.data || []) as Referral[]);
        setCredits((creditResult.data || []) as ReferralCredit[]);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'No pudimos cargar tus referidos.');
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => { active = false; };
  }, []);

  const qualifiedCount = useMemo(
    () => referrals.filter(referral => referral.status === 'qualified').length,
    [referrals]
  );
  const pendingCount = useMemo(
    () => referrals.filter(referral => referral.status === 'registered').length,
    [referrals]
  );
  const availableMonths = useMemo(
    () => credits.filter(credit => credit.status === 'available').reduce((sum, credit) => sum + credit.months, 0),
    [credits]
  );
  const appliedMonths = useMemo(
    () => credits.filter(credit => credit.status === 'applied').reduce((sum, credit) => sum + credit.months, 0),
    [credits]
  );

  const copyLink = useCallback(async () => {
    if (!referralUrl) return;
    try {
      await navigator.clipboard.writeText(referralUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      window.prompt('Copia tu enlace de invitación:', referralUrl);
    }
  }, [referralUrl]);

  const shareWhatsApp = useCallback(() => {
    if (!referralUrl) return;
    const message = 'Te recomiendo FM Digital Growth para organizar las reservas de tu negocio. Prueba nuestra agenda online durante 15 días gratis y conoce todo lo que puedes hacer: ' + referralUrl;
    window.open('https://wa.me/?text=' + encodeURIComponent(message), '_blank', 'noopener,noreferrer');
  }, [referralUrl]);

  const requestCredit = useCallback(() => {
    const message = 'Hola, tengo ' + availableMonths + ' mes(es) gratis disponible(s) por el programa de referidos de FM Digital Growth. Quiero coordinar su aplicación a mi suscripción.';
    window.open(buildWhatsAppContactHref(message), '_blank', 'noopener,noreferrer');
  }, [availableMonths]);

  const statusLabel = (status: Referral['status']) => {
    if (status === 'qualified') return 'Primer pago confirmado';
    if (status === 'rejected') return 'No elegible';
    return 'En prueba o esperando su primer pago';
  };

  return (
    <AppShell>
      <div className="referral-program mx-auto max-w-5xl">
        <div className="mb-6 sm:mb-8">
          <div className="eyebrow">Recomienda FM Digital Growth</div>
          <h1 className="mt-2 text-[30px] font-semibold tracking-[-.045em] sm:text-[36px]">Recomienda nuestra agenda y gana 1 mes gratis</h1>
          <p className="mt-2 max-w-2xl text-[13px] leading-6 text-[#718087]">
            Invita a otro negocio a probar nuestra agenda online. Si completa sus 15 días de prueba y paga su primera suscripción, tú recibes 1 mes gratis de FM Digital Growth: un ahorro equivalente a $7.990 CLP.
          </p>
        </div>

        {loading ? (
          <div className="panel flex min-h-48 items-center justify-center gap-3 p-6 text-sm text-[#718087]">
            <LoaderCircle className="animate-spin" size={18} /> Cargando tu programa de referidos...
          </div>
        ) : error ? (
          <div role="alert" className="panel border-[#e7c9c2] p-5 text-sm text-[#9c5147]">{error}</div>
        ) : (
          <>
            <section className="panel overflow-hidden p-5 sm:p-7">
              <div className="grid gap-6 lg:grid-cols-[1.15fr_.85fr] lg:items-center">
                <div>
                  <div className="inline-flex items-center gap-2 rounded-full bg-[#DCEBE6] px-3 py-1.5 text-[11px] font-semibold text-[#24514E]">
                    <Gift size={14} /> Programa de referidos
                  </div>
                  <h2 className="mt-4 text-xl font-semibold tracking-tight text-[#172B3A] sm:text-2xl">Gana 1 mes gratis por recomendar nuestra agenda</h2>
                  <p className="mt-2 max-w-xl text-[13px] leading-6 text-[#718087]">
                    Comparte tu enlace personal. Tu invitado tendrá 15 días para probar FM Digital Growth. Cuando decida contratar y se confirme su primer pago, recibes 1 mes gratis de nuestra agenda, equivalente a $7.990 CLP. ¡No hay límite de referidos válidos!
                  </p>
                  <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                    <div className="min-w-0 flex-1 rounded-xl border border-[#DDE7E2] bg-[#F7F9F7] px-4 py-3">
                      <div className="text-[9px] font-semibold uppercase tracking-[.14em] text-[#82918F]">Tu código</div>
                      <div className="mt-1 break-all font-mono text-lg font-bold tracking-[.12em] text-[#172B3A]">{code}</div>
                    </div>
                    <button type="button" onClick={() => void copyLink()} className="btn-secondary min-h-12 justify-center whitespace-nowrap">
                      {copied ? <Check size={15}/> : <Copy size={15}/>}
                      {copied ? 'Enlace copiado' : 'Copiar enlace'}
                    </button>
                    <button type="button" onClick={shareWhatsApp} className="btn-primary min-h-12 justify-center whitespace-nowrap">
                      <Share2 size={15}/> Compartir
                    </button>
                  </div>
                </div>
                <div className="rounded-2xl bg-[#172B3A] p-5 text-white sm:p-6">
                  <div className="text-[10px] font-semibold uppercase tracking-[.16em] text-[#A9D1C7]">Tu beneficio</div>
                  <div className="mt-2 flex items-end gap-2">
                    <span className="text-5xl font-semibold tracking-tight">{qualifiedCount}</span>
                    <span className="pb-1 text-sm text-white/70">referido(s) con pago confirmado</span>
                  </div>
                  <div className="mt-4 h-px bg-white/15" />
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <div>
                      <div className="text-2xl font-semibold">{availableMonths}</div>
                      <div className="mt-1 text-[10px] leading-4 text-white/65">Meses disponibles</div>
                    </div>
                    <div>
                      <div className="text-2xl font-semibold">{appliedMonths}</div>
                      <div className="mt-1 text-[10px] leading-4 text-white/65">Meses aplicados</div>
                    </div>
                  </div>
                  <div className="mt-4 rounded-xl border border-white/15 bg-white/[.06] p-3 text-[11px] leading-5 text-white/75">
                    {pendingCount} referido(s) en prueba o esperando su primer pago.
                  </div>
                </div>
              </div>
            </section>

            <section className="mt-5 grid gap-3 sm:grid-cols-3">
              <div className="panel p-4 sm:p-5">
                <div className="mb-3 grid h-10 w-10 place-items-center rounded-xl bg-[#DCEBE6] text-[#397D78]"><Share2 size={18}/></div>
                <h3 className="text-sm font-semibold text-[#172B3A]">1. Recomienda FM Digital Growth</h3>
                <p className="mt-1 text-xs leading-5 text-[#718087]">Comparte tu enlace personal con otro negocio que quiera organizar mejor sus reservas.</p>
              </div>
              <div className="panel p-4 sm:p-5">
                <div className="mb-3 grid h-10 w-10 place-items-center rounded-xl bg-[#DCEBE6] text-[#397D78]"><Users size={18}/></div>
                <h3 className="text-sm font-semibold text-[#172B3A]">2. Tu invitado prueba 15 días gratis</h3>
                <p className="mt-1 text-xs leading-5 text-[#718087]">Tu invitado se registra con tu enlace y utiliza nuestra agenda durante 15 días sin pagar.</p>
              </div>
              <div className="panel p-4 sm:p-5">
                <div className="mb-3 grid h-10 w-10 place-items-center rounded-xl bg-[#DCEBE6] text-[#397D78]"><Gift size={18}/></div>
                <h3 className="text-sm font-semibold text-[#172B3A]">3. Gana 1 mes gratis ($7.990)</h3>
                <p className="mt-1 text-xs leading-5 text-[#718087]">Cuando termine su prueba, contrate y pague su primera suscripción, recibes 1 mes gratis de FM Digital Growth.</p>
              </div>
            </section>

            <section className="panel mt-5 p-5 sm:p-6">
              <div className="eyebrow">Guía del programa</div>
              <h2 className="mt-1 text-lg font-semibold tracking-tight text-[#172B3A]">¿Cuándo ganas tu mes gratis?</h2>
              <p className="mt-2 max-w-3xl text-[11px] leading-5 text-[#718087]">
                Compartir tu enlace registra una invitación, pero el beneficio se activa cuando el negocio invitado contrata FM Digital Growth y se confirma su primer pago de suscripción.
              </p>

              <div className="mt-5 grid gap-3 lg:grid-cols-2">
                <div className="rounded-xl border border-[#DDE7E2] bg-[#F8FAF8] p-4">
                  <h3 className="text-xs font-semibold text-[#172B3A]">Antes de compartir</h3>
                  <ol className="mt-3 space-y-3">
                    <li className="flex gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#DCEBE6] text-[10px] font-bold text-[#397D78]">1</span><p className="text-[10px] leading-5 text-[#53666A]"><strong>Invita a un negocio nuevo.</strong> Comparte tu enlace personal con alguien que todavía no haya creado su cuenta.</p></li>
                    <li className="flex gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#DCEBE6] text-[10px] font-bold text-[#397D78]">2</span><p className="text-[10px] leading-5 text-[#53666A]"><strong>Debe registrarse desde ese enlace.</strong> El código se guarda en el momento de crear la cuenta. Si la persona se registra sin tu enlace, no se puede asociar después desde esta pantalla.</p></li>
                    <li className="flex gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#DCEBE6] text-[10px] font-bold text-[#397D78]">3</span><p className="text-[10px] leading-5 text-[#53666A]"><strong>Tu invitado recibe 15 días de prueba.</strong> Durante ese periodo puede configurar su negocio y probar la agenda. La invitación todavía no genera una recompensa.</p></li>
                    <li className="flex gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#DCEBE6] text-[10px] font-bold text-[#397D78]">4</span><p className="text-[10px] leading-5 text-[#53666A]"><strong>Se confirma su primer pago.</strong> Cuando Mercado Pago verifica el primer pago aprobado, el referido pasa a “Primer pago confirmado” y recibes un mes gratis.</p></li>
                  </ol>
                </div>

                <div className="rounded-xl border border-[#DDE7E2] bg-white p-4">
                  <h3 className="text-xs font-semibold text-[#172B3A]">Condiciones y aplicación del beneficio</h3>
                  <ul className="mt-3 space-y-2 text-[10px] leading-5 text-[#53666A]">
                    <li>• Tu propia cuenta debe tener una prueba vigente o una suscripción activa cuando el invitado se registra.</li>
                    <li>• No se aceptan autorreferidos ni invitaciones con el mismo correo electrónico.</li>
                    <li>• Cada negocio invitado solo puede quedar asociado a un código de referido.</li>
                    <li>• Puedes recomendar a tantos negocios como quieras; no hay un límite de referidos válidos.</li>
                  </ul>
                  <div className="mt-4 rounded-xl bg-[#EAF3EF] p-3">
                    <div className="text-[10px] font-bold text-[#286B58]">Si estás en periodo de prueba</div>
                    <p className="mt-1 text-[10px] leading-5 text-[#365C55]">El mes de beneficio se aplica automáticamente y extiende tu prueba 30 días adicionales.</p>
                  </div>
                  <div className="mt-2 rounded-xl bg-[#F7F9F7] p-3">
                    <div className="text-[10px] font-bold text-[#294553]">Si ya tienes una suscripción activa</div>
                    <p className="mt-1 text-[10px] leading-5 text-[#718087]">El mes queda como crédito disponible. Solicita su aplicación por WhatsApp para coordinar el ajuste del siguiente cobro y evitar que Mercado Pago cobre durante el beneficio.</p>
                  </div>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-[#E8DCC4] bg-[#FBF7ED] p-3">
                <h3 className="text-[10px] font-bold text-[#80683F]">Cómo leer el estado de tus invitaciones</h3>
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                  <div><span className="inline-flex rounded-full bg-[#F5EDDD] px-2 py-1 text-[9px] font-semibold text-[#80653D]">En prueba</span><p className="mt-1 text-[9px] leading-4 text-[#786B53]">Se registró con tu enlace, pero aún no confirma su primer pago.</p></div>
                  <div><span className="inline-flex rounded-full bg-[#DCEBE6] px-2 py-1 text-[9px] font-semibold text-[#24514E]">Primer pago confirmado</span><p className="mt-1 text-[9px] leading-4 text-[#786B53]">El pago fue aprobado y tu mes gratis quedó generado.</p></div>
                  <div><span className="inline-flex rounded-full bg-[#F8EAE7] px-2 py-1 text-[9px] font-semibold text-[#9c5147]">No elegible</span><p className="mt-1 text-[9px] leading-4 text-[#786B53]">La invitación no cumple las condiciones del programa.</p></div>
                </div>
              </div>
            </section>

            <section className="panel mt-5 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E9E5] px-5 py-4 sm:px-6">
                <div>
                  <h2 className="text-sm font-semibold text-[#172B3A]">Actividad de tus invitaciones</h2>
                  <p className="mt-1 text-[11px] text-[#718087]">Solo tú puedes consultar el estado de tus referidos.</p>
                </div>
                <span className="rounded-full bg-[#F0F4F1] px-3 py-1 text-[10px] font-semibold text-[#52666B]">{referrals.length} total</span>
              </div>

              {referrals.length === 0 ? (
                <div className="px-5 py-10 text-center sm:px-6">
                  <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[#DCEBE6] text-[#397D78]"><Users size={22}/></div>
                  <h3 className="mt-3 text-sm font-semibold text-[#172B3A]">Todavía no tienes referidos</h3>
                  <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-[#718087]">Comparte tu enlace y empieza a ganar 1 mes gratis por cada negocio que contrate y pague su primera suscripción.</p>
                </div>
              ) : (
                <div className="divide-y divide-[#E2E9E5]">
                  {referrals.map((referral, index) => (
                    <div key={referral.id} className="flex flex-wrap items-center gap-3 px-5 py-4 sm:px-6">
                      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#F0F4F1] text-[#52666B]">
                        <span className="text-xs font-semibold">#{referrals.length - index}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-[#172B3A]">Negocio invitado</div>
                        <div className="mt-1 text-[10px] text-[#82918F]">Registro: {dateFormatter.format(new Date(referral.created_at))}</div>
                      </div>
                      <span className={'rounded-full px-3 py-1.5 text-[10px] font-semibold ' + (referral.status === 'qualified' ? 'bg-[#DCEBE6] text-[#24514E]' : referral.status === 'rejected' ? 'bg-[#F8EAE7] text-[#9c5147]' : 'bg-[#F5EDDD] text-[#80653D]')}>
                        {statusLabel(referral.status)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <div className="mt-5 rounded-2xl border border-[#DDE7E2] bg-white p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <WalletCards className="mt-0.5 shrink-0 text-[#397D78]" size={18}/>
                <div className="min-w-0 flex-1">
                  <h3 className="text-xs font-semibold text-[#172B3A]">Sobre la aplicación de tus meses gratis</h3>
                  <p className="mt-1 text-[11px] leading-5 text-[#718087]">
                    Si tu cuenta está en periodo de prueba, el mes se agrega automáticamente. Si ya tienes una suscripción con cobro recurrente, el crédito queda registrado y coordinamos su aplicación para evitar que Mercado Pago genere un cobro durante el beneficio.
                  </p>
                  {availableMonths > 0 && (
                    <a href={buildWhatsAppContactHref('Hola, tengo ' + availableMonths + ' mes(es) gratis disponible(s) por el programa de referidos de FM Digital Growth. Quiero coordinar su aplicación a mi suscripción.')} target="_blank" rel="noreferrer" className="mt-3 inline-flex min-h-10 items-center justify-center rounded-xl bg-[#172B3A] px-4 py-2 text-[11px] font-semibold text-white transition hover:bg-[#24465A]">
                      Solicitar aplicación de crédito
                    </a>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
