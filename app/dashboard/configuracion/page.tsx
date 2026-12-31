'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/app-shell';
import { createClient } from '@/lib/supabase/client';
import {
  AlertTriangle, BellRing, CheckCircle2, LoaderCircle, MessageCircle,
  Save, ShieldCheck, Trash2,
} from 'lucide-react';

export default function DashboardSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [businessId, setBusinessId] = useState('');
  const [businessName, setBusinessName] = useState('Tu negocio');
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
          .select('id,name,whatsapp_notification_phone,whatsapp_notifications_enabled')
          .eq('owner_id', user.id)
          .maybeSingle();

        if (businessError || !business) {
          throw new Error(businessError?.message || 'No encontramos tu negocio.');
        }

        if (!active) return;
        setBusinessId(business.id);
        setBusinessName(business.name || 'Tu negocio');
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
          <p className="mt-2 text-[13px] leading-6 text-[#718087]">Revisa la seguridad de tu cuenta y administra la eliminación de tus datos.</p>
        </div>

        {loading ? (
          <div className="panel flex min-h-40 items-center justify-center gap-3 p-6 text-sm text-[#718087]">
            <LoaderCircle className="animate-spin" size={18}/> Cargando configuración...
          </div>
        ) : (
          <>
            {false && (<section className="panel p-5 sm:p-7">
              <div className="flex items-start gap-3">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#DCEBE6] text-[#397D78]">
                  <BellRing size={20}/>
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-[#172B3A]">Avisos de nuevas reservas por WhatsApp</h2>
                  <p className="mt-1 text-xs leading-5 text-[#718087]">
                    Indica dónde quieres recibir un aviso cuando una persona solicite una hora en {businessName}.
                  </p>
                </div>
              </div>

              <div className="mt-5 rounded-xl border border-[#CFE2DA] bg-[#EAF3EF] p-4">
                <div className="flex items-center gap-2 text-[11px] font-bold text-[#286B58]">
                  <MessageCircle size={15}/> ¿Para qué sirve tu número?
                </div>
                <p className="mt-2 text-[11px] leading-5 text-[#365C55]">
                  Este debe ser <strong>tu número de WhatsApp</strong> o el teléfono del negocio donde quieres recibir las notificaciones. Cuando un cliente solicite una hora, FM Digital Growth te enviará los datos de esa solicitud desde el número central de FM Digital.
                </p>
                <p className="mt-2 text-[11px] leading-5 text-[#365C55]">
                  No escribas aquí el número del cliente. Tampoco necesitas crear una cuenta de WhatsApp API ni configurar Meta por tu cuenta.
                </p>
              </div>

              <form onSubmit={saveSettings} className="mt-5 space-y-4">
                <label className="block text-[11px] font-semibold text-[#294553]">
                  Tu WhatsApp para recibir avisos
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
                    <span className="mt-1 block text-[10px] leading-5 text-[#718087]">Puedes activar o desactivar esta preferencia cuando quieras.</span>
                  </span>
                </label>

                <div className="rounded-2xl border border-[#DDE7E2] bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[11px] font-bold text-[#294553]"><MessageCircle size={15} className="text-[#25A568]"/> Ejemplo del mensaje que recibirás</div>
                    <span className="rounded-full bg-[#F0F6F3] px-2 py-1 text-[8px] font-bold text-[#397D78]">Vista previa</span>
                  </div>
                  <div className="mt-3 max-w-[420px] rounded-2xl rounded-tl-sm bg-[#E4F2E8] p-4 text-[11px] leading-5 text-[#294553]">
                    <p className="font-bold">Nueva solicitud de reserva</p>
                    <p className="mt-2">Negocio: {businessName}</p>
                    <p>Cliente: Camila Rojas</p>
                    <p>Servicio: Corte clásico</p>
                    <p>Fecha: 22 de diciembre</p>
                    <p>Hora: 16:00</p>
                    <p>Teléfono: +56 9 1234 5678</p>
                    <p className="mt-2 text-[9px] text-[#557267]">Revisa tu agenda para confirmar la solicitud.</p>
                  </div>
                  <p className="mt-2 text-[9px] leading-5 text-[#718087]">Este es un ejemplo ilustrativo. Los datos reales cambiarán según cada reserva.</p>
                </div>

                <div className="rounded-xl border border-[#E8DCC4] bg-[#FBF7ED] p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#80683F]"><ShieldCheck size={15}/> Estado de la conexión central</div>
                  <p className="mt-1 text-[11px] leading-5 text-[#786B53]">
                    La conexión oficial de FM Digital con Meta WhatsApp Business todavía debe terminar de habilitarse. Por ahora, guardar tu número y activar esta casilla registra tu preferencia, pero <strong>no comienza a enviar mensajes todavía</strong>.
                  </p>
                  <p className="mt-2 text-[11px] leading-5 text-[#786B53]">
                    Este aviso está pensado para ti, como dueño del negocio. El cliente que solicita la hora no recibe una confirmación automática desde esta configuración.
                  </p>
                </div>

                {error && <p role="alert" className="rounded-xl bg-[#f8eae7] p-3 text-xs text-[#9c5147]">{error}</p>}
                {notice && <p role="status" className="flex items-center gap-2 rounded-xl bg-[#DCEBE6] p-3 text-xs text-[#24514E]"><CheckCircle2 size={15}/>{notice}</p>}

                <button type="submit" disabled={saving} className="btn-primary w-full sm:w-auto">
                  <Save size={15}/>{saving ? 'Guardando...' : 'Guardar preferencias'}
                </button>
              </form>
            </section>

            <section className="mt-5 rounded-2xl border border-[#ead5d0] bg-white p-5 sm:p-7">
              <div className="flex items-start gap-3">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#f8eae7] text-[#a45f52]">
                  <Trash2 size={18}/>
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-semibold text-[#172B3A]">Eliminar cuenta y datos</h2>
                  <p className="mt-1 text-xs leading-5 text-[#718087]">
                    Si decides dejar de utilizar FM Digital Growth, puedes solicitar que eliminemos tu usuario y la información asociada a tu negocio.
                  </p>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-[#E8D5D0] bg-[#FDF5F3] p-4">
                <div className="flex items-center gap-2 text-[11px] font-bold text-[#8F5148]"><AlertTriangle size={15}/> La eliminación es permanente</div>
                <p className="mt-1 text-[10px] leading-5 text-[#76544E]">No podrás recuperar la cuenta ni los datos desde FM Digital Growth. Antes de continuar, guarda por tu cuenta cualquier información que quieras conservar.</p>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-[#DDE7E2] p-4">
                  <div className="text-[11px] font-bold text-[#294553]">¿Qué se eliminará?</div>
                  <ul className="mt-2 space-y-1.5 text-[10px] leading-5 text-[#718087]">
                    <li>• Tu usuario y acceso a la plataforma.</li>
                    <li>• El perfil y la información de tu negocio.</li>
                    <li>• Servicios, horarios y bloqueos.</li>
                    <li>• Clientes, reservas y notificaciones.</li>
                    <li>• Referidos y archivos asociados, como el logo.</li>
                  </ul>
                </div>
                <div className="rounded-xl border border-[#DDE7E2] p-4">
                  <div className="text-[11px] font-bold text-[#294553]">¿Qué debes hacer?</div>
                  <ol className="mt-2 space-y-1.5 text-[10px] leading-5 text-[#718087]">
                    <li>1. Abre la opción para eliminar tu cuenta.</li>
                    <li>2. Confirma tu contraseña actual.</li>
                    <li>3. Escribe <strong>ELIMINAR</strong> para confirmar.</li>
                    <li>4. El sistema procesa la solicitud y cierra tu sesión.</li>
                  </ol>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-[#DDE7E2] bg-[#F7F9F7] p-4">
                <div className="flex items-center gap-2 text-[11px] font-bold text-[#294553]"><ShieldCheck size={15}/> ¿Qué pasa con Mercado Pago?</div>
                <p className="mt-1 text-[10px] leading-5 text-[#718087]">
                  Si tu negocio tiene una suscripción vinculada, primero intentaremos cancelarla y comprobar que Mercado Pago la dejó cancelada. Si no podemos verificarlo, detendremos la eliminación y tus datos permanecerán intactos hasta que puedas reintentar el proceso.
                </p>
              </div>

              <Link href="/cuenta/eliminar" className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#ead5d0] px-4 py-2.5 text-[11px] font-semibold text-[#9c5147] transition hover:bg-[#fdf5f3] sm:w-auto">
                <Trash2 size={14}/> Revisar y eliminar mi cuenta
              </Link>
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
)}

            <section className="mt-5 rounded-2xl border border-[#ead5d0] bg-white p-5 sm:p-7">
              <div className="flex items-start gap-3">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#f8eae7] text-[#a45f52]">
                  <Trash2 size={18}/>
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-semibold text-[#172B3A]">Eliminar cuenta y datos</h2>
                  <p className="mt-1 text-xs leading-5 text-[#718087]">
                    Si decides dejar de utilizar FM Digital Growth, puedes solicitar que eliminemos tu usuario y la información asociada a tu negocio.
                  </p>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-[#E8D5D0] bg-[#FDF5F3] p-4">
                <div className="flex items-center gap-2 text-[11px] font-bold text-[#8F5148]"><AlertTriangle size={15}/> La eliminación es permanente</div>
                <p className="mt-1 text-[10px] leading-5 text-[#76544E]">No podrás recuperar la cuenta ni los datos desde FM Digital Growth. Antes de continuar, guarda por tu cuenta cualquier información que quieras conservar.</p>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-[#DDE7E2] p-4">
                  <div className="text-[11px] font-bold text-[#294553]">¿Qué se eliminará?</div>
                  <ul className="mt-2 space-y-1.5 text-[10px] leading-5 text-[#718087]">
                    <li>• Tu usuario y acceso a la plataforma.</li>
                    <li>• El perfil y la información de tu negocio.</li>
                    <li>• Servicios, horarios y bloqueos.</li>
                    <li>• Clientes, reservas y notificaciones.</li>
                    <li>• Referidos y archivos asociados, como el logo.</li>
                  </ul>
                </div>
                <div className="rounded-xl border border-[#DDE7E2] p-4">
                  <div className="text-[11px] font-bold text-[#294553]">¿Qué debes hacer?</div>
                  <ol className="mt-2 space-y-1.5 text-[10px] leading-5 text-[#718087]">
                    <li>1. Abre la opción para eliminar tu cuenta.</li>
                    <li>2. Confirma tu contraseña actual.</li>
                    <li>3. Escribe <strong>ELIMINAR</strong> para confirmar.</li>
                    <li>4. El sistema procesa la solicitud y cierra tu sesión.</li>
                  </ol>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-[#DDE7E2] bg-[#F7F9F7] p-4">
                <div className="flex items-center gap-2 text-[11px] font-bold text-[#294553]"><ShieldCheck size={15}/> ¿Qué pasa con Mercado Pago?</div>
                <p className="mt-1 text-[10px] leading-5 text-[#718087]">
                  Si tu negocio tiene una suscripción vinculada, primero intentaremos cancelarla y comprobar que Mercado Pago la dejó cancelada. Si no podemos verificarlo, detendremos la eliminación y tus datos permanecerán intactos hasta que puedas reintentar el proceso.
                </p>
              </div>

              <Link href="/cuenta/eliminar" className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#ead5d0] px-4 py-2.5 text-[11px] font-semibold text-[#9c5147] transition hover:bg-[#fdf5f3] sm:w-auto">
                <Trash2 size={14}/> Revisar y eliminar mi cuenta
              </Link>
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
