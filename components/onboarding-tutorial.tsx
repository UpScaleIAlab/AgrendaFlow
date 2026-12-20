'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft, ArrowRight, CalendarCheck, CalendarClock, Check, ChevronDown,
  ExternalLink, Gift, MessageCircle, ShieldCheck, Users, X,
} from 'lucide-react';
import type { BlockedTime, Service, WorkingDay } from '@/lib/types';

type ActionResult = { ok: boolean; message?: string };

type Props = {
  open: boolean;
  required?: boolean;
  dataReady: boolean;
  onClose: () => void;
  onFinish?: () => void;
  sector: string;
  businessName: string;
  bookingUrl: string;
  services: Service[];
  hours: WorkingDay[];
  blockedTimes: BlockedTime[];
  saveService: (service: Service) => Promise<ActionResult>;
  saveHours: (hours: WorkingDay[]) => Promise<ActionResult>;
  updateBlocked: (id: string, block: Omit<BlockedTime, 'id'>) => Promise<ActionResult>;
  removeBlocked: (id: string) => Promise<ActionResult>;
  addBlocked: (block: Omit<BlockedTime, 'id'>) => Promise<ActionResult>;
  addWeeklyBlocked: (block: { weekdays: number[]; start: string; end: string; reason: string }) => Promise<ActionResult>;
};

type TutorialStep = {
  title: string;
  short: string;
  description: string;
  screen: string;
  href: string;
  task: string;
  icon: typeof CalendarCheck;
};

const steps: TutorialStep[] = [
  {
    title: 'Tu agenda: el centro de tu negocio',
    short: 'Agenda',
    description: 'Cada vez que alguien solicita una hora, la verás aquí. Revisa el nombre, servicio, fecha y teléfono antes de confirmar. Una solicitud nueva queda pendiente: tú decides cuándo confirmarla.',
    screen: '/dashboard?tour_embed=1',
    href: '/dashboard',
    task: 'Ya sé dónde revisar y gestionar las reservas.',
    icon: CalendarCheck,
  },
  {
    title: 'Publica los servicios que ofreces',
    short: 'Servicios',
    description: 'Agrega cada atención que tus clientes pueden reservar. El nombre debe ser fácil de reconocer; la duración determina cuánto tiempo se bloqueará en tu agenda y el precio es el que verá la persona antes de solicitar la hora.',
    screen: '/dashboard/servicios?tour_embed=1',
    href: '/dashboard/servicios',
    task: 'Tengo al menos un servicio activo.',
    icon: Users,
  },
  {
    title: 'Define cuándo pueden reservar',
    short: 'Horarios',
    description: 'Activa los días en que atiendes y define la hora de apertura y cierre. Después utiliza “Bloquear un horario” para colación, trámites, vacaciones o pausas. Puedes crear un bloqueo de una sola fecha o repetirlo semanalmente.',
    screen: '/dashboard/horarios?tour_embed=1',
    href: '/dashboard/horarios',
    task: 'Revisé y guardé mis horarios de atención.',
    icon: CalendarClock,
  },
  {
    title: 'Invita a otros negocios y gana meses gratis',
    short: 'Referidos',
    description: 'El programa de referidos recompensa a los clientes que recomiendan FM Digital Growth. Tu sección de Referidos tiene un código y un enlace personal para invitar a otros negocios.',
    screen: '/dashboard/referidos?tour_embed=1',
    href: '/dashboard/referidos',
    task: 'Entiendo cómo compartir mi invitación y recibir el beneficio.',
    icon: Gift,
  },
  {
    title: 'WhatsApp, configuración y tus datos',
    short: 'Configuración',
    description: 'Registra el número donde tú quieres recibir los avisos de nuevas solicitudes. Más abajo puedes revisar cómo eliminar tu cuenta y los datos de tu negocio si decides dejar de utilizar el servicio.',
    screen: '/dashboard/configuracion?tour_embed=1',
    href: '/dashboard/configuracion',
    task: 'Sé qué número registrar y dónde administrar mis datos.',
    icon: ShieldCheck,
  },
];

const sectorLabels: Record<string, string> = {
  barber_beauty: 'Barbería y peluquería',
  beauty: 'Belleza y estética',
  health: 'Salud y atención clínica',
  professional: 'Servicios profesionales',
  technical: 'Servicios técnicos',
  education: 'Educación y capacitación',
  business: 'Empresa u organización',
  home: 'Atención a domicilio',
  independent: 'Profesional independiente',
};

const faqs = [
  {
    question: '¿Qué pasa cuando alguien solicita una hora?',
    answer: 'La solicitud aparece en Mi agenda como pendiente. Revisa sus datos y confirma la reserva cuando estés de acuerdo con la fecha y la hora. Si necesitas cambiar algo, puedes editarla; si no se realizará, puedes cancelarla.',
    href: '/dashboard',
    link: 'Abrir Mi agenda',
  },
  {
    question: '¿Cómo se gana el mes gratis por referidos?',
    answer: 'La persona invitada debe registrarse con tu enlace personal. Cuando termine su prueba de 15 días y Mercado Pago confirme su primer pago de suscripción, el referido queda calificado y recibes un mes de beneficio.',
    href: '/dashboard/referidos',
    link: 'Abrir Referidos',
  },
  {
    question: '¿Puedo agregar el código a una cuenta que ya existe?',
    answer: 'No. El código se registra cuando la persona crea su cuenta mediante tu enlace. Pídele que abra tu invitación antes de registrarse; el sistema no permite asociarla retroactivamente desde esta pantalla.',
    href: '/dashboard/referidos',
    link: 'Ver Referidos',
  },
  {
    question: '¿El cliente recibe un WhatsApp de confirmación?',
    answer: 'La configuración actual corresponde a los avisos que recibe el dueño del negocio cuando llega una nueva solicitud. No envía una confirmación automática al cliente. La conexión central de WhatsApp de FM Digital todavía debe habilitarse.',
    href: '/dashboard/configuracion',
    link: 'Abrir Configuración',
  },
  {
    question: '¿Qué ocurre si elimino mi cuenta?',
    answer: 'La eliminación borra permanentemente tu usuario y los datos asociados al negocio. Si hay una suscripción de Mercado Pago, primero se intenta cancelar y verificar. Si la cancelación no se puede confirmar, la eliminación se detiene y los datos permanecen.',
    href: '/dashboard/configuracion',
    link: 'Ver Configuración',
  },
];

export function OnboardingTutorial({
  open,
  required = false,
  dataReady,
  onClose,
  onFinish,
  sector,
  businessName,
  bookingUrl,
  services,
  hours,
  blockedTimes,
  saveService,
  saveHours,
  updateBlocked,
  removeBlocked,
  addBlocked,
  addWeeklyBlocked,
}: Props) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [completed, setCompleted] = useState<number[]>([]);
  const [showHelp, setShowHelp] = useState(false);
  const [activeFaq, setActiveFaq] = useState<number | null>(null);
  const [serviceSaved, setServiceSaved] = useState(false);
  const [hoursSaved, setHoursSaved] = useState(false);
  const [message, setMessage] = useState('');

  const activeServices = useMemo(() => services.filter(service => service.active), [services]);
  const current = steps[step];
  const Icon = current.icon;
  const progress = Math.round(((step + 1) / steps.length) * 100);
  const completedCount = completed.length;

  useEffect(() => {
    if (!open) return;
    setStep(0);
    setCompleted([]);
    setShowHelp(false);
    setActiveFaq(null);
    setServiceSaved(false);
    setHoursSaved(false);
    setMessage('');
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const handleEmbeddedUpdate = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (!event.data || event.data.type !== 'fmdg-agenda-updated') return;

      window.dispatchEvent(new Event('fmdg:refresh-agenda'));

      if (event.data.reason === 'service') {
        setServiceSaved(true);
        setCompleted(previous => previous.includes(1) ? previous : [...previous, 1]);
        setMessage('Servicio guardado. Ya aparece en tu cuenta y puede mostrarse para reservar.');
      }

      if (event.data.reason === 'hours') {
        setHoursSaved(true);
        setCompleted(previous => previous.includes(2) ? previous : [...previous, 2]);
        setMessage('Horarios guardados correctamente en tu agenda.');
      }

      if (event.data.reason === 'blocking') {
        setMessage('Bloqueo guardado. Ese periodo dejará de ofrecerse para nuevas reservas.');
      }
    };

    window.addEventListener('message', handleEmbeddedUpdate);
    return () => window.removeEventListener('message', handleEmbeddedUpdate);
  }, [open]);

  if (!open) return null;

  const markStepComplete = (index: number) => {
    setCompleted(previous => previous.includes(index) ? previous : [...previous, index]);
  };

  const changeStep = (nextStep: number) => {
    const bounded = Math.max(0, Math.min(steps.length - 1, nextStep));
    setStep(bounded);
    setShowHelp(false);
    setActiveFaq(null);
    setMessage('');
  };

  const goNext = () => {
    if (!dataReady) {
      setMessage('Estamos cargando los datos de tu negocio. Inténtalo nuevamente en unos segundos.');
      return;
    }

    if (required && step === 1 && activeServices.length === 0 && !serviceSaved) {
      setMessage('Primero agrega y guarda al menos un servicio desde la pantalla real que aparece abajo.');
      return;
    }

    if (required && step === 2 && !hoursSaved) {
      setMessage('Revisa tus días y horarios y pulsa “Guardar horarios” en la pantalla real que aparece abajo.');
      return;
    }

    markStepComplete(step);

    if (step < steps.length - 1) {
      changeStep(step + 1);
    } else {
      onFinish?.();
    }
  };

  const openFullPage = () => {
    if (required) return;
    onClose();
    router.push(current.href);
  };

  const closeTutorial = () => {
    if (required) return;
    onClose();
  };

  const showReferralDetails = step === 3;
  const showSettingsDetails = step === 4;

  return (
    <div
      className="onboarding-tutorial fixed inset-0 z-[90] flex items-center justify-center bg-[#10232C]/75 p-0 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      onMouseDown={event => {
        if (!required && event.target === event.currentTarget) onClose();
      }}
    >
      <section className="flex h-[100dvh] max-h-[100dvh] w-full flex-col overflow-hidden bg-[#F5F7F4] sm:h-auto sm:max-h-[94dvh] sm:max-w-[1120px] sm:rounded-[24px] sm:border sm:border-[#DDE7E2] sm:shadow-2xl">
        <header className="shrink-0 border-b border-[#DDE7E2] bg-[#172B3A] px-4 py-3 text-white sm:px-6 sm:py-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-[.15em] text-[#A9D1C7]"><ShieldCheck size={13}/> FM Digital Growth · Guía de inicio</div>
              <div className="mt-1 truncate text-[13px] font-semibold">{businessName || 'Tu negocio'}</div>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <span className="text-[10px] font-semibold text-white/70">Paso {step + 1} de {steps.length}</span>
              {!required && (
                <button type="button" onClick={closeTutorial} aria-label="Cerrar guía" className="grid h-9 w-9 place-items-center rounded-full border border-white/20 text-white hover:bg-white/10"><X size={17}/></button>
              )}
            </div>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/15">
            <div className="h-full rounded-full bg-[#A9D1C7] transition-all duration-300" style={{ width: progress + '%' }}/>
          </div>
          <nav aria-label="Pasos de la guía" className="mt-3 grid grid-cols-5 gap-1.5">
            {steps.map((item, index) => (
              <button
                key={item.short}
                type="button"
                onClick={() => changeStep(index)}
                disabled={required && index > step}
                aria-label={'Ir al paso ' + (index + 1) + ': ' + item.title}
                aria-current={step === index ? 'step' : undefined}
                className={'min-w-0 rounded-lg px-1.5 py-2 text-[9px] font-bold transition disabled:cursor-not-allowed disabled:opacity-40 sm:text-[10px] ' +
                  (step === index
                    ? 'bg-[#A9D1C7] text-[#172B3A]'
                    : completed.includes(index)
                      ? 'bg-white/20 text-[#A9D1C7]'
                      : 'bg-white/10 text-white/65 hover:bg-white/20')}
              >
                <span className="block truncate">{item.short}</span>
              </button>
            ))}
          </nav>
        </header>

        <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 sm:px-5 sm:py-5">
          <div className="mx-auto max-w-[1040px]">
            <div className="flex items-start gap-3">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#DCEBE6] text-[#397D78]"><Icon size={22}/></div>
              <div className="min-w-0 flex-1">
                <div className="text-[9px] font-bold uppercase tracking-[.14em] text-[#397D78]">{sectorLabels[sector] || 'Tu negocio'}</div>
                <h2 id="onboarding-title" className="mt-0.5 text-[21px] font-bold leading-tight tracking-[-.035em] text-[#172B3A] sm:text-[25px]">{current.title}</h2>
                <p className="mt-2 max-w-4xl text-[11px] leading-5 text-[#53666A] sm:text-[12px]">{current.description}</p>
              </div>
            </div>

            {step === 0 && (
              <div className="mt-3 rounded-xl border border-[#CFE2DA] bg-[#EAF3EF] px-4 py-3">
                <p className="text-[10px] leading-5 text-[#365C55]"><strong>Recuerda:</strong> una reserva nueva llega como pendiente. Tú revisas la solicitud y decides cuándo confirmarla. La persona no queda confirmada automáticamente solo por enviar el formulario.</p>
              </div>
            )}

            {step === 1 && (
              <div className="mt-3 rounded-xl border border-[#CFE2DA] bg-[#EAF3EF] px-4 py-3">
                <p className="text-[10px] leading-5 text-[#365C55]"><strong>Qué debes revisar:</strong> nombre claro, duración realista y precio correcto. Mantén activo solo lo que realmente ofreces. Si un servicio ya tiene reservas, puedes pausarlo para conservar su historial.</p>
              </div>
            )}

            {step === 2 && (
              <div className="mt-3 rounded-xl border border-[#CFE2DA] bg-[#EAF3EF] px-4 py-3">
                <p className="text-[10px] leading-5 text-[#365C55]"><strong>Consejo:</strong> configura solamente horas que puedas cumplir. Un bloqueo puntual sirve para una fecha concreta; un bloqueo semanal se repite en los días seleccionados.</p>
              </div>
            )}

            {showReferralDetails && (
              <section className="mt-3 grid gap-3 lg:grid-cols-[1.1fr_.9fr]">
                <div className="rounded-xl border border-[#DDE7E2] bg-white p-4">
                  <h3 className="text-[12px] font-bold text-[#172B3A]">Cómo funciona tu beneficio</h3>
                  <ol className="mt-3 space-y-3">
                    <li className="flex gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#DCEBE6] text-[10px] font-bold text-[#397D78]">1</span><p className="text-[10px] leading-5 text-[#53666A]"><strong>Comparte tu enlace personal.</strong> En la pantalla real verás tu código, podrás copiar el enlace o compartirlo por WhatsApp.</p></li>
                    <li className="flex gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#DCEBE6] text-[10px] font-bold text-[#397D78]">2</span><p className="text-[10px] leading-5 text-[#53666A]"><strong>Tu invitado debe registrarse desde ese enlace.</strong> Así el sistema guarda que llegó recomendado por tu negocio. Debe ser una cuenta nueva; no se puede agregar el código después del registro.</p></li>
                    <li className="flex gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#DCEBE6] text-[10px] font-bold text-[#397D78]">3</span><p className="text-[10px] leading-5 text-[#53666A]"><strong>La persona utiliza sus 15 días de prueba.</strong> Registrarse no genera todavía el mes gratis; debe contratar y realizar su primer pago.</p></li>
                    <li className="flex gap-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#DCEBE6] text-[10px] font-bold text-[#397D78]">4</span><p className="text-[10px] leading-5 text-[#53666A]"><strong>Mercado Pago confirma el primer pago.</strong> El referido se marca como calificado y recibes un mes gratis, equivalente a $7.990 CLP.</p></li>
                  </ol>
                </div>
                <div className="rounded-xl border border-[#DDE7E2] bg-white p-4">
                  <h3 className="text-[12px] font-bold text-[#172B3A]">Reglas importantes</h3>
                  <ul className="mt-3 space-y-2 text-[10px] leading-5 text-[#53666A]">
                    <li>• No puedes referir tu propio negocio ni utilizar la misma cuenta de correo.</li>
                    <li>• Tu negocio debe tener una prueba vigente o una suscripción activa cuando la otra persona se registra.</li>
                    <li>• No hay límite de referidos válidos.</li>
                    <li>• El registro debe hacerse desde tu enlace; no se asignan invitaciones retroactivamente.</li>
                  </ul>
                  <div className="mt-3 rounded-lg bg-[#F7F9F7] p-3">
                    <div className="text-[10px] font-bold text-[#294553]">¿Cómo se aplica el mes?</div>
                    <p className="mt-1 text-[9px] leading-5 text-[#718087]">Si estás en periodo de prueba, el beneficio se suma automáticamente a tu prueba. Si ya tienes una suscripción pagada, el crédito queda disponible y puedes solicitar su aplicación por WhatsApp para coordinar el siguiente cobro.</p>
                  </div>
                </div>
              </section>
            )}

            {showSettingsDetails && (
              <section className="mt-3 grid gap-3 lg:grid-cols-2">
                <div className="rounded-xl border border-[#CFE2DA] bg-[#EAF3EF] p-4">
                  <div className="flex items-center gap-2 text-[11px] font-bold text-[#286B58]"><MessageCircle size={15}/> Qué número debes ingresar</div>
                  <p className="mt-2 text-[10px] leading-5 text-[#365C55]">Escribe el WhatsApp donde tú, como responsable del negocio, quieres recibir los avisos. El mensaje saldrá desde el número central de FM Digital y llegará a ese teléfono. No ingreses el número de tus clientes.</p>
                  <div className="mt-3 rounded-lg bg-white p-3 text-[10px] leading-5 text-[#294553]">
                    <strong>Ejemplo de aviso</strong><br/>
                    Nueva solicitud de reserva<br/>
                    Negocio: {businessName || 'Tu negocio'}<br/>
                    Cliente: Camila Rojas<br/>
                    Servicio: Corte clásico<br/>
                    Fecha y hora: 22 de diciembre, 16:00<br/>
                    Teléfono: +56 9 1234 5678
                  </div>
                  <p className="mt-2 text-[9px] leading-5 text-[#A45F52]">La conexión central de WhatsApp todavía debe habilitarse. Guardar el número ahora solo registra tu preferencia. Este aviso es para el negocio; el cliente no recibe una confirmación automática desde esta función.</p>
                </div>
                <div className="rounded-xl border border-[#E8D5D0] bg-[#FDF5F3] p-4">
                  <div className="flex items-center gap-2 text-[11px] font-bold text-[#8F5148]"><ShieldCheck size={15}/> Si decides eliminar tu cuenta</div>
                  <p className="mt-2 text-[10px] leading-5 text-[#76544E]">Desde Configuración puedes iniciar una solicitud permanente de eliminación. Se borran tu usuario, negocio, servicios, horarios, bloqueos, clientes, reservas, notificaciones, referidos y archivos asociados, como el logo.</p>
                  <p className="mt-2 text-[10px] leading-5 text-[#76544E]">Para confirmar, tendrás que ingresar tu contraseña y escribir <strong>ELIMINAR</strong>. Si tienes una suscripción Mercado Pago, primero se intenta cancelar y verificar. Si no se confirma, el proceso se detiene y tus datos no se eliminan.</p>
                  <p className="mt-2 text-[9px] font-semibold leading-5 text-[#A45F52]">La acción no se puede deshacer. Guarda antes la información que quieras conservar.</p>
                </div>
              </section>
            )}

            <section className="mt-4 overflow-hidden rounded-2xl border border-[#DDE7E2] bg-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E9E5] px-3 py-3 sm:px-4">
                <div>
                  <div className="text-[11px] font-bold text-[#172B3A]">Pantalla real de FM Digital Growth</div>
                  <p className="mt-0.5 text-[9px] text-[#718087]">Puedes explorar y utilizar los controles. Los cambios se guardan en tu cuenta.</p>
                </div>
                <button type="button" onClick={openFullPage} disabled={required} className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-[#DDE7E2] px-2.5 py-1.5 text-[9px] font-semibold text-[#397D78] disabled:opacity-40">
                  Abrir sección completa <ExternalLink size={12}/>
                </button>
              </div>
              <iframe
                key={current.screen}
                src={current.screen}
                title={'Pantalla real: ' + current.title}
                className="block h-[390px] w-full bg-[#F5F7F4] sm:h-[500px] lg:h-[540px]"
                loading="eager"
                referrerPolicy="same-origin"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E9E5] bg-[#F7F9F7] px-3 py-2.5 sm:px-4">
                <span className="text-[9px] text-[#718087]">Vista interactiva · no es una imagen de ejemplo.</span>
                {step === 1 && <span className={'text-[9px] font-semibold ' + (activeServices.length || serviceSaved ? 'text-[#397D78]' : 'text-[#80653D]')}>{activeServices.length || serviceSaved ? 'Servicio activo detectado' : 'Agrega al menos un servicio'}</span>}
                {step === 2 && <span className={'text-[9px] font-semibold ' + (hoursSaved ? 'text-[#397D78]' : 'text-[#80653D]')}>{hoursSaved ? 'Horarios guardados' : 'Guarda tus horarios para continuar'}</span>}
              </div>
            </section>

            {message && <p role="status" className="mt-3 rounded-xl border border-[#CFE2DA] bg-[#EAF3EF] p-3 text-[10px] leading-5 text-[#365C55]">{message}</p>}

            <div className="mt-4 rounded-xl border border-[#DDE7E2] bg-white">
              <button type="button" onClick={() => setShowHelp(value => !value)} aria-expanded={showHelp} className="flex w-full items-center gap-2 px-3.5 py-3 text-left">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#DCEBE6] text-[#397D78]">?</span>
                <span className="min-w-0 flex-1 text-[10px] font-bold text-[#294553]">Preguntas frecuentes</span>
                <ChevronDown size={15} className={'shrink-0 text-[#397D78] transition-transform ' + (showHelp ? 'rotate-180' : '')}/>
              </button>
              {showHelp && (
                <div className="border-t border-[#E8EFEB] px-3 py-2">
                  {faqs.map((faq, index) => (
                    <div key={faq.question} className="border-b border-[#EEF2EF] last:border-0">
                      <button type="button" onClick={() => setActiveFaq(activeFaq === index ? null : index)} aria-expanded={activeFaq === index} className="flex w-full items-center gap-2 py-3 text-left">
                        <span className="min-w-0 flex-1 text-[10px] font-semibold text-[#294553]">{faq.question}</span>
                        <ChevronDown size={13} className={'shrink-0 text-[#397D78] transition-transform ' + (activeFaq === index ? 'rotate-180' : '')}/>
                      </button>
                      {activeFaq === index && (
                        <div className="pb-3">
                          <p className="text-[10px] leading-5 text-[#53666A]">{faq.answer}</p>
                          {!required && <button type="button" onClick={() => { onClose(); router.push(faq.href); }} className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold text-[#397D78]">{faq.link}<ArrowRight size={12}/></button>}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </main>

        <footer className="shrink-0 border-t border-[#DDE7E2] bg-white px-3 py-3 sm:px-5">
          <div className="mx-auto flex max-w-[1040px] items-center justify-between gap-3">
            {required ? <span className="text-[9px] font-medium text-[#718087]">Configura tu agenda para continuar</span> : <button type="button" onClick={closeTutorial} className="text-[10px] font-semibold text-[#718087]">Salir</button>}
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => changeStep(step - 1)} disabled={step === 0} aria-label="Paso anterior" className="grid h-10 w-10 place-items-center rounded-xl border border-[#DDE7E2] text-[#294553] disabled:opacity-35"><ArrowLeft size={15}/></button>
              <button type="button" onClick={goNext} disabled={!dataReady} className="inline-flex min-w-[136px] items-center justify-center gap-2 rounded-xl bg-[#397D78] px-4 py-3 text-[10px] font-bold text-white hover:bg-[#2d6b67] disabled:cursor-not-allowed disabled:opacity-45">
                {step < steps.length - 1 ? 'Siguiente' : 'Finalizar guía'}{step < steps.length - 1 ? <ArrowRight size={14}/> : <Check size={14}/>}
              </button>
            </div>
          </div>
        </footer>
      </section>
    </div>
  );
}
