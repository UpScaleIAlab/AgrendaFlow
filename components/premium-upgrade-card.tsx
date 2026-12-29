'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock3, CreditCard, ExternalLink, FileImage, LoaderCircle, UploadCloud } from 'lucide-react';

type RequestItem = {
  id: string;
  status: 'pending' | 'approved' | 'rejected';
  amount_clp: number;
  created_at: string;
  reviewed_at: string | null;
  admin_note: string | null;
  approved_period_end: string | null;
};

type PaymentState = {
  subscriptionUrl: string | null;
  latestRequest: RequestItem | null;
  premiumActive: boolean;
};

const dateTime = (value: string) => new Intl.DateTimeFormat('es-CL', {
  dateStyle: 'medium',
  timeStyle: 'short',
}).format(new Date(value));

export function PremiumUpgradeCard() {
  const [state, setState] = useState<PaymentState | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [paymentReference, setPaymentReference] = useState('');
  const [customerNote, setCustomerNote] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/billing/manual-payment', { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'No pudimos cargar la información de Premium.');
      setState(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos cargar la información.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const openCheckout = () => {
    if (!state?.subscriptionUrl) {
      setError('El enlace de suscripción todavía no está configurado. Contacta a soporte.');
      return;
    }
    window.open(state.subscriptionUrl, '_blank', 'noopener,noreferrer');
  };

  const submitProof = async () => {
    if (!file) {
      setError('Adjunta la captura del comprobante de Mercado Pago.');
      return;
    }
    setSending(true);
    setError('');
    setSuccess('');
    try {
      const body = new FormData();
      body.set('proof', file);
      body.set('paymentReference', paymentReference);
      body.set('customerNote', customerNote);
      const response = await fetch('/api/billing/manual-payment', { method: 'POST', body });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'No pudimos enviar el comprobante.');
      setFile(null);
      setPaymentReference('');
      setCustomerNote('');
      if (inputRef.current) inputRef.current.value = '';
      setSuccess('Comprobante enviado. Revisaremos el pago y activaremos Premium cuando quede validado.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos enviar el comprobante.');
    } finally {
      setSending(false);
    }
  };

  const latest = state?.latestRequest;
  const pending = latest?.status === 'pending';

  return (
    <section className="panel mb-5 border border-[#D7E5DF] p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#172B3A]">
            <CreditCard size={16} className="text-[#397D78}"/>
            Pasa a Premium
          </div>
          <p className="mt-1 text-[11px] leading-5 text-[#718087]">
            $7.990 CLP por mes. Paga mediante el enlace de suscripción de Mercado Pago y adjunta el comprobante para que validemos tu pago.
          </p>
        </div>
        <span className="rounded-full bg-[#DCEBE6] px-3 py-1.5 text-[10px] font-semibold text-[#24514E]">Premium · $7.990</span>
      </div>

      {loading ? (
        <div className="mt-4 flex items-center gap-2 text-[11px] text-[#718087]"><LoaderCircle size={14} className="animate-spin"/> Consultando opciones de pago...</div>
      ) : pending ? (
        <div className="mt-4 rounded-xl border border-[#E8DCC4] bg-[#FBF7ED] p-3">
          <div className="flex items-center gap-2 text-[12px] font-semibold text-[#80653D]"><Clock3 size={15}/> Comprobante en revisión</div>
          <p className="mt-1 text-[11px] leading-5 text-[#786B53]">
            Recibimos tu comprobante el {dateTime(latest.created_at)}. Tu cuenta seguirá en Free hasta que el equipo valide el pago.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <button type="button" onClick={openCheckout} disabled={!state?.subscriptionUrl} className="btn-primary justify-center disabled:cursor-not-allowed disabled:opacity-50">
              <ExternalLink size={14}/> Pagar en Mercado Pago
            </button>
            <button type="button" onClick={() => inputRef.current?.click()} className="btn-secondary justify-center">
              <UploadCloud size={14}/> Adjuntar comprobante
            </button>
          </div>
          {!state?.subscriptionUrl && <p className="mt-2 text-[10px] text-[#a45f52]">El enlace de Mercado Pago aún no ha sido configurado por administración.</p>}
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="block text-[10px] font-semibold text-[#6d7b7d]">
              Número de operación (opcional)
              <input className="field mt-1.5" value={paymentReference} onChange={event => setPaymentReference(event.target.value)} maxLength={120} placeholder="ID de la operación"/>
            </label>
            <label className="block text-[10px] font-semibold text-[#6d7b7d]">
              Nota (opcional)
              <input className="field mt-1.5" value={customerNote} onChange={event => setCustomerNote(event.target.value)} maxLength={500} placeholder="Nombre del titular, referencia..."/>
            </label>
          </div>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={event => setFile(event.target.files?.[0] || null)}
          />
          {file && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DDE7E2] bg-[#F7F9F7] px-3 py-2">
              <span className="flex min-w-0 items-center gap-2 text-[11px] text-[#53666A]"><FileImage size={15}/><span className="truncate">{file.name}</span></span>
              <button type="button" onClick={() => { setFile(null); if (inputRef.current) inputRef.current.value = ''; }} className="text-[10px] font-semibold text-[#a45f52]">Quitar</button>
            </div>
          )}
          <button type="button" onClick={() => void submitProof()} disabled={!file || sending} className="btn-primary mt-3 w-full justify-center disabled:cursor-not-allowed disabled:opacity-50">
            {sending ? <LoaderCircle size={14} className="animate-spin"/> : <UploadCloud size={14}/>}
            {sending ? 'Enviando comprobante...' : 'Enviar comprobante para revisión'}
          </button>
          <p className="mt-2 text-[10px] leading-5 text-[#8a9693]">Formatos permitidos: JPG, PNG o WEBP. Máximo 5 MB. La imagen solo será visible para administración.</p>
        </>
      )}

      {latest?.status === 'rejected' && (
        <div className="mt-3 rounded-xl border border-[#E8CFC8] bg-[#FBF3F1] p-3">
          <div className="flex items-center gap-2 text-[11px] font-semibold text-[#9c5147]"><AlertCircle size={14}/> Comprobante rechazado</div>
          <p className="mt-1 text-[11px] leading-5 text-[#805d56]">{latest.admin_note || 'No fue posible validar el comprobante. Puedes enviar uno nuevo.'}</p>
        </div>
      )}
      {latest?.status === 'approved' && (
        <div className="mt-3 rounded-xl border border-[#D7E5DF] bg-[#F2F8F5] p-3">
          <div className="flex items-center gap-2 text-[11px] font-semibold text-[#286B58]"><CheckCircle2 size={14}/> Pago aprobado</div>
          {latest.approved_period_end && <p className="mt-1 text-[11px] text-[#53666A]">Premium vigente hasta {dateTime(latest.approved_period_end)}.</p>}
        </div>
      )}
      {success && <p role="status" className="mt-3 text-[11px] text-[#286B58]">{success}</p>}
      {error && <p role="alert" className="mt-3 text-[11px] text-[#a45f52]">{error}</p>}
      <p className="mt-3 text-[10px] leading-5 text-[#8a9693]">Premium se activa manualmente después de validar el comprobante. La aprobación habilita 30 días de servicio; las renovaciones también requieren revisión de pago.</p>
    </section>
  );
}
