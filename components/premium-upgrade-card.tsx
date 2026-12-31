'use client';

import { useEffect, useRef, useState } from 'react';
import { TurnstileChallenge } from '@/components/turnstile-challenge';
import {
  AlertCircle, CheckCircle2, Clock3, CreditCard, ExternalLink,
  FileImage, LoaderCircle, UploadCloud,
} from 'lucide-react';

type PlanPeriod = 'monthly' | 'annual';
type RequestItem = {
  id: string;
  status: 'pending' | 'approved' | 'rejected';
  amount_clp: number;
  plan_period: PlanPeriod;
  created_at: string;
  reviewed_at: string | null;
  admin_note: string | null;
  approved_period_end: string | null;
};
type PaymentState = {
  subscriptionUrl: string | null;
  annualSubscriptionUrl: string | null;
  latestRequest: RequestItem | null;
  premiumActive: boolean;
};

const dateTime = (value: string) => new Intl.DateTimeFormat('es-CL', {
  dateStyle: 'medium',
  timeStyle: 'short',
}).format(new Date(value));

const PLAN_DETAILS = {
  monthly: { label: 'Mensual', amount: 7990, amountLabel: '$7.990', discount: '20,1% OFF', duration: '30 días' },
  annual: { label: 'Anual', amount: 90000, amountLabel: '$90.000', discount: '6,1% OFF', duration: '12 meses' },
} as const;

export function PremiumUpgradeCard() {
  const [state, setState] = useState<PaymentState | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<PlanPeriod>('annual');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [paymentReference, setPaymentReference] = useState('');
  const [customerNote, setCustomerNote] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaResetKey, setCaptchaResetKey] = useState(0);
  const captchaEnabled = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
  const inputRef = useRef<HTMLInputElement>(null);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/billing/manual-payment', { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'No pudimos cargar la información de Premium.');
      setState(result);
      setSelectedPlan(result.annualSubscriptionUrl ? 'annual' : 'monthly');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos cargar la información.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const selectedDetails = PLAN_DETAILS[selectedPlan];
  const selectedUrl = selectedPlan === 'annual'
    ? state?.annualSubscriptionUrl
    : state?.subscriptionUrl;

  const openCheckout = () => {
    setError('');
    if (!selectedUrl) {
      setError(selectedPlan === 'annual'
        ? 'El enlace del plan anual todavía no está configurado. Contacta a soporte.'
        : 'El enlace del plan mensual todavía no está configurado. Contacta a soporte.');
      return;
    }
    window.open(selectedUrl, '_blank', 'noopener,noreferrer');
    void import('@/lib/analytics').then(({ trackFmdgEvent }) => trackFmdgEvent('premium_payment_link_opened', { plan_period: selectedPlan }));
  };

  const submitProof = async () => {
    if (!file) {
      setError('Adjunta la captura del comprobante de Mercado Pago.');
      return;
    }
    if (captchaEnabled && !captchaToken) {
      setError('Completa la verificación de seguridad para enviar el comprobante.');
      return;
    }
    setSending(true);
    setError('');
    setSuccess('');
    try {
      const body = new FormData();
      body.set('proof', file);
      body.set('planPeriod', selectedPlan);
      body.set('paymentReference', paymentReference);
      body.set('customerNote', customerNote);
      if (captchaToken) body.set('captchaToken', captchaToken);
      const response = await fetch('/api/billing/manual-payment', { method: 'POST', body });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'No pudimos enviar el comprobante.');
      setFile(null);
      setPaymentReference('');
      setCustomerNote('');
      if (inputRef.current) inputRef.current.value = '';
      setSuccess('Comprobante enviado. Revisaremos el pago y activaremos el plan seleccionado cuando quede validado.');
      setCaptchaToken(null);
      setCaptchaResetKey(value => value + 1);
      void import('@/lib/analytics').then(({ trackFmdgEvent }) => trackFmdgEvent('premium_proof_submitted', { plan_period: selectedPlan }));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos enviar el comprobante.');
    } finally {
      setSending(false);
      setCaptchaToken(null);
      setCaptchaResetKey(value => value + 1);
    }
  };

  const latest = state?.latestRequest;
  const pending = latest?.status === 'pending';

  return (
    <section className="panel premium-offer-panel premium-upgrade-card p-4 sm:p-6" aria-busy={loading || sending}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-[16px] font-semibold text-[#172B3A]">
            <CreditCard size={18} className="text-[#397D78}"/>
            Elige tu plan Premium
          </h2>
          <p className="mt-1 text-[13px] leading-6 text-[#55676E]">
            Más capacidad para tu negocio, con pago mensual o anual.
          </p>
        </div>
        <span className="rounded-full bg-[#DCEBE6] px-3 py-2 text-[11px] font-semibold text-[#24514E]">
          Activa cuando lo necesites
        </span>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-2">
        <button type="button" aria-pressed={selectedPlan === 'monthly'}
          onClick={() => { setSelectedPlan('monthly'); setError(''); }}
          className={'premium-plan-card text-left ' + (selectedPlan === 'monthly' ? 'premium-plan-selected' : '')}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[14px] font-semibold text-[#172B3A]">Plan mensual</span>
            <span className="premium-discount-chip">20,1% OFF</span>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-[14px] text-[#596B70] line-through">$10.000</span>
            <strong className="text-[27px] leading-none tracking-tight text-[#172B3A]">$7.990</strong>
            <span className="text-[12px] text-[#55676E]">/ mes</span>
          </div>
          <p className="mt-2 text-[12px] leading-5 text-[#55676E]">Pago de $7.990 por 30 días de acceso.</p>
          <div className="mt-4 text-[12px] font-semibold text-[#286B58]">
            {selectedPlan === 'monthly' ? '✓ Plan seleccionado' : 'Seleccionar plan mensual'}
          </div>
        </button>

        <button type="button" aria-pressed={selectedPlan === 'annual'}
          onClick={() => { setSelectedPlan('annual'); setError(''); }}
          className={'premium-plan-card premium-plan-annual text-left ' + (selectedPlan === 'annual' ? 'premium-plan-selected' : '')}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-[#172B3A]">Plan anual</span>
            <div className="flex items-center gap-1.5">
              <span className="premium-recommended-chip">Recomendado</span>
              <span className="premium-discount-chip">6,1% OFF</span>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-baseline gap-2">
            <span className="text-[14px] text-[#596B70] line-through">$95.880</span>
            <strong className="text-[27px] leading-none tracking-tight text-[#172B3A]">$90.000</strong>
            <span className="text-[12px] text-[#55676E]">/ año</span>
          </div>
          <p className="mt-2 text-[12px] leading-5 text-[#53666A]">$7.500 al mes equivalente · Ahorras $5.880 frente al mensual.</p>
          <div className="mt-4 text-[12px] font-semibold text-[#286B58]">
            {selectedPlan === 'annual' ? '✓ Plan seleccionado' : 'Seleccionar plan anual'}
          </div>
        </button>
      </div>

      {loading ? (
        <div role="status" aria-live="polite" className="mt-5 flex items-center gap-2 text-[13px] text-[#55676E]">
          <LoaderCircle size={14} className="animate-spin"/> Consultando enlaces de pago...
        </div>
      ) : pending ? (
        <div className="mt-5 rounded-xl border border-[#E8DCC4] bg-[#FBF7ED] p-3">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#80653D]">
            <Clock3 size={15}/> Comprobante en revisión
          </div>
          <p className="mt-1 text-[13px] leading-6 text-[#705B3C]">
            Recibimos tu comprobante del plan {latest.plan_period === 'annual' ? 'anual' : 'mensual'} por ${latest.amount_clp.toLocaleString('es-CL')} el {dateTime(latest.created_at)}. Tu cuenta seguirá en Free hasta que el equipo valide el pago.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-5 rounded-xl bg-[#F7F9F7] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[13px] font-semibold text-[#172B3A]">
                  {selectedDetails.label} · {selectedDetails.duration} de Premium
                </div>
                <div className="mt-1 text-[12px] text-[#55676E]">
                  Total a pagar: <strong className="text-[#172B3A]">{selectedDetails.amountLabel} CLP</strong>
                </div>
              </div>
              <span className="premium-discount-chip">{selectedDetails.discount}</span>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <button type="button" onClick={openCheckout} disabled={!selectedUrl}
              className="btn-primary premium-rainbow-cta justify-center disabled:cursor-not-allowed disabled:opacity-45">
              <ExternalLink size={14}/> Abrir enlace de pago {selectedPlan === 'annual' ? 'anual' : 'mensual'}
            </button>
            <button type="button" onClick={() => inputRef.current?.click()} className="btn-secondary justify-center">
              <UploadCloud size={14}/> Adjuntar comprobante
            </button>
          </div>
          {!selectedUrl && (
            <p role="status" className="mt-2 text-[12px] text-[#9c5147]">
              El enlace del plan {selectedPlan === 'annual' ? 'anual' : 'mensual'} aún no ha sido configurado por administración.
            </p>
          )}

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="block text-[12px] font-semibold text-[#596B70]">
              Número de operación (opcional)
              <input className="field mt-1.5" value={paymentReference} onChange={event => setPaymentReference(event.target.value)} maxLength={120} placeholder="ID de la operación"/>
            </label>
            <label className="block text-[12px] font-semibold text-[#596B70]">
              Nota (opcional)
              <input className="field mt-1.5" value={customerNote} onChange={event => setCustomerNote(event.target.value)} maxLength={500} placeholder="Nombre del titular, referencia..."/>
            </label>
          </div>
          <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Seleccionar comprobante de pago" className="hidden"
            onChange={event => setFile(event.target.files?.[0] || null)}/>
          {file && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DDE7E2] bg-[#F7F9F7] px-3 py-2">
              <span className="flex min-w-0 items-center gap-2 text-[12px] text-[#53666A]">
                <FileImage size={15}/><span className="truncate">{file.name}</span>
              </span>
              <button type="button" onClick={() => { setFile(null); if (inputRef.current) inputRef.current.value = ''; }}
                className="min-h-11 rounded-lg px-3 text-[12px] font-semibold text-[#9c5147] underline underline-offset-2">Quitar</button>
            </div>
          )}
          {captchaEnabled && <div className="mt-3"><TurnstileChallenge onToken={setCaptchaToken} resetKey={captchaResetKey}/></div>}
          <button type="button" onClick={() => void submitProof()} disabled={!file || sending}
            className="btn-primary mt-3 w-full justify-center disabled:cursor-not-allowed disabled:opacity-50">
            {sending ? <LoaderCircle size={14} className="animate-spin"/> : <UploadCloud size={14}/>}
            {sending ? 'Enviando comprobante...' : 'Enviar comprobante para revisión'}
          </button>
          <p className="mt-2 text-[12px] leading-5 text-[#596B70]">
            Formatos permitidos: JPG, PNG o WEBP. Máximo 4 MB. La imagen solo será visible para administración.
          </p>
        </>
      )}

      {latest?.status === 'rejected' && (
        <div className="mt-3 rounded-xl border border-[#E8CFC8] bg-[#FBF3F1] p-3">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#9c5147]"><AlertCircle size={16}/> Comprobante rechazado</div>
          <p className="mt-1 text-[13px] leading-6 text-[#805d56]">{latest.admin_note || 'No fue posible validar el comprobante. Puedes enviar uno nuevo.'}</p>
        </div>
      )}
      {latest?.status === 'approved' && (
        <div className="mt-3 rounded-xl border border-[#D7E5DF] bg-[#F2F8F5] p-3">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#286B58]"><CheckCircle2 size={16}/> Pago aprobado</div>
          {latest.approved_period_end && <p className="mt-1 text-[13px] text-[#53666A]">Premium vigente hasta {dateTime(latest.approved_period_end)}.</p>}
        </div>
      )}
      {success && <p role="status" aria-live="polite" className="mt-3 text-[13px] text-[#286B58]">{success}</p>}
      {error && <p role="alert" aria-live="assertive" className="mt-3 text-[13px] text-[#9c5147]">{error}</p>}
      <p className="mt-4 text-[12px] leading-6 text-[#596B70]">
        Paso 1: abre el enlace de Mercado Pago y realiza el pago. Paso 2: vuelve aquí y adjunta una captura del comprobante. Paso 3: nuestro equipo verifica el pago y activa Premium manualmente. El plan mensual otorga 30 días y el anual 12 meses. No se realizan cobros automáticos ni renovaciones automáticas.
      </p>
    </section>
  );
}
