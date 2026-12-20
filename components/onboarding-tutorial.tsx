'use client';

import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CalendarCheck, CalendarClock, CheckCircle2, ExternalLink, Gift, MessageCircle, Scissors, ShieldCheck, X } from 'lucide-react';

type TutorialSection = {
  id: string;
  title: string;
  intro: string;
  href: string;
  action: string;
  icon: typeof CalendarCheck;
  instructions: { title: string; description: string }[];
  note?: string;
};

type Props = {
  open: boolean;
  required?: boolean;
  onClose: () => void;
  onFinish?: () => void;
  userId?: string;
  businessName: string;
};

const shortLabels: Record<string, string> = { services: 'Servicios', hours: 'Horarios', agenda: 'Agenda', referrals: 'Referidos', settings: 'Cuenta' };

const sections: TutorialSection[] = [
  {
    id: 'services',
    title: 'Agrega tus servicios',
    intro: 'Primero dile a tus clientes qué servicios pueden reservar. Solo tienes que completar los datos y guardar.',
    href: '/dashboard/servicios',
    action: 'Abrir Servicios',
    icon: Scissors,
    instructions: [
      { title: 'Pulsa “Agregar servicio”.', description: 'Encontrarás el botón en la parte superior de Mis servicios. Se abrirá el formulario para crear uno nuevo.' },
      { title: 'Escribe el nombre del servicio.', description: 'Usa un nombre fácil de reconocer, por ejemplo: “Corte clásico” o “Manicure permanente”.' },
      { title: 'Indica la duración y el valor real.', description: 'En Duración escribe cuántos minutos necesitas para realizarlo. En Precio ingresa lo que cobras en pesos chilenos.' },
      { title: 'Mantén marcada “Disponible para reservas”.', description: 'Es importante que la casilla quede activa. Si la desactivas, el servicio no aparecerá en la lista y tus clientes no podrán solicitar una hora para él.' },
      { title: 'Pulsa “Guardar servicio” y listo.', description: 'El servicio quedará guardado y disponible para que tus clientes lo seleccionen al reservar.' },
    ],
    note: 'Puedes editar o pausar un servicio cuando lo necesites. Si ya tiene reservas asociadas, es mejor pausarlo para conservar el historial.',
  },
  {
    id: 'hours',
    title: 'Configura tus horarios',
    intro: 'Indica los días y las horas en que realmente puedes atender. Así tus clientes solo verán espacios disponibles.',
    href: '/dashboard/horarios',
    action: 'Abrir Horarios',
    icon: CalendarClock,
    instructions: [
      { title: 'Activa los días en que atiendes.', description: 'Marca la casilla de lunes, martes, miércoles y los demás días que trabajes. Deja desmarcados tus días libres.' },
      { title: 'Completa “Desde” y “Hasta”.', description: 'Escribe la hora de apertura y la hora de cierre para cada día activo. Por ejemplo, desde las 09:00 hasta las 18:00.' },
      { title: 'Pulsa “Guardar horarios”.', description: 'No olvides guardar. Los cambios se aplicarán a las horas que tus clientes podrán solicitar.' },
      { title: 'Agrega bloqueos cuando no puedas atender.', description: 'En “Bloquear un horario” pulsa “Agregar bloqueo”. Puedes bloquear una fecha puntual o repetirlo cada semana, por ejemplo, para tu hora de colación.' },
    ],
    note: 'Antes de crear un bloqueo, revisa que no tengas una reserva confirmada para ese mismo horario.',
  },
  {
    id: 'agenda',
    title: 'Administra tus reservas',
    intro: 'Cuando un cliente solicite una hora, la solicitud aparecerá en Mi agenda. Tú podrás revisarla y gestionarla.',
    href: '/dashboard',
    action: 'Abrir Mi agenda',
    icon: CalendarCheck,
    instructions: [
      { title: 'Revisa las solicitudes pendientes.', description: 'Observa el nombre del cliente, el servicio, la fecha y la hora que solicitó.' },
      { title: 'Confirma cuando todo esté correcto.', description: 'Usa la opción de confirmar para dejar la reserva confirmada. Si necesitas cambiar algún dato, utiliza editar.' },
      { title: 'Cancela solo cuando sea necesario.', description: 'Si la atención no se realizará, cancela la reserva para mantener tu agenda actualizada.' },
    ],
    note: 'Una solicitud nueva queda pendiente hasta que tú la revises y confirmes.',
  },
  {
    id: 'referrals',
    title: 'Invita negocios y gana 1 mes gratis',
    intro: 'Recomienda FM Digital Growth a otros negocios. Si cumplen las condiciones del programa, recibes un mes de beneficio.',
    href: '/dashboard/referidos',
    action: 'Abrir Referidos',
    icon: Gift,
    instructions: [
      { title: 'Copia tu enlace personal.', description: 'En Referidos encontrarás tu código y el botón para copiar o compartir tu invitación por WhatsApp.' },
      { title: 'El invitado debe registrarse desde tu enlace.', description: 'Comparte el enlace antes de que cree su cuenta. Si se registra sin usarlo, no podremos asociar la invitación después.' },
      { title: 'Espera su primer pago aprobado.', description: 'El negocio invitado tiene 15 días de prueba. El referido se califica cuando Mercado Pago confirma su primer pago de suscripción.' },
      { title: 'Recibe tu mes de beneficio.', description: 'Cuando el primer pago queda confirmado, recibes un mes gratis. Puedes revisar el estado de tus invitaciones y tus meses disponibles en esta sección.' },
    ],
    note: 'La invitación debe ser para un negocio nuevo. No se aceptan autorreferidos ni cuentas que utilicen el mismo correo.',
  },
  {
    id: 'settings',
    title: 'WhatsApp y tus datos',
    intro: 'En Configuración puedes registrar dónde recibir avisos de nuevas reservas y revisar cómo eliminar tu cuenta si algún día decides dejar de usar el servicio.',
    href: '/dashboard/configuracion',
    action: 'Abrir Configuración',
    icon: ShieldCheck,
    instructions: [
      { title: 'Escribe tu propio número de WhatsApp.', description: 'Ingresa el número donde tú, como responsable del negocio, quieres recibir los avisos. Incluye el código de país; para Chile, +56 9 1234 5678.' },
      { title: 'Activa la casilla y guarda tus preferencias.', description: 'Ese número será el destinatario. El aviso saldrá desde el número central de FM Digital; no ingreses el teléfono de tus clientes.' },
      { title: 'Conoce el alcance del aviso.', description: 'El mensaje informará que llegó una nueva solicitud e incluirá cliente, servicio, fecha y hora. La conexión central de WhatsApp todavía debe habilitarse; guardar el número no activa envíos por ahora.' },
      { title: 'Revisa “Eliminar cuenta y datos”.', description: 'La eliminación es permanente e incluye tu usuario y los datos asociados al negocio, como servicios, horarios, clientes, reservas y archivos. Se te pedirá confirmar tu contraseña y escribir ELIMINAR.' },
    ],
    note: 'Si tienes una suscripción de Mercado Pago, primero se intentará cancelar y verificar. Si no se puede confirmar la cancelación, la eliminación se detiene y tus datos permanecen.',
  },
];

export function OnboardingTutorial({ open, required = false, onClose, onFinish, userId = '', businessName }: Props) {
  const [index, setIndex] = useState(0);
  const progressKey = userId ? 'fmdg:tutorial:v7:progress:' + userId : '';
  const section = sections[index];
  const Icon = section.icon;

  useEffect(() => {
    if (!open) return;
    if (progressKey) {
      try {
        const saved = Number(window.localStorage.getItem(progressKey));
        setIndex(Number.isInteger(saved) && saved >= 0 && saved < sections.length ? saved : 0);
        return;
      } catch {}
    }
    setIndex(0);
  }, [open, progressKey]);

  const moveTo = (next: number) => {
    const safe = Math.max(0, Math.min(sections.length - 1, next));
    setIndex(safe);
    if (progressKey) {
      try { window.localStorage.setItem(progressKey, String(safe)); } catch {}
    }
  };

  const finish = () => {
    if (progressKey) {
      try { window.localStorage.removeItem(progressKey); } catch {}
    }
    onFinish?.();
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-[#10232C]/70 p-0 backdrop-blur-sm sm:p-4" role="dialog" aria-modal="true" aria-labelledby="guide-title">
      <section className="flex h-[100dvh] max-h-[100dvh] w-full flex-col overflow-hidden bg-[#F5F7F4] sm:h-auto sm:max-h-[88dvh] sm:max-w-[680px] sm:rounded-[22px] sm:border sm:border-[#DDE7E2] sm:shadow-2xl">
        <header className="shrink-0 bg-[#172B3A] px-4 py-3.5 text-white sm:px-5 sm:py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[8px] font-bold uppercase tracking-[.15em] text-[#A9D1C7]">FM Digital Growth · Tutorial</div>
              <h2 id="guide-title" className="mt-1 truncate text-[15px] font-semibold">{businessName || 'Tu negocio'}</h2>
              <p className="mt-1 text-[10px] text-white/65">Aprende lo esencial para comenzar a recibir reservas.</p>
            </div>
            {!required && <button type="button" onClick={onClose} aria-label="Cerrar tutorial" className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/20 hover:bg-white/10"><X size={16}/></button>}
          </div>
          <div className="mt-4 flex gap-1.5" aria-label={'Sección ' + (index + 1) + ' de ' + sections.length}>
            {sections.map((item, i) => <button key={item.id} type="button" onClick={() => moveTo(i)} title={shortLabels[item.id]} aria-label={'Ir a ' + shortLabels[item.id]} aria-current={index === i ? 'step' : undefined} className={'h-1.5 flex-1 rounded-full transition ' + (i <= index ? 'bg-[#A9D1C7]' : 'bg-white/20')}/>)}
          </div>
        </header>

        <nav className="grid shrink-0 grid-cols-5 gap-1 border-b border-[#DDE7E2] bg-white px-2 py-2 sm:px-4">
          {sections.map((item, i) => {
            const ItemIcon = item.icon;
            return <button key={item.id} type="button" onClick={() => moveTo(i)} aria-current={index === i ? 'step' : undefined} className={'flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 py-2 text-[8px] font-semibold transition sm:flex-row sm:gap-1.5 sm:text-[9px] ' + (index === i ? 'bg-[#EAF3EF] text-[#286B58]' : 'text-[#718087] hover:bg-[#F5F7F4]')}>
              <ItemIcon size={14}/><span className="truncate">{item.id === 'agenda' ? 'Agenda' : item.id === 'settings' ? 'Cuenta' : shortLabels[item.id]}</span>
            </button>;
          })}
        </nav>

        <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5">
          <div className="mx-auto max-w-[560px]">
            <div className="flex items-center gap-3">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#DCEBE6] text-[#397D78]"><Icon size={20}/></div>
              <div className="min-w-0">
                <div className="text-[9px] font-bold uppercase tracking-[.12em] text-[#397D78]">Sección {index + 1} de {sections.length}</div>
                <h3 className="mt-0.5 text-[20px] font-bold leading-tight tracking-[-.03em] text-[#172B3A] sm:text-[23px]">{section.title}</h3>
              </div>
            </div>
            <p className="mt-3 text-[12px] leading-6 text-[#53666A]">{section.intro}</p>

            <div className="mt-4 rounded-xl border border-[#DDE7E2] bg-white p-4 sm:p-5">
              <div className="text-[9px] font-bold uppercase tracking-[.12em] text-[#397D78]">Haz esto</div>
              <ol className="mt-3 space-y-3.5">
                {section.instructions.map((item, i) => <li key={item.title} className="flex items-start gap-3">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#EAF3EF] text-[10px] font-bold text-[#286B58]">{i + 1}</span>
                  <div className="min-w-0 pt-0.5">
                    <div className="text-[12px] font-semibold leading-5 text-[#172B3A]">{item.title}</div>
                    <p className="mt-0.5 text-[11px] leading-[1.65] text-[#5B6C70]">{item.description}</p>
                  </div>
                </li>)}
              </ol>
            </div>

            {section.note && <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#E8DCC4] bg-[#FBF7ED] p-3">
              <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-[#80683F]"/>
              <p className="text-[10px] leading-5 text-[#786B53]">{section.note}</p>
            </div>}

            <button type="button" onClick={() => window.open(section.href, '_blank', 'noopener,noreferrer')} className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#172B3A] px-4 py-3 text-[11px] font-bold text-white transition hover:bg-[#29485A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#397D78] focus-visible:ring-offset-2">
              {section.action} <ExternalLink size={14}/>
            </button>
            <p className="mt-2 text-center text-[9px] leading-4 text-[#718087]">Se abrirá la sección real en otra pestaña. Puedes volver aquí para continuar con el tutorial.</p>
          </div>
        </main>

        <footer className="shrink-0 border-t border-[#DDE7E2] bg-white px-3 py-3 sm:px-5">
          <div className="mx-auto flex max-w-[560px] items-center justify-between gap-3">
            {required ? <span className="text-[9px] text-[#718087]">Una guía rápida para comenzar.</span> : <button type="button" onClick={onClose} className="text-[10px] font-semibold text-[#718087] hover:text-[#294553]">Salir</button>}
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => moveTo(index - 1)} disabled={index === 0} aria-label="Sección anterior" className="grid h-10 w-10 place-items-center rounded-xl border border-[#DDE7E2] text-[#294553] disabled:opacity-35"><ArrowLeft size={15}/></button>
              {index < sections.length - 1
                ? <button type="button" onClick={() => moveTo(index + 1)} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#397D78] px-4 py-2.5 text-[10px] font-bold text-white transition hover:bg-[#2D6B67]">Siguiente <ArrowRight size={14}/></button>
                : <button type="button" onClick={finish} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#397D78] px-4 py-2.5 text-[10px] font-bold text-white transition hover:bg-[#2D6B67]">Finalizar <CheckCircle2 size={14}/></button>}
            </div>
          </div>
        </footer>
      </section>
    </div>
  );
}
