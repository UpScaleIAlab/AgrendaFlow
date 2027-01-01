'use client';

import { useEffect, useState } from 'react';
import { BellRing, BellOff, CheckCircle2, Smartphone } from 'lucide-react';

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

export function PushNotificationsControl() {
  const [state, setState] = useState<PushState>('checking');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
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
  const description = state === 'not-configured'
    ? 'La activación de avisos estará disponible cuando se complete la configuración del servicio.'
    : state === 'subscribed'
    ? 'Recibirás avisos aunque no tengas la agenda abierta.'
    : state === 'ios-install'
      ? 'En iPhone o iPad, agrega FM Digital Growth a la pantalla de inicio y abre la app desde su icono.'
      : state === 'unsupported'
        ? 'Este navegador no admite notificaciones push. Prueba con otro navegador.'
        : state === 'denied'
          ? 'Los permisos están bloqueados. Habilita las notificaciones en la configuración del navegador.'
          : state === 'checking'
            ? 'Comprobando este dispositivo…'
            : 'Activa los avisos para enterarte cuando llegue una nueva reserva.';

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
            <button type="button" onClick={() => void disable()} disabled={busy} className="mt-2 inline-flex min-h-9 items-center rounded-lg border border-[#D7E5DF] bg-white px-3 text-[11px] font-semibold text-[#294553] disabled:opacity-50">
              {busy ? 'Actualizando…' : 'Desactivar en este dispositivo'}
            </button>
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
