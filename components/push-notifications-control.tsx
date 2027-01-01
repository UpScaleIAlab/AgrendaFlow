'use client';

import { useEffect, useState } from 'react';
import { BellRing, BellOff, CheckCircle2, Smartphone, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

type PushState = 'checking' | 'available' | 'subscribed' | 'unsupported' | 'denied' | 'ios-install' | 'not-configured' | 'error';

function base64UrlToBytes(value: string): Uint8Array {
  const padding = '='.repeat((4 - value.length % 4) % 4);
  const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  const bytes = new Uint8Array(raw.length);
  for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index);
  return bytes;
}

function isIOSDevice() {
  return /iPhone|iPad|iPod/i.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function isInstalledWebApp() {
  return window.matchMedia('(display-mode: standalone)').matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

const PROMPT_DISMISSED_PREFIX = 'fmdg:push-permission-prompt-dismissed:v1:';

type PushNotificationsControlProps = {
  autoPrompt?: boolean;
};

export function PushNotificationsControl({ autoPrompt = false }: PushNotificationsControlProps) {
  const [state, setState] = useState<PushState>('checking');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [promptOpen, setPromptOpen] = useState(false);
  const [promptStorageKey, setPromptStorageKey] = useState('');
  const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

  useEffect(() => {
    let active = true;
    const check = async () => {
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
        if (active) setState('unsupported');
        return;
      }
      if (!vapidKey) {
        if (active) {
          setState('not-configured');
          setMessage('Las notificaciones push aún no están configuradas en este entorno.');
        }
        return;
      }
      if (Notification.permission === 'denied') {
        if (active) setState('denied');
        return;
      }
      if (isIOSDevice() && !isInstalledWebApp()) {
        if (active) setState('ios-install');
        return;
      }
      try {
        const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
        const subscription = await registration.pushManager.getSubscription();
        if (subscription) {
          const response = await fetch('/api/push/subscriptions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ subscription: subscription.toJSON() }),
          });
          if (!response.ok) throw new Error('No pudimos sincronizar este dispositivo.');
          if (active) setState('subscribed');
        } else if (active) {
          setState('available');
        }
      } catch {
        if (active) {
          setState('error');
          setMessage('No pudimos preparar las notificaciones en este dispositivo.');
        }
      }
    };
    void check();
    return () => { active = false; };
  }, [vapidKey]);

  // Show the invitation only after the device is confirmed eligible. The
  // browser's native permission dialog is still opened by the explicit CTA.
  useEffect(() => {
    if (!autoPrompt || (state !== 'available' && state !== 'ios-install')) return;

    let active = true;
    const maybeShowPrompt = async () => {
      const { data: { user }, error } = await createClient().auth.getUser();
      if (!active || error || !user) return;

      const storageKey = PROMPT_DISMISSED_PREFIX + user.id;
      try {
        if (window.sessionStorage.getItem(storageKey) === '1') return;
      } catch {
        // If session storage is unavailable, keep the in-memory prompt usable.
      }

      if ('Notification' in window && Notification.permission === 'denied') return;
      if (active) {
        setPromptStorageKey(storageKey);
        setPromptOpen(true);
      }
    };

    void maybeShowPrompt();
    return () => { active = false; };
  }, [autoPrompt, state]);

  const dismissPrompt = () => {
    if (promptStorageKey) {
      try {
        window.sessionStorage.setItem(promptStorageKey, '1');
      } catch {
        // The invitation is still dismissed for this render.
      }
    }
    setPromptOpen(false);
  };

  const activate = async () => {
    setBusy(true);
    setMessage('');
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
        setState('unsupported');
        return;
      }
      if (!vapidKey) {
        setState('not-configured');
        setMessage('Las notificaciones push aún no están configuradas en este entorno.');
        return;
      }
      if (isIOSDevice() && !isInstalledWebApp()) {
        setState('ios-install');
        return;
      }

      // Permission is requested only after an explicit tap by the user.
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setState(permission === 'denied' ? 'denied' : 'available');
        if (permission === 'denied') setPromptOpen(false);
        setMessage(permission === 'denied'
          ? 'El navegador bloqueó los avisos. Habilítalos en los permisos del sitio.'
          : 'Aún no has autorizado las notificaciones.');
        return;
      }
      const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      const existing = await registration.pushManager.getSubscription();
      const subscription = existing || await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: base64UrlToBytes(vapidKey) as BufferSource,
      });
      const response = await fetch('/api/push/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription: subscription.toJSON() }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'No pudimos activar los avisos.');
      setState('subscribed');
      setMessage('Este dispositivo recibirá avisos cuando llegue una nueva solicitud de reserva.');
      setPromptOpen(false);
    } catch (error) {
      setState('error');
      setMessage(error instanceof Error ? error.message : 'No pudimos activar las notificaciones.');
    } finally {
      setBusy(false);
    }
  };

  const disable = async () => {
    setBusy(true);
    setMessage('');
    try {
      const registration = await navigator.serviceWorker.getRegistration('/');
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        const endpoint = subscription.endpoint;
        await subscription.unsubscribe();
        const response = await fetch('/api/push/subscriptions', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint }),
        });
        if (!response.ok) throw new Error('No pudimos actualizar el registro del servidor.');
      }
      setState('available');
      setMessage('Los avisos push quedaron desactivados en este dispositivo.');
    } catch (error) {
      setState('error');
      setMessage(error instanceof Error ? error.message : 'No pudimos desactivar las notificaciones.');
    } finally {
      setBusy(false);
    }
  };
  const testNotification = async () => {
    setBusy(true);
    setMessage('');
    try {
      let registration = await navigator.serviceWorker.getRegistration('/');
      if (!registration) {
        registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      }
      await navigator.serviceWorker.ready;

      await registration.showNotification('Prueba de FM Digital Growth', {
        body: 'Si este aviso aparece como ventana emergente, las alertas de este dispositivo están habilitadas.',
        icon: '/notification-icon.svg',
        badge: '/notification-badge.svg',
        tag: 'fmdg-test-alert-' + Date.now(),
        renotify: true,
        requireInteraction: true,
        vibrate: [160, 80, 160],
        timestamp: Date.now(),
        actions: [{ action: 'open-agenda', title: 'Abrir agenda' }],
        data: { url: '/dashboard' },
      });

      setMessage('Prueba enviada. Si solo aparece al desplegar las notificaciones, revisa los avisos emergentes de Chrome y Android.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'No pudimos mostrar la notificación de prueba.');
    } finally {
      setBusy(false);
    }
  };

  const description = state === 'not-configured'
    ? 'La activación de avisos estará disponible cuando se complete la configuración del servicio.'
    : state === 'subscribed'
    ? 'Recibirás avisos aunque no tengas la agenda abierta. La aparición como ventana emergente también depende de los ajustes del teléfono.'
    : state === 'ios-install'
      ? 'En iPhone o iPad, agrega FM Digital Growth a la pantalla de inicio y abre la app desde su icono.'
      : state === 'unsupported'
        ? 'Este navegador no admite notificaciones push. Prueba con otro navegador.'
        : state === 'denied'
          ? 'Los permisos están bloqueados. Habilita las notificaciones en la configuración del navegador.'
          : state === 'checking'
            ? 'Comprobando este dispositivo…'
            : 'Activa los avisos para enterarte cuando llegue una nueva reserva.';

  if (autoPrompt) {
    if (!promptOpen) return null;

    const installRequired = state === 'ios-install';
    return (
      <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-[#10232C]/55 p-4 backdrop-blur-sm">
        <section
          role="dialog"
          aria-modal="true"
          aria-labelledby="push-permission-title"
          aria-describedby="push-permission-description"
          className="relative w-full max-w-md rounded-3xl border border-[#DDE7E2] bg-white p-6 shadow-2xl sm:p-8"
        >
          <button
            type="button"
            onClick={dismissPrompt}
            aria-label="Cerrar invitación de notificaciones"
            className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full text-[#718087] transition hover:bg-[#F5F7F4] hover:text-[#172B3A]"
          >
            <X size={18}/>
          </button>
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#DCEBE6] text-[#286B58]">
            {installRequired ? <Smartphone size={25}/> : <BellRing size={25}/>}
          </div>
          <p className="mt-5 text-center text-[10px] font-bold uppercase tracking-[.18em] text-[#397D78]">
            FM Digital Growth
          </p>
          <h2 id="push-permission-title" className="mt-2 text-center text-2xl font-semibold tracking-[-.04em] text-[#172B3A]">
            {installRequired ? 'Activa los avisos desde tu iPhone' : 'Recibe tus nuevas reservas al instante'}
          </h2>
          <p id="push-permission-description" className="mt-3 text-center text-sm leading-6 text-[#718087]">
            {installRequired
              ? 'Para recibir notificaciones en iPhone o iPad, primero agrega FM Digital Growth a tu pantalla de inicio y abre la agenda desde ese icono.'
              : 'Te avisaremos cuando llegue una nueva solicitud de reserva, incluso cuando no tengas la agenda abierta. La activación se realiza una sola vez por dispositivo.'}
          </p>
          {message && (
            <p role="status" className="mt-4 rounded-xl bg-[#FBF3F1] p-3 text-left text-xs leading-5 text-[#9c5147]">
              {message}
            </p>
          )}
          {installRequired ? (
            <button
              type="button"
              onClick={dismissPrompt}
              className="mt-6 min-h-12 w-full rounded-xl border border-[#DDE7E2] bg-[#F5F7F4] px-4 text-sm font-semibold text-[#294553] transition hover:bg-[#EAF1ED]"
            >
              Entendido
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void activate()}
              disabled={busy}
              className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#172B3A] px-4 text-sm font-semibold text-white transition hover:bg-[#24465A] disabled:cursor-wait disabled:opacity-60"
            >
              <BellRing size={17}/>
              {busy ? 'Activando notificaciones…' : 'Activar notificaciones'}
            </button>
          )}
          {!installRequired && (
            <p className="mt-3 text-center text-[10px] leading-5 text-[#929b98]">
              El navegador solo pedirá permiso cuando pulses el botón. Puedes elegir «Ahora no» y activarlas más tarde desde la campana.
            </p>
          )}
          <button
            type="button"
            onClick={dismissPrompt}
            className="mt-3 min-h-10 w-full text-xs font-semibold text-[#718087] transition hover:text-[#294553]"
          >
            Ahora no
          </button>
        </section>
      </div>
    );
  }

  return (
    <div className="push-notifications-control mx-3 my-3 rounded-xl border border-[#DDE7E2] bg-[#F5F7F4] p-3">
      <div className="flex items-start gap-2.5">
        <div className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#DCEBE6] text-[#286B58]">
          {state === 'subscribed' ? <CheckCircle2 size={17}/> : state === 'denied' ? <BellOff size={17}/> : <BellRing size={17}/>}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-semibold text-[#172B3A]">Avisos en este dispositivo</p>
          <p className="mt-0.5 text-[11px] leading-5 text-[#55676E]">{description}</p>
          {message && <p role="status" className="mt-1 text-[11px] leading-5 text-[#286B58]">{message}</p>}
          {state === 'subscribed' ? (
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" onClick={() => void testNotification()} disabled={busy} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#286B58] px-3 text-[11px] font-semibold text-white disabled:opacity-50">
                <BellRing size={13}/>{busy ? 'Enviando…' : 'Probar alerta'}
              </button>
              <button type="button" onClick={() => void disable()} disabled={busy} className="inline-flex min-h-11 items-center rounded-lg border border-[#D7E5DF] bg-white px-3 text-[11px] font-semibold text-[#294553] disabled:opacity-50">
                {busy ? 'Actualizando…' : 'Desactivar en este dispositivo'}
              </button>
            </div>
          ) : state === 'available' || state === 'error' ? (
            <button type="button" onClick={() => void activate()} disabled={busy} className="mt-2 inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#286B58] px-3 text-[11px] font-semibold text-white disabled:opacity-50">
              <BellRing size={13}/>{busy ? 'Activando…' : 'Activar notificaciones'}
            </button>
          ) : state === 'ios-install' ? (
            <p className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-[#286B58]"><Smartphone size={13}/> Compartir → Añadir a pantalla de inicio</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
