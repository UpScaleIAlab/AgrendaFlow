'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';\nimport { COUNTRY_PRICING, type CountryCode, formatSubscriptionPrice } from '@/lib/country-pricing';
import { CalendarDays, LockKeyhole, CreditCard, LogOut, MessageCircle } from 'lucide-react';

export default function ExpiredAccountPage() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [paymentBusy, setPaymentBusy] = useState(false);\n  const [countryCode, setCountryCode] = useState<CountryCode>('CL');\n  const [countryLoading, setCountryLoading] = useState(true);\n  useEffect(() => {\n    let active = true;\n    const loadCountry = async () => {\n      const supabase = createClient();\n      const { data: { user } } = await supabase.auth.getUser();\n      if (user) {\n        const { data } = await supabase.from('businesses').select('country_code').eq('owner_id', user.id).maybeSingle();\n        if (active && data?.country_code && data.country_code in COUNTRY_PRICING) setCountryCode(data.country_code as CountryCode);\n      }\n      if (active) setCountryLoading(false);\n    };\n    void loadCountry();\n    return () => { active = false; };\n  }, []);\n  const country = COUNTRY_PRICING[countryCode];
  // Keep the support button visible even if the Preview environment variable is missing.
  const whatsappNumber = (process.env.NEXT_PUBLIC_AGENDAFLOW_WHATSAPP || '56979060279').replace(/[^0-9]/g, '');
  const whatsappMessage = encodeURIComponent('Hola, tengo dudas sobre la activación de mi suscripción a FM Digital Growth.');
  const startPayment = async () => {
    setPaymentBusy(true);
    setError('');
    try {
      const response = await fetch('/api/billing/mercadopago/create', { method: 'POST' });
      const result = await response.json();
      if (!response.ok || !result.checkoutUrl) {
        setError(result.error || 'No pudimos iniciar el pago. Intenta nuevamente.');
        setPaymentBusy(false);
        return;
      }
      window.location.assign(result.checkoutUrl);
    } catch {
      setError('No pudimos conectar con Mercado Pago. Revisa tu conexión e intenta nuevamente.');
      setPaymentBusy(false);
    }
  };
  const logout = async () => {
    setBusy(true);
    setError('');
    const { error: signOutError } = await createClient().auth.signOut();
    if (signOutError) {
      setError('No pudimos cerrar la sesión. Intenta nuevamente.');
      setBusy(false);
      return;
    }
    router.push('/login');
  };

  return <main className="grid min-h-screen place-items-center bg-[#F5F7F4] p-5">
    <section className="panel w-full max-w-md p-8 text-center">
      <div className="brand-mark mx-auto mb-5"><CalendarDays size={20}/></div>
      <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-full bg-[#f5eddd] text-[#a38a60]"><LockKeyhole size={22}/></div>
      <p className="eyebrow">Periodo de prueba finalizado</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">Tu agenda está pausada</h1>
      <p className="mt-3 text-sm leading-6 text-[#718087]">Tus datos se conservan. Para volver a gestionar reservas, activa tu suscripción mensual de FM Digital Growth.</p>
      <div className="expired-price-card mt-5 rounded-xl bg-[#DCEBE6] p-4 text-left">
        <p className="expired-price-title text-sm font-semibold text-[#24514E]">{formatSubscriptionPrice(countryCode)} / mes</p>
        <p className="expired-price-description mt-1 text-xs text-[#718087]">Activa tu suscripción mensual de {formatSubscriptionPrice(countryCode)} para recuperar el acceso. {country.paymentAvailable ? 'El cobro se renueva automáticamente mediante Mercado Pago.' : 'El pago local para este país está en habilitación. Escríbenos para coordinar la activación.'} Puedes cancelar y evitar futuras renovaciones.</p>
      </div>
      {country.paymentAvailable ? <button onClick={startPayment} disabled={paymentBusy || countryLoading} className="btn-primary mt-5 w-full"><CreditCard size={15}/> {paymentBusy ? 'Abriendo Mercado Pago...' : 'Activar suscripción'}</button> : <p className="mt-5 rounded-xl border border-[#DDE7E2] bg-white p-3 text-xs leading-5 text-[#718087]">La suscripción en {country.name} está preparada con precio local, pero el cobro online todavía no está habilitado. Contáctanos para coordinar el lanzamiento.</p>}
      <a href={`https://wa.me/${whatsappNumber}?text=${whatsappMessage}`} target="_blank" rel="noopener noreferrer" className="btn-secondary mt-3 w-full"><MessageCircle size={15}/> ¿Tienes dudas? Escríbenos por WhatsApp</a>
      <button onClick={logout} disabled={busy} className="btn-secondary mt-3 w-full"><LogOut size={14}/>{busy ? 'Cerrando sesión...' : 'Cerrar sesión'}</button>
      {error && <p role="alert" className="mt-3 text-xs text-[#a45f52]">{error}</p>}
      <Link href="/" className="mt-5 inline-block text-xs text-[#718087] underline">Volver a FM Digital Growth</Link>
    </section>
  </main>;
}
