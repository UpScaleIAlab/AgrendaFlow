'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/app-shell';
import { createClient } from '@/lib/supabase/client';
import { BellRing, CheckCircle2, LoaderCircle, Save, ShieldCheck, Trash2 } from 'lucide-react';

export default function DashboardSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [businessId, setBusinessId] = useState('');
  const [phone, setPhone] = useState('');
  const [enabled, setEnabled] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const supabase = createClient();
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        if (userError || !user) throw new Error('Inicia sesión para consultar la configuración.');

        const { data: business, error: businessError } = await supabase
          .from('businesses')
          .select('id,whatsapp_notification_phone,whatsapp_notifications_enabled')
          .eq('owner_id', user.id)
          .maybeSingle();

        if (businessError || !business) {
          throw new Error(businessError?.message || 'No encontramos tu negocio.');
        }

        if (!active) return;
        setBusinessId(business.id);
        setPhone(business.whatsapp_notification_phone ? '+' + business.whatsapp_notification_phone : '');
        setEnabled(Boolean(business.whatsapp_notifications_enabled));
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'No pudimos cargar la configuración.');
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => { active = false; };
  }, []);

  async function saveSettings(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');

    const normalizedPhone = phone.replace(/\D/g, '');
    if (enabled && !/^[1-9][0-9]{7,14}$/.test(normalizedPhone)) {
      setError('Ingresa un teléfono válido con código de país. Ejemplo Chile: +56912345678.');
      setSaving(false);
      return;
    }

    try {
      const supabase = createClient();
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) throw new Error('Tu sesión venció. Inicia sesión nuevamente.');

      const { error: saveError } = await supabase
        .from('businesses')
        .update({
          whatsapp_notification_phone: normalizedPhone || null,
          whatsapp_notifications_enabled: enabled,
        })
        .eq('id', businessId)
        .eq('owner_id', user.id);

      if (saveError) throw saveError;
      setPhone(normalizedPhone ? '+' + normalizedPhone : '');
      setNotice('Tus preferencias quedaron guardadas.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos guardar tus preferencias.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell>
      <div className="account-settings mx-auto max-w-3xl">
        <div className="mb-6 sm:mb-8">
          <div className="eyebrow">Tu espacio de trabajo</div>
          <h1 className="mt-2 text-[30px] font-semibold tracking-[-.045em] sm:text-[36px]">Configuración</h1>
          <p className="mt-2 text-[13px] leading-6 text-[#718087]">Administra las preferencias de notificación y la seguridad de tu cuenta.</p>
        </div>

        {loading ? (
          <div className="panel flex min-h-40 items-center justify-center gap-3 p-6 text-sm text-[#718087]">
            <LoaderCircle className="animate-spin" size={18}/> Cargando configuración...
          </div>
        ) : (
          <>
            <section className="panel p-5 sm:p-7">
              <div className="flex items-start gap-3">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#DCEBE6] text-[#397D78]">
                  <BellRing size={20}/>
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-[#172B3A]">Avisos de nuevas reservas por WhatsApp</h2>
                  <p className="mt-1 text-xs leading-5 text-[#718087]">
                    Define el número al que se enviarán los avisos cuando un cliente solicite una hora en tu agenda.
                  </p>
                </div>
              </div>

              <form onSubmit={saveSettings} className="mt-6 space-y-4">
                <label className="block text-[11px] font-semibold text-[#294553]">
                  Número WhatsApp para recibir avisos
                  <input
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    className="field mt-1.5"
                    placeholder="+56912345678"
                    value={phone}
                    onChange={event => setPhone(event.target.value)}
                    aria-describedby="whatsapp-phone-help"
                  />
                  <span id="whatsapp-phone-help" className="mt-1.5 block text-[10px] font-normal leading-5 text-[#718087]">
                    Incluye el código de país. Para Chile, por ejemplo: +56 9 1234 5678.
                  </span>
                </label>

                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#DDE7E2] bg-[#F7F9F7] p-4">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 shrink-0 accent-[#397D78]"
                    checked={enabled}
                    onChange={event => setEnabled(event.target.checked)}
                  />
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-[#172B3A]">Quiero recibir avisos de nuevas reservas por WhatsApp.</span>
                    <span className="mt-1 block text-[10px] leading-5 text-[#718087]">Puedes desactivar esta preferencia cuando quieras. FM Digital Growth enviará avisos solo cuando la conexión de WhatsApp Business esté configurada.</span>
                  </span>
                </label>

                {error && <p role="alert" className="rounded-xl bg-[#f8eae7] p-3 text-xs text-[#9c5147]">{error}</p>}
                {notice && <p role="status" className="flex items-center gap-2 rounded-xl bg-[#DCEBE6] p-3 text-xs text-[#24514E]"><CheckCircle2 size={15}/>{notice}</p>}

                <div className="rounded-xl border border-[#DDE7E2] p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#294553]"><ShieldCheck size={15}/> Estado de la conexión</div>
                  <p className="mt-1 text-[11px] leading-5 text-[#718087]">
                    La conexión con Meta WhatsApp Business API todavía requiere credenciales y una plantilla de mensaje aprobada. Guardar esta preferencia no activa envíos hasta completar esa configuración.
                  </p>
                </div>

                <button type="submit" disabled={saving} className="btn-primary w-full sm:w-auto">
                  <Save size={15}/>{saving ? 'Guardando...' : 'Guardar preferencias'}
                </button>
              </form>
            </section>

            <section className="mt-5 rounded-2xl border border-[#ead5d0] bg-white p-5 sm:p-6">
              <div className="flex items-start gap-3">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#f8eae7] text-[#a45f52]">
                  <Trash2 size={18}/>
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-sm font-semibold text-[#172B3A]">Eliminar cuenta y datos</h2>
                  <p className="mt-1 text-xs leading-5 text-[#718087]">
                    Elimina tu usuario, negocio, servicios, horarios, clientes, reservas, referidos y archivos asociados. La acción no se puede deshacer.
                  </p>
                  <Link href="/cuenta/eliminar" className="mt-4 inline-flex min-h-10 items-center justify-center rounded-xl border border-[#ead5d0] px-4 py-2 text-[11px] font-semibold text-[#9c5147] transition hover:bg-[#fdf5f3]">
                    Revisar eliminación de cuenta
                  </Link>
                </div>
              </div>
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
