'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle, ArrowUpRight, Building2, Check, CheckCircle2, Clock3,
  CreditCard, ExternalLink, Gift, History, LoaderCircle, RefreshCw,
  Search, ShieldCheck, Wallet, X,
} from 'lucide-react';

type AdminData = {
  stats: { businesses: number; free: number; premium: number; suspended: number; pendingPayments: number };
  businesses: any[];
  requests: any[];
  referrals: any[];
  audit: any[];
  settings: { mercadopago_subscription_url?: string | null; mercadopago_annual_subscription_url?: string | null };
};

const dateTime = (value?: string | null) => value
  ? new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
  : '—';

const money = (value: number) => new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(value || 0);

export function AdminPanel() {
  const [data, setData] = useState<AdminData | null>(null);
  const [tab, setTab] = useState<'overview'|'payments'|'businesses'|'referrals'|'audit'>('overview');
  const [search, setSearch] = useState('');
  const [subscriptionUrl, setSubscriptionUrl] = useState('');
  const [annualSubscriptionUrl, setAnnualSubscriptionUrl] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [workingId, setWorkingId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/admin/overview', { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'No pudimos cargar el panel.');
      setData(result);
      setSubscriptionUrl(result.settings?.mercadopago_subscription_url || '');
      setAnnualSubscriptionUrl(result.settings?.mercadopago_annual_subscription_url || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar datos.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const filteredBusinesses = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return data?.businesses || [];
    return (data?.businesses || []).filter((business: any) =>
      [business.name, business.email, business.slug, business.sector, business.subscription_status]
        .some(value => String(value || '').toLowerCase().includes(term))
    );
  }, [data?.businesses, search]);

  const saveSettings = async () => {
    setSavingSettings(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mercadopagoSubscriptionUrl: subscriptionUrl, mercadopagoAnnualSubscriptionUrl: annualSubscriptionUrl }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'No pudimos guardar el enlace.');
      setNotice('Enlaces de suscripción guardados. Ya están disponibles para los negocios Free.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos guardar la configuración.');
    } finally {
      setSavingSettings(false);
    }
  };

  const review = async (id: string, action: 'approve'|'reject') => {
    let rejectionReason = '';
    const requestToReview = data?.requests.find((item: any) => item.id === id);
    const requestedTerm = requestToReview?.plan_period === 'annual' ? '12 meses' : '30 días';
    if (action === 'reject') {
      rejectionReason = window.prompt('Motivo del rechazo (se mostrará al negocio):', '')?.trim() || '';
      if (!rejectionReason) return;
    } else if (!window.confirm(`¿Confirmas el pago y activas ${requestedTerm} de Premium para este negocio?`)) {
      return;
    }

    setWorkingId(id);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/admin/payment-requests/' + id, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, rejectionReason }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'No pudimos procesar la solicitud.');
      const reviewedRequest = data?.requests.find((item: any) => item.id === id);
      const grantedTerm = reviewedRequest?.plan_period === 'annual' ? '12 meses' : '30 días';
      setNotice(action === 'approve'
        ? `Pago aprobado. La cuenta ya tiene Premium por ${grantedTerm}.`
        : 'Comprobante rechazado. El motivo quedó registrado.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos procesar la solicitud.');
    } finally {
      setWorkingId('');
    }
  };

  const activatePremiumManually = async (business: any) => {
    const currentEnd = business.subscription_period_end ? new Date(business.subscription_period_end) : null;
    const isPremiumCurrent = business.subscription_status === 'active' && currentEnd && currentEnd.getTime() > Date.now();
    const actionLabel = isPremiumCurrent ? 'extender 30 días de Premium' : 'activar Premium por 30 días';
    const confirmed = window.confirm(
      '¿Confirmas ' + actionLabel + ' para ' + business.name + '? Esta acción no valida un pago ni un comprobante; es una concesión manual de administración.'
    );
    if (!confirmed) return;

    setWorkingId(business.id);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/admin/businesses/' + business.id + '/premium', {
        method: 'POST',
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'No pudimos activar Premium.');
      setNotice(
        'Premium concedido manualmente a ' + business.name +
        ' hasta ' + dateTime(result.result?.period_end) + '.'
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos activar Premium.');
    } finally {
      setWorkingId('');
    }
  };

  const stats = data?.stats;
  const pending = data?.requests.filter((item: any) => item.status === 'pending') || [];

  const tabs = [
    { id: 'overview', label: 'Resumen', icon: ShieldCheck, count: 0 },
    { id: 'payments', label: 'Pagos y comprobantes', icon: Wallet, count: stats?.pendingPayments || 0 },
    { id: 'businesses', label: 'Negocios', icon: Building2, count: 0 },
    { id: 'referrals', label: 'Referidos', icon: Gift, count: 0 },
    { id: 'audit', label: 'Historial', icon: History, count: 0 },
  ] as const;

  return (
    <main className="min-h-screen bg-[#F4F7F4] px-3 py-5 pb-12 sm:px-6 lg:px-10">
      <div className="mx-auto max-w-[1440px]">
        <header className="mb-7 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.18em] text-[#397D78]"><ShieldCheck size={14}/> FM Digital Growth</div>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#172B3A] sm:text-3xl">Panel de administración</h1>
            <p className="mt-1 text-xs text-[#718087]">Gestión de negocios, pagos Premium y referidos.</p>
          </div>
          <div className="flex items-center gap-2">
            <a href="/dashboard" className="btn-secondary">Volver al negocio</a>
            <button type="button" onClick={() => void load()} className="btn-secondary" title="Actualizar datos"><RefreshCw size={14}/></button>
          </div>
        </header>

        {error && <div role="alert" className="mb-4 flex items-start gap-2 rounded-xl border border-[#E8CFC8] bg-[#FBF3F1] p-3 text-xs text-[#9c5147]"><AlertCircle size={15}/>{error}</div>}
        {notice && <div role="status" className="mb-4 flex items-start gap-2 rounded-xl border border-[#D7E5DF] bg-[#F2F8F5] p-3 text-xs text-[#286B58]"><CheckCircle2 size={15}/>{notice}</div>}

        {loading && !data ? (
          <div className="panel flex min-h-64 items-center justify-center gap-3 text-sm text-[#718087]"><LoaderCircle className="animate-spin" size={18}/> Cargando administración...</div>
        ) : data && (
          <>
            <section className="mb-5 grid gap-3 grid-cols-2 xl:grid-cols-5">
              {[
                { label: 'Negocios', value: stats?.businesses, icon: Building2 },
                { label: 'Cuentas Free', value: stats?.free, icon: CreditCard },
                { label: 'Cuentas Premium', value: stats?.premium, icon: CheckCircle2 },
                { label: 'Pagos pendientes', value: stats?.pendingPayments, icon: Clock3 },
                { label: 'Suspendidas', value: stats?.suspended, icon: X },
              ].map(({label,value,icon:Icon}) => (
                <div key={label} className="panel p-4">
                  <div className="flex items-center justify-between text-[#718087]"><span className="text-[10px]">{label}</span><Icon size={16}/></div>
                  <div className="mt-2 text-2xl font-semibold tabular-nums text-[#172B3A]">{value ?? 0}</div>
                </div>
              ))}
            </section>

            <nav className="mb-5 flex gap-2 overflow-x-auto pb-1">
              {tabs.map(({id,label,icon:Icon,count}) => (
                <button key={id} type="button" onClick={() => setTab(id)} className={'relative inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-[11px] font-semibold ' + (tab===id?'bg-[#172B3A] text-white':'border border-[#DDE7E2] bg-white text-[#53666A]')}>
                  <Icon size={14}/>{label}
                  {count ? <span className={'rounded-full px-1.5 py-0.5 text-[9px] '+(tab===id?'bg-white/15':'bg-[#F5EDDD] text-[#80653D]')}>{count}</span> : null}
                </button>
              ))}
            </nav>

            {tab === 'overview' && (
              <div className="grid gap-5 xl:grid-cols-[1.1fr_.9fr]">
                <section className="panel p-5 sm:p-6">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#172B3A]"><Wallet size={17}/> Enlaces de suscripción de Mercado Pago</div>
                  <p className="mt-2 text-[11px] leading-5 text-[#718087]">Crea dos planes en Mercado Pago y pega aquí sus enlaces. Cada modalidad debe tener su propio importe y frecuencia de cobro.</p>
                  <div className="mt-4 rounded-xl border border-[#DDE7E2] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-[12px] font-semibold text-[#172B3A]">Plan mensual</div>
                      <span className="rounded-full bg-[#E8F4EE] px-2.5 py-1 text-[10px] font-bold text-[#286B58]">20% OFF</span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#718087]"><span className="line-through">$10.000</span> <strong className="text-[#172B3A]">$7.990 CLP / mes</strong></p>
                    <label className="mt-3 block text-[10px] font-semibold text-[#6d7b7d]">Enlace del plan mensual
                      <input className="field mt-1.5" value={subscriptionUrl} onChange={event => setSubscriptionUrl(event.target.value)} placeholder="Pega aquí el link mensual de Mercado Pago"/>
                    </label>
                  </div>
                  <div className="mt-3 rounded-xl border-2 border-[#BBD9CE] bg-[#F5FAF7] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-[12px] font-semibold text-[#172B3A]">Plan anual <span className="ml-1 rounded-full bg-[#DCEBE6] px-2 py-1 text-[9px] text-[#24514E]">Recomendado</span></div>
                      <span className="rounded-full bg-[#E8F4EE] px-2.5 py-1 text-[10px] font-bold text-[#286B58]">6% OFF</span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#718087]"><span className="line-through">$95.990</span> <strong className="text-[#172B3A]">$90.000 CLP / año</strong> · $7.500 al mes equivalente</p>
                    <label className="mt-3 block text-[10px] font-semibold text-[#6d7b7d]">Enlace del plan anual
                      <input className="field mt-1.5" value={annualSubscriptionUrl} onChange={event => setAnnualSubscriptionUrl(event.target.value)} placeholder="Pega aquí el link anual de Mercado Pago"/>
                    </label>
                    <p className="mt-2 text-[10px] font-medium text-[#397D78]">Ahorro de $5.880 frente a doce pagos mensuales de $7.990.</p>
                  </div>
                  <button type="button" onClick={() => void saveSettings()} disabled={savingSettings} className="btn-primary mt-4 disabled:opacity-50">{savingSettings?<LoaderCircle size={14} className="animate-spin"/>:<Check size={14}/>} Guardar enlaces</button>
                  <div className="mt-4 rounded-xl bg-[#F7F9F7] p-3 text-[10px] leading-5 text-[#718087]">
                    <strong>Cómo obtener los enlaces:</strong> en Mercado Pago abre «Planes de suscripción» → «Crear plan». Configura el mensual en $7.990 con frecuencia mensual y el anual en $90.000 con frecuencia anual. Copia el link de cada plan y pégalo arriba.
                    <br/><strong>Validación:</strong> el negocio adjunta su comprobante. Al aprobarlo, el sistema concede 30 días para el plan mensual o 12 meses para el anual. La renovación de acceso sigue siendo manual.
                  </div>
                </section>
                <section className="panel p-5 sm:p-6">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#172B3A]"><Clock3 size={17}/> Solicitudes pendientes</div>
                  <p className="mt-1 text-[11px] text-[#718087]">Comprobantes que esperan revisión.</p>
                  {pending.length ? (
                    <div className="mt-4 space-y-3">
                      {pending.slice(0,5).map((item: any) => (
                        <div key={item.id} className="rounded-xl border border-[#E2E9E5] p-3">
                          <div className="text-xs font-semibold text-[#172B3A]">{item.business?.name || 'Negocio'}</div>
                          <div className="mt-1 text-[10px] text-[#718087]">{item.owner_email || 'Sin correo'} · {money(item.amount_clp)}</div>
                          <div className="mt-1 text-[10px] text-[#8a9693]">{dateTime(item.created_at)}</div>
                          <div className="mt-3 flex flex-wrap gap-2">
                            {item.proof_url && <a href={item.proof_url} target="_blank" rel="noreferrer" className="btn-secondary"><ExternalLink size={13}/> Ver comprobante</a>}
                            <button type="button" onClick={() => setTab('payments')} className="text-[10px] font-semibold text-[#397D78]">Abrir revisión <ArrowUpRight size={12} className="inline"/></button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : <p className="mt-5 rounded-xl bg-[#F7F9F7] p-4 text-[11px] text-[#718087]">No hay comprobantes pendientes.</p>}
                </section>
              </div>
            )}

            {tab === 'payments' && (
              <section className="panel overflow-hidden">
                <div className="border-b border-[#E2E9E5] p-4 sm:p-5">
                  <h2 className="text-sm font-semibold text-[#172B3A]">Pagos y comprobantes</h2>
                  <p className="mt-1 text-[11px] text-[#718087]">Valida el comprobante antes de conceder el período Premium.</p>
                </div>
                {data.requests.length ? (
                  <div className="divide-y divide-[#E2E9E5]">
                    {data.requests.map((item: any) => (
                      <div key={item.id} className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[1fr_auto]">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold text-[#172B3A]">{item.business?.name || 'Negocio sin asociación'}</h3>
                            <span className={'rounded-full px-2.5 py-1 text-[9px] font-semibold '+(item.status==='approved'?'bg-[#DCEBE6] text-[#24514E]':item.status==='rejected'?'bg-[#F8EAE7] text-[#9c5147]':'bg-[#F5EDDD] text-[#80653D]')}>{item.status==='approved'?'Aprobado':item.status==='rejected'?'Rechazado':'Pendiente'}</span>
                          </div>
                          <p className="mt-1 break-all text-[10px] text-[#718087]">{item.owner_email || 'Correo no disponible'} · {item.plan_period === 'annual' ? 'Plan anual' : 'Plan mensual'} · {money(item.amount_clp)} · {dateTime(item.created_at)}</p>
                          {item.payment_reference && <p className="mt-1 text-[10px] text-[#53666A]">Operación: {item.payment_reference}</p>}
                          {item.customer_note && <p className="mt-1 text-[10px] text-[#53666A]">Nota: {item.customer_note}</p>}
                          {item.admin_note && <p className="mt-1 text-[10px] text-[#9c5147]">Motivo: {item.admin_note}</p>}
                          {item.approved_period_end && <p className="mt-1 text-[10px] text-[#286B58]">Premium hasta: {dateTime(item.approved_period_end)}</p>}
                          <div className="mt-3 flex flex-wrap gap-2">
                            {item.proof_url ? <a href={item.proof_url} target="_blank" rel="noreferrer" className="btn-secondary"><FileImageFallback/> Abrir comprobante</a> : <span className="text-[10px] text-[#a45f52]">Comprobante no disponible</span>}
                          </div>
                        </div>
                        {item.status === 'pending' && (
                          <div className="flex flex-wrap items-start gap-2 lg:flex-col lg:items-stretch">
                            <button type="button" onClick={() => void review(item.id,'approve')} disabled={workingId===item.id} className="btn-primary justify-center disabled:opacity-50">{workingId===item.id?<LoaderCircle size={13} className="animate-spin"/>:<Check size={13}/>} Aprobar y activar</button>
                            <button type="button" onClick={() => void review(item.id,'reject')} disabled={workingId===item.id} className="btn-secondary justify-center text-[#9c5147]">Rechazar</button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : <div className="p-10 text-center text-xs text-[#718087]">Todavía no hay solicitudes de pago.</div>}
              </section>
            )}

            {tab === 'businesses' && (
              <section className="panel overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E9E5] p-4 sm:p-5">
                  <div><h2 className="text-sm font-semibold text-[#172B3A]">Todos los negocios</h2><p className="mt-1 text-[11px] text-[#718087]">{filteredBusinesses.length} resultados</p></div>
                  <label className="relative w-full sm:max-w-xs"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8a9693]"/><input className="field pl-9" value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar negocio o correo"/></label>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[930px] text-left text-[11px]">
                    <thead className="bg-[#F7F9F7] text-[#718087]"><tr><th className="p-3 font-semibold">Negocio</th><th className="p-3 font-semibold">Propietario</th><th className="p-3 font-semibold">Plan / estado</th><th className="p-3 font-semibold">Vencimiento</th><th className="p-3 font-semibold">Registro</th><th className="p-3 font-semibold">Acción manual</th></tr></thead>
                    <tbody className="divide-y divide-[#E2E9E5]">
                      {filteredBusinesses.map((business: any) => {
                        const end = business.subscription_period_end;
                        const isPremiumCurrent = business.subscription_status === 'active' && end && new Date(end).getTime() > Date.now();
                        const status = business.subscription_status === 'internal' ? 'Interno' : isPremiumCurrent ? 'Premium' : business.subscription_status === 'expired' ? 'Vencido' : 'Free';
                        const isInternal = business.subscription_status === 'internal';
                        return <tr key={business.id} className="text-[#53666A]">
                          <td className="p-3"><div className="font-semibold text-[#172B3A]">{business.name}</div><div className="mt-1 text-[9px] text-[#8a9693]">{business.slug}</div></td>
                          <td className="p-3 break-all">{business.email || '—'}</td>
                          <td className="p-3">{status}</td>
                          <td className="p-3">{dateTime(end)}</td>
                          <td className="p-3">{dateTime(business.created_at)}</td>
                          <td className="p-3">
                            {isInternal ? (
                              <span className="text-[10px] text-[#8a9693]">Acceso interno</span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void activatePremiumManually(business)}
                                disabled={workingId === business.id}
                                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#172B3A] px-3 py-2 text-[10px] font-semibold text-white hover:bg-[#24465A] disabled:opacity-50"
                              >
                                {workingId === business.id ? <LoaderCircle size={12} className="animate-spin"/> : <CheckCircle2 size={12}/>}
                                {isPremiumCurrent ? 'Extender 30 días' : 'Activar Premium · 30 días'}
                              </button>
                            )}
                          </td>
                        </tr>;
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {tab === 'referrals' && (
              <section className="panel overflow-hidden">
                <div className="border-b border-[#E2E9E5] p-4 sm:p-5"><h2 className="text-sm font-semibold text-[#172B3A]">Actividad de referidos</h2><p className="mt-1 text-[11px] text-[#718087]">El referido se califica cuando su primer pago queda aprobado, incluso si la aprobación es manual.</p></div>
                {data.referrals.length ? <div className="divide-y divide-[#E2E9E5]">{data.referrals.map((referral: any) => <div key={referral.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><div className="text-xs font-semibold text-[#172B3A]">{referral.referrer} <span className="font-normal text-[#8a9693]">invitó a</span> {referral.referred}</div><div className="mt-1 text-[10px] text-[#718087]">Código {referral.referral_code} · {dateTime(referral.created_at)}</div></div><span className="rounded-full bg-[#F5EDDD] px-3 py-1 text-[10px] font-semibold text-[#80653D]">{referral.status==='qualified'?'Calificado':referral.status==='rejected'?'No elegible':'Registrado'}</span></div>)}</div> : <div className="p-10 text-center text-xs text-[#718087]">Todavía no hay referidos.</div>}
              </section>
            )}

            {tab === 'audit' && (
              <section className="panel overflow-hidden">
                <div className="border-b border-[#E2E9E5] p-4 sm:p-5"><h2 className="text-sm font-semibold text-[#172B3A]">Historial administrativo</h2><p className="mt-1 text-[11px] text-[#718087]">Últimas 50 operaciones administrativas.</p></div>
                {data.audit.length ? <div className="divide-y divide-[#E2E9E5]">{data.audit.map((item: any) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 p-4"><div><div className="text-xs font-semibold text-[#172B3A]">{item.action.replaceAll('_',' ')}</div><div className="mt-1 text-[10px] text-[#718087]">Negocio {item.business_id} · Admin {item.actor_user_id}</div></div><div className="text-[10px] text-[#8a9693]">{item.previous_status} → {item.new_status} · {dateTime(item.created_at)}</div></div>)}</div> : <div className="p-10 text-center text-xs text-[#718087]">No hay operaciones registradas.</div>}
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}

function FileImageFallback() {
  return <CreditCard size={13}/>;
}
