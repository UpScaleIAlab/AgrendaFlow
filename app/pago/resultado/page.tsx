'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CheckCircle2, Clock3, LoaderCircle } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

type PaymentState = 'checking' | 'active' | 'pending' | 'error';

export default function PaymentResultPage() {
  const [state, setState] = useState<PaymentState>('checking');
  const [message, setMessage] = useState('Estamos esperando la confirmación segura de Mercado Pago.');

  useEffect(() => {
    let active = true;
    let attempts = 0;
    let timer: number | undefined;

    async function checkStatus() {
      attempts += 1;

      try {
        const supabase = createClient();
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (!active) return;

        if (authError || !user) {
          setState('error');
          setMessage('Tu sesión no está disponible. Inicia sesión para comprobar el estado de tu suscripción.');
          if (timer) window.clearInterval(timer);
          return;
        }

        const { data: business, error } = await supabase
          .from('businesses')
          .select('subscription_status,subscription_period_end')
          .eq('owner_id', user.id)
          .maybeSingle();

        if (error) throw error;
        if (!active) return;

        const hasActiveAccess =
          business?.subscription_status === 'active' &&
          !!business.subscription_period_end &&
          new Date(business.subscription_period_end).getTime() > Date.now();

        if (hasActiveAccess) {
          setState('active');
          setMessage('Tu primer pago fue confirmado y tu agenda ya está habilitada.');
          if (timer) window.clearInterval(timer);
          return;
        }

        setState('pending');
        setMessage('Mercado Pago todavía no ha confirmado el primer pago. Estamos comprobando el estado automáticamente.');
        if (attempts >= 20 && timer) window.clearInterval(timer);
      } catch {
        if (active) {
          setState('error');
          setMessage('No pudimos consultar el estado de tu cuenta. Inicia sesión y vuelve a comprobarlo.');
        }
        if (timer) window.clearInterval(timer);
      }
    }

    void checkStatus();
    timer = window.setInterval(() => {
      if (attempts < 20) void checkStatus();
      else if (timer) window.clearInterval(timer);
    }, 4000);

    return () => {
      active = false;
      if (timer) window.clearInterval(timer);
    };
  }, []);

  return (
    <main className="grid min-h-screen place-items-center bg-[#F5F7F4] p-5">
      <section className="panel w-full max-w-md p-6 text-center sm:p-8">
        <div className="brand-mark mx-auto mb-5">FM</div>
        <p className="eyebrow">Mercado Pago</p>
        {state === 'active'
          ? <CheckCircle2 className="mx-auto mt-4 text-[#397D78]" size={42}/>
          : state === 'checking'
            ? <LoaderCircle className="mx-auto mt-4 animate-spin text-[#397D78]" size={38}/>
            : <Clock3 className="mx-auto mt-4 text-[#397D78]" size={38}/>
        }
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-[#172B3A]">
          {state === 'active' ? 'Tu suscripción está activa' : 'Estamos confirmando tu suscripción'}
        </h1>
        <p className="mt-3 text-sm leading-6 text-[#718087]">{message}</p>
        {state === 'active' ? (
          <Link href="/dashboard" className="btn-primary mt-6 w-full">Ir a mi agenda</Link>
        ) : (
          <>
            <button type="button" onClick={() => window.location.reload()} className="btn-primary mt-6 w-full">
              Volver a comprobar
            </button>
            <Link href="/cuenta-expirada" className="mt-4 inline-block text-xs text-[#718087] underline">Volver a suscripción</Link>
          </>
        )}
        <p className="mt-5 text-[10px] leading-5 text-[#9aa4a3]">
          La vuelta desde Mercado Pago no activa la cuenta por sí sola. El acceso se habilita al validar el pago desde el servidor.
        </p>
      </section>
    </main>
  );
}
