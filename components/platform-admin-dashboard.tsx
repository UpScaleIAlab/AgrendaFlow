'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Building2, CalendarClock, CheckCircle2, Clock3, RefreshCw, Search, ShieldCheck, Users } from 'lucide-react';

type Business = {
  id: string;
  name: string;
  slug: string;
  sector: string | null;
  ownerId: string;
  subscriptionStatus: string;
  trialStartedAt: string | null;
  trialEndsAt: string | null;
  subscriptionPeriodEnd: string | null;
  createdAt: string;
  customersCount: number;
  appointmentsCount: number;
};

type AdminAction = 'make_internal' | 'activate_30_days' | 'reset_trial_15_days' | 'pause';

const statusLabels: Record<string, string> = {
  trial: 'Prueba',
  active: 'Activa',
  internal: 'Interna permanente',
  past_due: 'Pago pendiente',
  cancelled: 'Cancelada',
  expired: 'Pausada',
};

const sectorLabels: Record<string, string> = {
  barber_beauty: 'Barbería / Peluquería',
  beauty: 'Belleza / Estética',
  health: 'Salud / Clínica',
  professional: 'Servicios profesionales',
  technical: 'Servicios técnicos',
  education: 'Educación / Capacitación',
  business: 'Empresa / Institución',
  home: 'Atención a domicilio',
  independent: 'Profesional independiente',
};

function dateLabel(value: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium' }).format(date);
}

function statusClass(status: string) {
  if (status === 'active' || status === 'internal') return 'border-[#b9d9ce] bg-[#edf7f2] text-[#286b58]';
  if (status === 'trial') return 'border-[#d8e5ed] bg-[#f0f6fa] text-[#416579]';
  return 'border-[#ead6cf] bg-[#fbf2ef] text-[#925e50]';
}

export function PlatformAdminDashboard({ adminEmail }: { adminEmail: string }) {
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [error, setError] = useState('');

  const loadBusinesses = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/platform-admin/businesses', { cache: 'no-store' });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'No se pudo cargar la información.');
      setBusinesses(payload.businesses || []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'No se pudo cargar la información.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadBusinesses();
  }, [loadBusinesses]);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('es-CL');
    return businesses.filter((business) => {
      const matchesQuery = !normalized || [
        business.name,
        business.slug,
        business.ownerId,
        sectorLabels[business.sector || ''] || business.sector || '',
      ].some((value) => value.toLocaleLowerCase('es-CL').includes(normalized));
      const matchesStatus = statusFilter === 'all' || business.subscriptionStatus === statusFilter;
      return matchesQuery && matchesStatus;
    });
  }, [businesses, query, statusFilter]);

  const metrics = useMemo(() => ({
    total: businesses.length,
    trial: businesses.filter((item) => item.subscriptionStatus === 'trial').length,
    active: businesses.filter((item) => item.subscriptionStatus === 'active').length,
    internal: businesses.filter((item) => item.subscriptionStatus === 'internal').length,
    paused: businesses.filter((item) => ['expired', 'cancelled', 'past_due'].includes(item.subscriptionStatus)).length,
  }), [businesses]);

  const runAction = async (business: Business, action: AdminAction) => {
    const actionLabels: Record<AdminAction, string> = {
      make_internal: 'asignar acceso interno permanente',
      activate_30_days: 'activar manualmente por 30 días',
      reset_trial_15_days: 'reiniciar la prueba por 15 días',
      pause: 'pausar la cuenta',
    };

    const confirmation = action === 'pause'
      ? '¿Confirmas pausar la cuenta de ' + business.name + '? Su enlace público dejará de aceptar reservas.'
      : action === 'make_internal'
        ? '¿Confirmas asignar acceso interno permanente a ' + business.name + '?'
        : '¿Confirmas ' + actionLabels[action] + ' para ' + business.name + '?';

    if (!window.confirm(confirmation)) return;

    setBusyId(business.id);
    setError('');
    try {
      const response = await fetch('/api/platform-admin/businesses', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId: business.id, action }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'No se pudo aplicar el cambio.');
      await loadBusinesses(true);
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'No se pudo aplicar el cambio.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <main className="min-h-screen bg-[#F5F7F4] px-3 py-5 text-[#172B3A] sm:px-6 sm:py-8">
      <div className="mx-auto max-w-[1440px]">
        <header className="mb-7 flex flex-wrap items-start justify-between gap-4">
          <div>
            <Link href="/dashboard" className="mb-4 inline-flex items-center gap-2 text-xs font-semibold text-[#597076] hover:text-[#397D78]">
              <ArrowLeft size={15} /> Volver a mi agenda
            </Link>
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.16em] text-[#397D78]">
              <ShieldCheck size={14} /> FM Digital Growth · Administración
            </div>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Panel de plataforma</h1>
            <p className="mt-2 text-sm text-[#64777b]">Sesión administrativa: {adminEmail}. Gestiona el acceso y vigencia de los negocios registrados.</p>
          </div>
          <button type="button" onClick={() => void loadBusinesses(true)} disabled={refreshing} className="inline-flex items-center gap-2 rounded-xl border border-[#DDE7E2] bg-white px-4 py-2.5 text-xs font-semibold text-[#294553] disabled:opacity-60">
            <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} /> Actualizar
          </button>
        </header>

        <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
          {[
            { label: 'Negocios registrados', value: metrics.total, icon: Building2 },
            { label: 'En prueba', value: metrics.trial, icon: Clock3 },
            { label: 'Suscripción activa', value: metrics.active, icon: CheckCircle2 },
            { label: 'Acceso interno', value: metrics.internal, icon: ShieldCheck },
            { label: 'Pausadas / pendientes', value: metrics.paused, icon: CalendarClock },
          ].map((metric) => {
            const Icon = metric.icon;
            return (
              <article key={metric.label} className="rounded-2xl border border-[#E1E9E5] bg-white p-4">
                <div className="flex items-center justify-between text-[#6a7d80]"><span className="text-[10px] font-medium">{metric.label}</span><Icon size={16}/></div>
                <div className="mt-3 text-2xl font-semibold tabular-nums">{metric.value}</div>
              </article>
            );
          })}
        </section>

        <section className="rounded-2xl border border-[#E1E9E5] bg-white p-4 shadow-sm sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold">Negocios y suscripciones</h2>
              <p className="mt-1 text-xs text-[#718087]">Se muestran hasta 500 negocios recientes. Los datos personales de clientes no se exponen en este listado.</p>
            </div>
            <div className="flex w-full flex-wrap gap-2 sm:w-auto">
              <label className="relative min-w-[220px] flex-1">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#819195]"/>
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar negocio, rubro o ID" className="w-full rounded-xl border border-[#DDE7E2] py-2.5 pl-9 pr-3 text-xs outline-none focus:border-[#397D78]"/>
              </label>
              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="rounded-xl border border-[#DDE7E2] bg-white px-3 py-2.5 text-xs outline-none focus:border-[#397D78]">
                <option value="all">Todos los estados</option>
                <option value="trial">Prueba</option>
                <option value="active">Activas</option>
                <option value="internal">Internas permanentes</option>
                <option value="past_due">Pago pendiente</option>
                <option value="cancelled">Canceladas</option>
                <option value="expired">Pausadas</option>
              </select>
            </div>
          </div>

          {error && <p role="alert" className="mb-4 rounded-xl border border-[#e8c9c2] bg-[#fcf3f0] px-4 py-3 text-xs text-[#925e50]">{error}</p>}

          {loading ? (
            <div className="py-16 text-center text-sm text-[#718087]">Cargando negocios...</div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center text-sm text-[#718087]">No hay negocios que coincidan con la búsqueda.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#E7ECE9] text-[10px] uppercase tracking-[.08em] text-[#7b8b8d]">
                    <th className="px-3 py-3 font-semibold">Negocio</th>
                    <th className="px-3 py-3 font-semibold">Rubro</th>
                    <th className="px-3 py-3 font-semibold">Acceso</th>
                    <th className="px-3 py-3 font-semibold">Vigencia</th>
                    <th className="px-3 py-3 font-semibold">Clientes</th>
                    <th className="px-3 py-3 font-semibold">Reservas</th>
                    <th className="px-3 py-3 font-semibold">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF0EE]">
                  {filtered.map((business) => (
                    <tr key={business.id} className="align-top text-xs">
                      <td className="max-w-[220px] px-3 py-4">
                        <div className="font-semibold text-[#203a45]">{business.name}</div>
                        <div className="mt-1 text-[10px] text-[#879497]">/{business.slug}</div>
                        <div className="mt-1 break-all text-[9px] text-[#a0abad]">Propietario: {business.ownerId}</div>
                      </td>
                      <td className="px-3 py-4 text-[#5f7276]">{sectorLabels[business.sector || ''] || business.sector || '—'}</td>
                      <td className="px-3 py-4"><span className={\`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-semibold \${statusClass(business.subscriptionStatus)}\`}>{statusLabels[business.subscriptionStatus] || business.subscriptionStatus}</span></td>
                      <td className="px-3 py-4 text-[10px] leading-5 text-[#5f7276]">
                        {business.subscriptionStatus === 'trial' ? <>Prueba hasta: {dateLabel(business.trialEndsAt)}</> : business.subscriptionStatus === 'active' ? <>Activa hasta: {dateLabel(business.subscriptionPeriodEnd)}</> : business.subscriptionStatus === 'internal' ? 'Sin vencimiento' : 'Sin acceso'}
                        <div className="text-[#9aa5a6]">Alta: {dateLabel(business.createdAt)}</div>
                      </td>
                      <td className="px-3 py-4 tabular-nums">{business.customersCount}</td>
                      <td className="px-3 py-4 tabular-nums">{business.appointmentsCount}</td>
                      <td className="px-3 py-4">
                        <div className="flex min-w-[155px] flex-col items-start gap-1.5">
                          <button type="button" disabled={busyId === business.id || business.subscriptionStatus === 'internal'} onClick={() => void runAction(business, 'make_internal')} className="text-[10px] font-semibold text-[#397D78] underline underline-offset-2 disabled:opacity-35">Hacer permanente</button>
                          <button type="button" disabled={busyId === business.id} onClick={() => void runAction(business, 'activate_30_days')} className="text-[10px] font-semibold text-[#397D78] underline underline-offset-2 disabled:opacity-35">Activar 30 días</button>
                          <button type="button" disabled={busyId === business.id} onClick={() => void runAction(business, 'reset_trial_15_days')} className="text-[10px] font-semibold text-[#54738a] underline underline-offset-2 disabled:opacity-35">Reiniciar prueba 15 días</button>
                          <button type="button" disabled={busyId === business.id || ['expired', 'cancelled'].includes(business.subscriptionStatus)} onClick={() => void runAction(business, 'pause')} className="text-[10px] font-semibold text-[#a45f52] underline underline-offset-2 disabled:opacity-35">Pausar cuenta</button>
                        </div>
                        {busyId === business.id && <div className="mt-2 text-[9px] text-[#849396]">Actualizando...</div>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#dce7e2] bg-[#f8fbf9] p-4 text-[11px] leading-5 text-[#62777a]">
          <Users size={15} className="mt-0.5 shrink-0"/>
          El panel muestra totales de clientes y reservas, no sus fichas personales. La activación manual por 30 días es una excepción administrativa y no reemplaza el pago automático de Mercado Pago.
        </div>
      </div>
    </main>
  );
}
