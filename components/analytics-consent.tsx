'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
  }
}

const CONSENT_KEY = 'fmdg:privacy-consent:v1';
const GA_ID = process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID?.trim() || '';
const META_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID?.trim() || '';

type Consent = { analytics: boolean; marketing: boolean; savedAt: string };

function loadStoredConsent(): Consent | null {
  try {
    const raw = window.localStorage.getItem(CONSENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Consent>;
    return {
      analytics: parsed.analytics === true,
      marketing: parsed.marketing === true,
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : '',
    };
  } catch {
    return null;
  }
}

function clearOptionalCookies() {
  const existing = document.cookie.split(';').map(part => part.trim().split('=')[0]);
  const names = new Set([
    ...existing.filter(name => name.startsWith('_ga') || name.startsWith('_gid') || name.startsWith('_gat')),
    ...existing.filter(name => name === '_fbp' || name === '_fbc' || name === '_gcl_au'),
  ]);
  for (const name of names) {
    document.cookie = name + '=; Max-Age=0; Path=/; SameSite=Lax';
    document.cookie = name + '=; Max-Age=0; Path=/; Domain=' + window.location.hostname + '; SameSite=Lax';
  }
}

export function AnalyticsConsent() {
  const pathname = usePathname();
  const [consent, setConsent] = useState<Consent | null>(null);
  const [visible, setVisible] = useState(false);
  const [manage, setManage] = useState(false);
  const [analyticsChoice, setAnalyticsChoice] = useState(false);
  const [marketingChoice, setMarketingChoice] = useState(false);
  const [gaInitialized, setGaInitialized] = useState(false);
  const [metaInitialized, setMetaInitialized] = useState(false);

  useEffect(() => {
    const stored = loadStoredConsent();
    setConsent(stored);
    if (!stored && (GA_ID || META_ID)) setVisible(true);

    const openPreferences = () => {
      const latest = loadStoredConsent();
      setAnalyticsChoice(latest?.analytics === true);
      setMarketingChoice(latest?.marketing === true);
      setManage(true);
      setVisible(true);
    };
    window.addEventListener('fmdg:open-privacy-settings', openPreferences);
    return () => window.removeEventListener('fmdg:open-privacy-settings', openPreferences);
  }, []);

  useEffect(() => {
    if (!consent?.analytics || !GA_ID) {
      document.getElementById('fmdg-google-analytics')?.remove();
      setGaInitialized(false);
      return;
    }
    if (gaInitialized) return;

    window.dataLayer = window.dataLayer || [];
    window.gtag = function (...args: unknown[]) { window.dataLayer?.push(args); };
    window.gtag('js', new Date());
    window.gtag('config', GA_ID, { send_page_view: false });

    const script = document.createElement('script');
    script.id = 'fmdg-google-analytics';
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA_ID);
    document.head.appendChild(script);
    setGaInitialized(true);
  }, [consent?.analytics, gaInitialized]);

  useEffect(() => {
    if (!consent?.marketing || !META_ID) {
      window.fbq?.('consent', 'revoke');
      document.getElementById('fmdg-meta-pixel')?.remove();
      setMetaInitialized(false);
      return;
    }
    if (metaInitialized) return;

    const queuedFbq = function (...args: unknown[]) {
      const fn = queuedFbq as typeof queuedFbq & { callMethod?: (...values: unknown[]) => void; queue: unknown[][] };
      if (fn.callMethod) fn.callMethod(...args);
      else fn.queue.push(args);
    } as typeof window.fbq & { queue: unknown[][]; callMethod?: (...values: unknown[]) => void };
    queuedFbq.queue = [];
    window.fbq = queuedFbq;
    window.fbq('init', META_ID);
    window.fbq('consent', 'grant');

    const script = document.createElement('script');
    script.id = 'fmdg-meta-pixel';
    script.async = true;
    script.src = 'https://connect.facebook.net/en_US/fbevents.js';
    document.head.appendChild(script);
    setMetaInitialized(true);
  }, [consent?.marketing, metaInitialized]);

  useEffect(() => {
    if (consent?.analytics && window.gtag) window.gtag('event', 'page_view', { page_path: pathname });
    if (consent?.marketing && window.fbq) window.fbq('track', 'PageView');
  }, [pathname, consent?.analytics, consent?.marketing]);

  function save(next: { analytics: boolean; marketing: boolean }) {
    const value: Consent = { ...next, savedAt: new Date().toISOString() };
    try { window.localStorage.setItem(CONSENT_KEY, JSON.stringify(value)); } catch {}
    if (!value.analytics) document.getElementById('fmdg-google-analytics')?.remove();
    if (!value.marketing) {
      window.fbq?.('consent', 'revoke');
      document.getElementById('fmdg-meta-pixel')?.remove();
    }
    if (!value.analytics || !value.marketing) clearOptionalCookies();
    setConsent(value);
    setVisible(false);
    setManage(false);
  }

  if (!GA_ID && !META_ID) return null;

  return visible ? (
    <div className="fixed inset-x-3 bottom-3 z-[100] mx-auto max-w-2xl rounded-2xl border border-[#DDE7E2] bg-white p-4 shadow-2xl sm:inset-x-auto sm:bottom-5 sm:w-[min(94vw,680px)] sm:p-5" role="dialog" aria-label="Preferencias de privacidad">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-[#172B3A]">Tu privacidad importa</h2>
          <p className="mt-1 text-[11px] leading-5 text-[#596B70]">Utilizamos almacenamiento esencial para que la agenda funcione. Con tu permiso, medimos visitas y campañas mediante analítica y marketing. No enviamos nombres, teléfonos ni RUT a estas plataformas.</p>
        </div>
        {manage && <button type="button" onClick={() => { setManage(false); setVisible(false); }} className="text-xs text-[#718087] underline">Cerrar</button>}
      </div>
      {manage && (
        <div className="mt-4 space-y-3 rounded-xl bg-[#F7F9F7] p-3">
          <label className="flex items-center justify-between gap-3 text-xs font-medium text-[#294553]">Analítica (Google Analytics 4)<input type="checkbox" checked={analyticsChoice} onChange={e => setAnalyticsChoice(e.target.checked)} className="h-4 w-4 accent-[#397D78]"/></label>
          <label className="flex items-center justify-between gap-3 text-xs font-medium text-[#294553]">Marketing (Meta Pixel)<input type="checkbox" checked={marketingChoice} onChange={e => setMarketingChoice(e.target.checked)} className="h-4 w-4 accent-[#397D78]"/></label>
          <button type="button" onClick={() => save({ analytics: analyticsChoice, marketing: marketingChoice })} className="btn-primary w-full">Guardar preferencias</button>
        </div>
      )}
      {!manage && (
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={() => save({ analytics: true, marketing: true })} className="btn-primary">Aceptar analítica y marketing</button>
          <button type="button" onClick={() => save({ analytics: false, marketing: false })} className="btn-secondary">Rechazar opcionales</button>
          <button type="button" onClick={() => { const stored = loadStoredConsent(); setAnalyticsChoice(stored?.analytics === true); setMarketingChoice(stored?.marketing === true); setManage(true); }} className="btn-secondary">Configurar</button>
        </div>
      )}
    </div>
  ) : null;
}
