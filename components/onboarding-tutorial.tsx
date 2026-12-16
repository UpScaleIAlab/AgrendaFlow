'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft, ArrowRight, CalendarCheck, CalendarClock, Check, ChevronDown,
  Clock3, Copy, MessageCircle, Phone, Scissors, Sparkles, Users, X,
} from 'lucide-react';
import {
  buildWhatsAppContactHref,
  CALL_CONTACT_DISPLAY,
  CALL_CONTACT_HREF,
  WHATSAPP_CONTACT_DISPLAY,
} from '@/lib/contact';

type TutorialSector =
  | 'barber_beauty' | 'beauty' | 'health' | 'professional'
  | 'technical' | 'education' | 'business' | 'home' | 'independent';

type Props = {
  open: boolean;
  onClose: () => void;
  sector: string;
  businessName: string;
  bookingUrl: string;
};

const whatsappUrl = buildWhatsAppContactHref(
  'Hola, estoy usando FM Digital Growth Agenda y necesito ayuda para configurar mi agenda.'
);

const sectorLabels: Record<TutorialSector, string> = {
  barber_beauty: 'barberías y peluquerías',
  beauty: 'belleza y estética',
  health: 'salud y atención clínica',
  professional: 'servicios profesionales',
  technical: 'servicios técnicos',
  education: 'educación y capacitación',
  business: 'empresas e instituciones',
  home: 'atención a domicilio',
  independent: 'profesionales independientes',
};

const sectorExamples: Record<TutorialSector, string[]> = {
  barber_beauty: ['Corte clásico', 'Barba', 'Corte y lavado'],
  beauty: ['Limpieza facial', 'Manicure', 'Tratamiento'],
  health: ['Consulta inicial', 'Control', 'Evaluación'],
  professional: ['Asesoría inicial', 'Reunión', 'Seguimiento'],
  technical: ['Diagnóstico', 'Reparación', 'Mantención'],
  education: ['Clase individual', 'Tutoría', 'Capacitación'],
  business: ['Reunión', 'Atención comercial', 'Asesoría'],
  home: ['Visita a domicilio', 'Instalación', 'Mantención'],
  independent: ['Sesión inicial', 'Servicio principal', 'Seguimiento'],
};

const sectorTips: Record<TutorialSector, { services: string; schedule: string }> = {
  barber_beauty: {
    services: 'Separa corte, barba y tratamientos. Indica cuánto dura cada uno y considera tiempo para limpieza.',
    schedule: 'Deja pausas entre clientes y bloquea colación, limpieza o actividades fuera del local.',
  },
  beauty: {
    services: 'Separa los tratamientos y asigna a cada uno su duración real.',
    schedule: 'Reserva tiempo para preparar, sanitizar o acondicionar el espacio entre atenciones.',
  },
  health: {
    services: 'Separa los tipos de consulta y define su duración. Solicita solo los datos necesarios para agendar.',
    schedule: 'Organiza los bloques según la duración de cada atención y reserva pausas administrativas.',
  },
  professional: {
    services: 'Diferencia reuniones iniciales, asesorías y seguimientos para que cada cliente elija correctamente.',
    schedule: 'Deja espacios para reuniones, preparación y trabajo interno.',
  },
  technical: {
    services: 'Separa diagnóstico, reparación e instalación. Explica brevemente qué incluye cada servicio.',
    schedule: 'Considera traslados y preparación antes de ofrecer horas a tus clientes.',
  },
  education: {
    services: 'Separa clases, tutorías y capacitaciones. Indica la duración de cada sesión.',
    schedule: 'Reserva tiempo para preparar clases y organizar tus sesiones.',
  },
  business: {
    services: 'Distingue cada tipo de reunión o atención que ofrece tu organización.',
    schedule: 'Configura solo los bloques en que tu equipo puede atender.',
  },
  home: {
    services: 'Diferencia los tipos de visita e indica qué incluye cada servicio.',
    schedule: 'Considera el desplazamiento entre domicilios y bloquea tiempo para traslados.',
  },
  independent: {
    services: 'Comienza con tus servicios principales y define nombres, duración y precio.',
    schedule: 'Publica solo las horas que puedes cumplir y reserva tiempo para tareas administrativas.',
  },
};

const steps = [
  {
    title: 'Tu agenda, en un solo lugar',
    description: 'Aquí aparecen las solicitudes de tus clientes. Revisa qué está pendiente, confirmado o completado.',
    button: 'Abrir mi agenda',
    href: '/dashboard',
    task: 'Ya sé dónde revisar mis reservas.',
    icon: CalendarCheck,
  },
  {
    title: 'Agrega lo que ofreces',
    description: 'Crea tus servicios, asigna una duración y define el precio. Solo los servicios activos se muestran al reservar.',
    button: 'Configurar servicios',
    href: '/dashboard/servicios',
    task: 'Tengo al menos un servicio activo.',
    icon: Scissors,
  },
  {
    title: 'Define tus horarios',
    description: 'Indica qué días atiendes y cuándo no estarás disponible. Puedes crear bloqueos puntuales o semanales.',
    button: 'Configurar horarios',
    href: '/dashboard/horarios',
    task: 'Configuré mis días y horarios.',
    icon: CalendarClock,
  },
  {
    title: 'Gestiona las solicitudes',
    description: 'Las nuevas reservas llegan como pendientes. Puedes confirmarlas, editarlas, completarlas o cancelarlas.',
    button: 'Ver reservas',
    href: '/dashboard',
    task: 'Sé cómo gestionar una reserva.',
    icon: Clock3,
  },
  {
    title: 'Consulta tus clientes',
    description: 'Revisa los datos de contacto y el historial de reservas de las personas que atienden en tu negocio.',
    button: 'Ver clientes',
    href: '/dashboard/clientes',
    task: 'Sé dónde consultar el historial.',
    icon: Users,
  },
  {
    title: 'Comparte tu enlace',
    description: 'Tus clientes podrán ver tus servicios y horarios disponibles y solicitar una hora desde su teléfono.',
    button: 'Copiar enlace',
    href: '',
    task: 'Copié mi enlace de reservas.',
    icon: Copy,
  },
];

const faqs = [
  {
    question: '¿Cómo cambio un servicio?',
    answer: 'En Servicios puedes crear, editar o pausar tus servicios. Si ya tiene reservas asociadas, es mejor pausarlo para conservar el historial.',
    href: '/dashboard/servicios',
    link: 'Ir a Servicios',
  },
  {
    question: '¿Cómo bloqueo una hora?',
    answer: 'En Horarios puedes bloquear una fecha puntual o repetir el bloqueo cada semana. Ese espacio dejará de ofrecerse para nuevas reservas.',
    href: '/dashboard/horarios',
    link: 'Ir a Horarios',
  },
  {
    question: '¿Qué hago con una reserva nueva?',
    answer: 'En Mi agenda revisa la solicitud pendiente y confirma, modifica o cancela según corresponda.',
    href: '/dashboard',
    link: 'Ir a Mi agenda',
  },
  {
    question: '¿Cómo comparto mi agenda?',
    answer: 'Copia tu enlace en el último paso y pégalo en WhatsApp, Instagram, Facebook o tu sitio web.',
    href: '',
    link: '',
  },
];

export function OnboardingTutorial({ open, onClose, sector, businessName, bookingUrl }: Props) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [completed, setCompleted] = useState<number[]>([]);
  const [copied, setCopied] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [activeFaq, setActiveFaq] = useState<number | null>(null);

  useEffect(() => {
    if (open) {
      setStep(0);
      setCompleted([]);
      setCopied(false);
      setShowHelp(false);
      setActiveFaq(null);
    }
  }, [open]);

  if (!open) return null;

  const current = steps[step];
  const Icon = current.icon;
  const sectorKey = sector as TutorialSector;
  const sectorLabel = sectorLabels[sectorKey] || 'tu negocio';
  const examples = sectorExamples[sectorKey] || ['Servicio inicial', 'Atención principal', 'Seguimiento'];
  const tip = step === 1
    ? sectorTips[sectorKey]?.services
    : step === 2
      ? sectorTips[sectorKey]?.schedule
      : step === 4 && sectorKey === 'health'
        ? 'Solicita solo los datos necesarios para agendar y protege la información de tus pacientes.'
        : 'Puedes volver a esta guía desde el botón Tutorial cuando necesites ayuda.';
  const progress = Math.round(((step + 1) / steps.length) * 100);

  const toggleComplete = () => {
    setCompleted(previous => previous.includes(step)
      ? previous.filter(item => item !== step)
      : [...previous, step]);
  };

  const copyBookingUrl = async () => {
    if (!bookingUrl) return;
    try {
      await navigator.clipboard.writeText(bookingUrl);
      setCopied(true);
      setCompleted(previous => previous.includes(5) ? previous : [...previous, 5]);
    } catch {
      window.prompt('Copia tu enlace de reservas:', bookingUrl);
    }
  };

  const goToAction = () => {
    if (step === 5) {
      void copyBookingUrl();
      return;
    }
    onClose();
    router.push(current.href);
  };

  const changeStep = (nextStep: number) => {
    setStep(Math.max(0, Math.min(steps.length - 1, nextStep)));
    setShowHelp(false);
    setActiveFaq(null);
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-[#10232C]/75 p-0 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="flex h-[100dvh] max-h-[100dvh] w-full flex-col overflow-hidden bg-[#F5F7F4] sm:h-auto sm:max-h-[92dvh] sm:max-w-[720px] sm:rounded-[24px] sm:border sm:border-[#DDE7E2] sm:shadow-2xl">
        <header className="shrink-0 border-b border-[#DDE7E2] bg-[#172B3A] px-4 py-3 text-white sm:px-6 sm:py-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-[.15em] text-[#A9D1C7]">
                <Sparkles size={13}/> FM Digital Growth
              </div>
              <div className="mt-1 truncate text-[13px] font-semibold">{businessName || 'Tu negocio'}</div>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <span className="text-[10px] font-semibold text-white/70">Paso {step + 1} de 6</span>
              <button type="button" onClick={onClose} aria-label="Cerrar guía" className="grid h-9 w-9 place-items-center rounded-full border border-white/20 text-white hover:bg-white/10">
                <X size={17}/>
              </button>
            </div>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/15">
            <div className="h-full rounded-full bg-[#A9D1C7] transition-all duration-300" style={{ width: progress + '%' }}/>
          </div>
          <nav aria-label="Pasos de la guía" className="mt-3 grid grid-cols-6 gap-1.5">
            {steps.map((item, index) => (
              <button
                key={item.task}
                type="button"
                onClick={() => changeStep(index)}
                aria-label={'Ir al paso ' + (index + 1) + ': ' + item.title}
                aria-current={step === index ? 'step' : undefined}
                className={'h-8 rounded-lg text-[10px] font-bold transition ' +
                  (step === index
                    ? 'bg-[#A9D1C7] text-[#172B3A]'
                    : completed.includes(index)
                      ? 'bg-white/20 text-[#A9D1C7]'
                      : 'bg-white/10 text-white/65 hover:bg-white/20')}
              >
                {completed.includes(index) ? <Check size={13} className="mx-auto"/> : '0' + (index + 1)}
              </button>
            ))}
          </nav>
        </header>

        <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-7 sm:py-6">
          <div className="mx-auto max-w-[560px]">
            <div className="flex items-center gap-3">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#DCEBE6] text-[#397D78]">
                <Icon size={22}/>
              </div>
              <div className="min-w-0">
                <div className="text-[9px] font-bold uppercase tracking-[.14em] text-[#397D78]">{sectorLabel}</div>
                <h2 id="onboarding-title" className="mt-0.5 text-[22px] font-bold leading-tight tracking-[-.035em] text-[#172B3A] sm:text-[26px]">{current.title}</h2>
              </div>
            </div>
            <p className="mt-3 text-[12px] leading-6 text-[#53666A] sm:text-[13px]">{current.description}</p>

            <section className="mt-5 rounded-2xl border border-[#DDE7E2] bg-white p-4 shadow-sm sm:p-5">
              {step === 0 && (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-bold text-[#172B3A]">Resumen de tu día</span>
                    <span className="rounded-full bg-[#F0F6F3] px-2.5 py-1 text-[9px] font-semibold text-[#397D78]">Ejemplo</span>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {[['03','Pendientes'],['05','Confirmadas'],['02','Completadas']].map(([value,label]) => (
                      <div key={label} className="rounded-xl bg-[#F5F7F4] p-3">
                        <div className="text-xl font-bold text-[#172B3A]">{value}</div>
                        <div className="mt-0.5 text-[9px] text-[#718087]">{label}</div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 space-y-2">
                    {[['09:00','Nueva solicitud','Pendiente'],['10:30','Atención reservada','Confirmada']].map(([time,title,status]) => (
                      <div key={time} className="flex items-center gap-3 rounded-xl border border-[#E8EFEB] px-3 py-2.5">
                        <span className="text-[10px] font-bold text-[#397D78]">{time}</span>
                        <span className="min-w-0 flex-1 truncate text-[10px] font-medium text-[#294553]">{title}</span>
                        <span className="rounded-full bg-[#F0F6F3] px-2 py-1 text-[8px] font-bold text-[#397D78]">{status}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {step === 1 && (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-bold text-[#172B3A]">Ejemplos para tu rubro</span>
                    <Scissors size={16} className="text-[#397D78]"/>
                  </div>
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {examples.map((name,index) => (
                      <div key={name} className="flex items-center gap-2 rounded-xl bg-[#F5F7F4] p-3 sm:block">
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#DCEBE6] text-[#397D78]"><Check size={15}/></span>
                        <div className="min-w-0 sm:mt-2">
                          <div className="truncate text-[10px] font-bold text-[#294553]">{name}</div>
                          <div className="mt-0.5 text-[9px] text-[#718087]">{[30,45,60][index]} minutos · Ejemplo</div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="mt-3 text-[10px] leading-5 text-[#53666A]">{tip}</p>
                </>
              )}

              {step === 2 && (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-bold text-[#172B3A]">Disponibilidad semanal</span>
                    <Clock3 size={16} className="text-[#397D78]"/>
                  </div>
                  <div className="mt-3 grid grid-cols-7 gap-1.5">
                    {['L','M','M','J','V','S','D'].map((day,index) => (
                      <div key={day + index} className={'rounded-lg py-2.5 text-center text-[10px] font-bold ' + (index < 5 ? 'bg-[#397D78] text-white' : 'bg-[#F5F7F4] text-[#9BAAA4]')}>{day}</div>
                    ))}
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F5F7F4] p-3">
                    <span className="text-[10px] text-[#53666A]">Horario de ejemplo</span>
                    <strong className="text-[11px] text-[#172B3A]">09:00 – 18:00</strong>
                  </div>
                  <p className="mt-3 text-[10px] leading-5 text-[#53666A]">{tip}</p>
                </>
              )}

              {step === 3 && (
                <>
                  <div className="text-[12px] font-bold text-[#172B3A]">Estados de una reserva</div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    {[
                      ['Pendiente','Revisar solicitud','bg-[#FFF4E5] text-[#986A2D]'],
                      ['Confirmada','Hora reservada','bg-[#EAF4EF] text-[#397D78]'],
                      ['Completada','Atención realizada','bg-[#EAF0F7] text-[#45617A]'],
                      ['Cancelada','Hora liberada','bg-[#F8ECE9] text-[#A45F52]'],
                    ].map(([status,description,style]) => (
                      <div key={status} className="rounded-xl border border-[#E8EFEB] p-3">
                        <span className={'inline-flex rounded-full px-2 py-1 text-[9px] font-bold ' + style}>{status}</span>
                        <div className="mt-1.5 text-[9px] text-[#718087]">{description}</div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {step === 4 && (
                <>
                  <div className="flex items-center gap-3">
                    <div className="grid h-10 w-10 place-items-center rounded-full bg-[#DCEBE6] text-[12px] font-bold text-[#397D78]">CL</div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-[#172B3A]">Ficha de cliente</div>
                      <div className="text-[9px] text-[#718087]">Ejemplo ilustrativo</div>
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div className="rounded-xl bg-[#F5F7F4] p-3"><div className="text-[9px] text-[#718087]">Reservas registradas</div><div className="mt-1 text-lg font-bold text-[#172B3A]">04</div></div>
                    <div className="rounded-xl bg-[#F5F7F4] p-3"><div className="text-[9px] text-[#718087]">Historial</div><div className="mt-1 text-[11px] font-bold text-[#397D78]">Disponible</div></div>
                  </div>
                  {sectorKey === 'health' && <p className="mt-3 text-[10px] leading-5 text-[#53666A]">{tip}</p>}
                </>
              )}

              {step === 5 && (
                <>
                  <div className="text-[12px] font-bold text-[#172B3A]">Tu enlace de reservas</div>
                  <div className="mt-3 rounded-xl border border-[#DDE7E2] bg-[#F5F7F4] p-3">
                    <div className="break-all text-[10px] leading-5 text-[#294553]">{bookingUrl || 'Tu enlace aparecerá cuando el negocio esté configurado.'}</div>
                    <button type="button" onClick={() => void copyBookingUrl()} disabled={!bookingUrl} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#397D78] px-4 py-3 text-[10px] font-bold text-white transition hover:bg-[#2d6b67] disabled:opacity-40">
                      {copied ? <Check size={14}/> : <Copy size={14}/>}
                      {copied ? 'Enlace copiado' : 'Copiar enlace'}
                    </button>
                  </div>
                  <p className="mt-3 text-[10px] leading-5 text-[#53666A]">Compártelo por WhatsApp, Instagram, Facebook o tu sitio web.</p>
                </>
              )}
            </section>

            {(step === 1 || step === 2) && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#CFE2DA] bg-[#EAF3EF] p-3">
                <Sparkles size={15} className="mt-0.5 shrink-0 text-[#397D78]"/>
                <p className="text-[10px] leading-5 text-[#365C55]"><strong>Consejo para {sectorLabel}:</strong> {tip}</p>
              </div>
            )}

            <button
              type="button"
              onClick={toggleComplete}
              className={'mt-3 flex w-full items-center gap-2 rounded-xl border px-3 py-3 text-left text-[10px] font-semibold transition ' +
                (completed.includes(step) ? 'border-[#397D78] bg-[#EAF3EF] text-[#286B58]' : 'border-[#DDE7E2] bg-white text-[#53666A] hover:bg-[#F7FAF8]')}
            >
              <span className={'grid h-5 w-5 shrink-0 place-items-center rounded-md border ' + (completed.includes(step) ? 'border-[#397D78] bg-[#397D78] text-white' : 'border-[#C9D5D0]')}>
                {completed.includes(step) && <Check size={12}/>}
              </span>
              <span className="min-w-0 flex-1">{completed.includes(step) ? 'Paso completado' : current.task}</span>
              <span className="shrink-0 text-[9px] text-[#718087]">{completed.length}/6</span>
            </button>

            <div className="mt-4 rounded-xl border border-[#DDE7E2] bg-white">
              <button type="button" onClick={() => setShowHelp(value => !value)} aria-expanded={showHelp} className="flex w-full items-center gap-2 px-3.5 py-3 text-left">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#DCEBE6] text-[#397D78]">?</span>
                <span className="min-w-0 flex-1 text-[10px] font-bold text-[#294553]">¿Necesitas ayuda? Preguntas frecuentes</span>
                <ChevronDown size={15} className={'shrink-0 text-[#397D78] transition-transform ' + (showHelp ? 'rotate-180' : '')}/>
              </button>
              {showHelp && (
                <div className="border-t border-[#E8EFEB] px-3 py-2">
                  {faqs.map((faq,index) => (
                    <div key={faq.question} className="border-b border-[#EEF2EF] last:border-0">
                      <button type="button" onClick={() => setActiveFaq(activeFaq === index ? null : index)} aria-expanded={activeFaq === index} className="flex w-full items-center gap-2 py-3 text-left">
                        <span className="min-w-0 flex-1 text-[10px] font-semibold text-[#294553]">{faq.question}</span>
                        <ChevronDown size={13} className={'shrink-0 text-[#397D78] transition-transform ' + (activeFaq === index ? 'rotate-180' : '')}/>
                      </button>
                      {activeFaq === index && (
                        <div className="pb-3">
                          <p className="text-[10px] leading-5 text-[#53666A]">{faq.answer}</p>
                          {faq.href && <button type="button" onClick={() => { onClose(); router.push(faq.href); }} className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold text-[#397D78]">{faq.link}<ArrowRight size={12}/></button>}
                        </div>
                      )}
                    </div>
                  ))}
                  <div className="mt-2 rounded-xl bg-[#172B3A] p-3">
                    <div className="text-[10px] font-semibold text-white">¿Necesitas hablar con nosotros?</div>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <a href={whatsappUrl} target="_blank" rel="noreferrer" aria-label={'WhatsApp ' + WHATSAPP_CONTACT_DISPLAY} className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#A9D1C7] px-2 py-2.5 text-[9px] font-bold text-[#172B3A]">
                        <MessageCircle size={13}/> WhatsApp
                      </a>
                      <a href={CALL_CONTACT_HREF} aria-label={'Llamar al ' + CALL_CONTACT_DISPLAY} className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-2 py-2.5 text-[9px] font-bold text-white">
                        <Phone size={13}/> Llamar
                      </a>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2 text-center text-[8px] text-white/65">
                      <span>{WHATSAPP_CONTACT_DISPLAY}</span>
                      <span>{CALL_CONTACT_DISPLAY}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <button type="button" onClick={goToAction} disabled={step === 5 && !bookingUrl} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#172B3A] px-4 py-3 text-[10px] font-bold text-white transition hover:bg-[#254657] disabled:opacity-40">
              {current.button}
              {step === 5 ? <Copy size={14}/> : <ArrowRight size={14}/>}
            </button>
          </div>
        </main>

        <footer className="shrink-0 border-t border-[#DDE7E2] bg-white px-4 py-3 sm:px-6">
          <div className="mx-auto flex max-w-[560px] items-center justify-between gap-3">
            <button type="button" onClick={onClose} className="text-[10px] font-semibold text-[#718087]">Salir</button>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => changeStep(step - 1)} disabled={step === 0} aria-label="Paso anterior" className="grid h-10 w-10 place-items-center rounded-xl border border-[#DDE7E2] text-[#294553] disabled:opacity-35">
                <ArrowLeft size={15}/>
              </button>
              {step < steps.length - 1 ? (
                <button type="button" onClick={() => changeStep(step + 1)} className="inline-flex min-w-[128px] items-center justify-center gap-2 rounded-xl bg-[#397D78] px-4 py-3 text-[10px] font-bold text-white hover:bg-[#2d6b67]">
                  Siguiente <ArrowRight size={14}/>
                </button>
              ) : (
                <button type="button" onClick={onClose} className="inline-flex min-w-[128px] items-center justify-center gap-2 rounded-xl bg-[#397D78] px-4 py-3 text-[10px] font-bold text-white hover:bg-[#2d6b67]">
                  Finalizar <Check size={14}/>
                </button>
              )}
            </div>
          </div>
        </footer>
      </section>
    </div>
  );
}
