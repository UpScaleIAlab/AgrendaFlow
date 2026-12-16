'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { buildWhatsAppContactHref, CALL_CONTACT_DISPLAY, CALL_CONTACT_HREF, WHATSAPP_CONTACT_DISPLAY } from '@/lib/contact';
import {
  ArrowLeft, ArrowRight, BookOpen, CalendarCheck, CalendarClock, Check,
  ChevronDown, CircleHelp, ClipboardCheck, Clock3, Copy, ExternalLink,
  MessageCircle, Phone, Scissors, Sparkles, Users, X,
} from 'lucide-react';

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

const supportMessage = 'Hola, estoy usando FM Digital Growth Agenda y necesito ayuda para configurar mi agenda.';
const whatsappUrl = buildWhatsAppContactHref(supportMessage);
const callUrl = CALL_CONTACT_HREF;

const sectorLabels: Record<TutorialSector, string> = {
  barber_beauty: 'barberías y peluquerías',
  beauty: 'negocios de belleza y estética',
  health: 'servicios de salud y atención clínica',
  professional: 'servicios profesionales',
  technical: 'servicios técnicos',
  education: 'educación y capacitación',
  business: 'empresas, instituciones y equipos',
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
    services: 'Registra cada corte, barba o tratamiento como un servicio distinto. Define su duración real y considera tiempo para limpieza o preparación.',
    schedule: 'Deja pausas entre clientes cuando las necesites. Usa bloqueos para colación, limpieza, compras o actividades fuera del local.',
  },
  beauty: {
    services: 'Separa los tratamientos por tipo de atención. Indica la duración real de cada procedimiento y evita agrupar servicios que requieren tiempos distintos.',
    schedule: 'Considera los tiempos de preparación, sanitización o recuperación entre atenciones. Usa bloqueos para proteger esos espacios.',
  },
  health: {
    services: 'Crea cada tipo de consulta o atención con su duración correspondiente. Solicita solo los datos necesarios para agendar y evita registrar antecedentes clínicos sensibles en notas generales.',
    schedule: 'Define los bloques de atención según la duración de cada consulta. Reserva pausas y tiempos administrativos mediante bloqueos.',
  },
  professional: {
    services: 'Diferencia reuniones iniciales, asesorías y seguimientos. Usa nombres claros y asigna a cada servicio su duración real.',
    schedule: 'Organiza los días de reuniones y deja espacios para preparación o trabajo interno. Utiliza bloqueos para esos periodos.',
  },
  technical: {
    services: 'Separa diagnóstico, reparación, instalación y mantención. Explica qué incluye cada servicio y qué información debe preparar el cliente.',
    schedule: 'Considera traslados y tiempos de preparación. Bloquea esos espacios para que no se ofrezcan horas que no puedes cumplir.',
  },
  education: {
    services: 'Registra clases, tutorías o sesiones por separado. Indica la duración y utiliza nombres que permitan distinguir nivel, materia o capacitación.',
    schedule: 'Define los bloques disponibles para clases y reserva pausas o preparación mediante bloqueos.',
  },
  business: {
    services: 'Identifica cada tipo de atención o reunión que ofrece tu organización. Mantén nombres claros y duraciones consistentes.',
    schedule: 'Configura la disponibilidad real de atención. Reserva reuniones internas, pausas y actividades institucionales con bloqueos.',
  },
  home: {
    services: 'Diferencia los tipos de visita y explica qué incluye cada servicio. Considera el tiempo de trabajo y el desplazamiento.',
    schedule: 'Agrupa las visitas por disponibilidad y considera el traslado entre domicilios. Usa bloqueos para evitar reservas consecutivas imposibles.',
  },
  independent: {
    services: 'Comienza con los servicios que realizas con mayor frecuencia. Define nombres, duración y precio de forma consistente.',
    schedule: 'Publica solo los horarios que puedes cumplir personalmente. Reserva tiempo para administración, preparación y descanso.',
  },
};

const steps = [
  {
    title: 'Conoce tu espacio de trabajo',
    short: 'Tu agenda',
    description: 'Aquí se reúnen las solicitudes de horas de tus clientes. Puedes revisar qué está pendiente, qué confirmaste y cómo se organiza tu día.',
    detail: 'Al principio puede estar vacía. Cuando lleguen solicitudes desde tu enlace público, aparecerán aquí para que puedas gestionarlas.',
    action: 'Revisar mi agenda',
    href: '/dashboard',
    icon: CalendarCheck,
    task: 'Ya sé dónde revisar mis reservas.',
  },
  {
    title: 'Publica tus servicios',
    short: 'Servicios',
    description: 'Agrega lo que ofreces, indica cuánto dura cada atención y establece su precio. Solo los servicios activos se muestran al momento de reservar.',
    detail: 'Estos ejemplos son una referencia para ' + 'tu rubro' + '. Cámbialos por los nombres, tiempos y precios reales de tu negocio.',
    action: 'Configurar servicios',
    href: '/dashboard/servicios',
    icon: Scissors,
    task: 'Tengo al menos un servicio activo.',
  },
  {
    title: 'Define cuándo atiendes',
    short: 'Horarios',
    description: 'Indica los días y horas en que recibes clientes. También puedes bloquear una fecha o un horario que no estará disponible.',
    detail: 'Los horarios y bloqueos determinan cuándo pueden solicitar una reserva. Revisa que reflejen tu disponibilidad real.',
    action: 'Configurar horarios',
    href: '/dashboard/horarios',
    icon: CalendarClock,
    task: 'Configuré mis días y horarios.',
  },
  {
    title: 'Gestiona cada solicitud',
    short: 'Reservas',
    description: 'Las nuevas solicitudes quedan pendientes. Desde la agenda puedes revisar los datos, confirmar, editar, completar o cancelar una reserva.',
    detail: 'Si cambias la fecha u hora de una reserva, revisa primero la disponibilidad e indica el motivo del cambio.',
    action: 'Abrir mi agenda',
    href: '/dashboard',
    icon: ClipboardCheck,
    task: 'Entiendo cómo gestionar una solicitud.',
  },
  {
    title: 'Mantén tus clientes organizados',
    short: 'Clientes',
    description: 'Consulta los datos de contacto y el historial asociado a las reservas de tu negocio. Así puedes encontrar la información sin revisar conversaciones antiguas.',
    detail: 'En salud, el formulario de reserva también solicita RUT. Trata los datos de clientes de acuerdo con la finalidad de atención de tu negocio.',
    action: 'Ver mis clientes',
    href: '/dashboard/clientes',
    icon: Users,
    task: 'Sé dónde consultar el historial de clientes.',
  },
  {
    title: 'Comparte tu agenda online',
    short: 'Tu enlace',
    description: 'Tu enlace público permite que las personas vean tus servicios y horarios disponibles y envíen una solicitud desde su teléfono o computador.',
    detail: 'Puedes compartirlo por WhatsApp, Instagram, Facebook o tu sitio web. La solicitud queda pendiente hasta que la gestiones en tu agenda.',
    action: 'Copiar enlace',
    href: '',
    icon: BookOpen,
    task: 'Copié mi enlace de reservas.',
  },
];

const faqs = [
  {
    question: '¿Cómo agrego o cambio un servicio?',
    answer: 'Entra a Servicios. Desde ahí puedes crear un servicio, cambiar su nombre, duración y precio. Si ya tiene reservas asociadas, es mejor pausarlo en lugar de eliminarlo para conservar el historial.',
    href: '/dashboard/servicios',
    link: 'Ir a Servicios',
  },
  {
    question: '¿Cómo cambio mis horarios o bloqueo una hora?',
    answer: 'En Horarios puedes configurar los días de atención y crear bloqueos para una fecha específica o para repetirlos cada semana. Un bloqueo evita que se ofrezca ese espacio al público.',
    href: '/dashboard/horarios',
    link: 'Ir a Horarios',
  },
  {
    question: '¿Qué hago cuando llega una reserva?',
    answer: 'Abre Mi agenda y revisa la solicitud pendiente. Desde la tarjeta de la reserva puedes confirmar, editar, completar o cancelar según corresponda.',
    href: '/dashboard',
    link: 'Ir a Mi agenda',
  },
  {
    question: '¿Dónde encuentro el historial de un cliente?',
    answer: 'En Clientes puedes consultar los registros asociados a tu negocio. Las fichas se generan a partir de las reservas registradas.',
    href: '/dashboard/clientes',
    link: 'Ir a Clientes',
  },
  {
    question: '¿Cómo comparto mi enlace de reservas?',
    answer: 'Copia el enlace desde el último paso de esta guía o desde el panel de tu agenda. Después pégalo en tu biografía de Instagram, en WhatsApp o envíalo directamente a tus clientes.',
    href: '',
    link: '',
  },
];

export function OnboardingTutorial({ open, onClose, sector, businessName, bookingUrl }: Props) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [completed, setCompleted] = useState<number[]>([]);
  const [copied, setCopied] = useState(false);
  const [activeFaq, setActiveFaq] = useState<number | null>(null);

  useEffect(() => {
    if (open) {
      setStep(0);
      setCompleted([]);
      setCopied(false);
      setActiveFaq(null);
    }
  }, [open]);

  if (!open) return null;

  const current = steps[step];
  const Icon = current.icon;
  const sectorKey = sector as TutorialSector;
  const label = sectorLabels[sectorKey] || 'tu tipo de negocio';
  const exampleServices = sectorExamples[sectorKey] || ['Servicio inicial', 'Atención principal', 'Seguimiento'];
  const tips = sectorTips[sectorKey];
  const contextualDetail = step === 1 ? (tips?.services || current.detail.replace('tu rubro', label)) :
    step === 2 ? (tips?.schedule || current.detail) : current.detail;
  const completedCount = completed.length;

  const toggleCompleted = () => {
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
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      window.prompt('Copia tu enlace de reservas:', bookingUrl);
    }
  };

  const openSection = () => {
    if (step === 5) {
      void copyBookingUrl();
      return;
    }
    onClose();
    router.push(current.href);
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-[#10232C]/75 p-2 backdrop-blur-md sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="relative my-auto flex max-h-[96vh] w-full max-w-[1040px] flex-col overflow-hidden rounded-[28px] border border-[#DDE7E2] bg-[#F5F7F4] shadow-[0_28px_90px_rgba(13,35,43,.35)] sm:min-h-[660px] sm:flex-row">
        <aside className="flex shrink-0 flex-col bg-[#172B3A] px-5 py-5 text-white sm:w-[250px] sm:px-6 sm:py-7">
          <div className="flex items-center justify-between sm:block">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#A9D1C7]/25 bg-white/5 px-3 py-1.5 text-[9px] font-bold uppercase tracking-[.16em] text-[#A9D1C7]">
                <Sparkles size={12}/> FM Digital Growth
              </div>
              <h2 className="mt-4 text-xl font-semibold tracking-[-.04em]">Tu guía interactiva</h2>
              <p className="mt-1 text-[11px] leading-5 text-white/60">{businessName || 'Tu negocio'} · {label}</p>
            </div>
            <button type="button" onClick={onClose} aria-label="Cerrar tutorial" className="grid h-9 w-9 place-items-center rounded-full border border-white/15 text-white/80 hover:bg-white/10 sm:hidden">
              <X size={17}/>
            </button>
          </div>

          <div className="mt-5 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[.06] p-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#397D78] text-white"><BookOpen size={18}/></div>
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-semibold text-[#A9D1C7]">Tu progreso</div>
              <div className="mt-1 text-[11px] text-white/75">{completedCount} de 6 pasos marcados</div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/15">
                <div className="h-full rounded-full bg-[#A9D1C7] transition-all" style={{ width: ((completedCount / 6) * 100) + '%' }}/>
              </div>
            </div>
          </div>

          <nav aria-label="Pasos de la guía" className="mt-5 grid grid-cols-3 gap-2 sm:grid-cols-1">
            {steps.map((item, index) => {
              const StepIcon = item.icon;
              const selected = index === step;
              const done = completed.includes(index);
              return (
                <button
                  key={item.short}
                  type="button"
                  onClick={() => setStep(index)}
                  aria-current={selected ? 'step' : undefined}
                  className={'flex min-w-0 items-center gap-2 rounded-xl border px-2.5 py-2.5 text-left transition ' +
                    (selected ? 'border-[#A9D1C7]/60 bg-[#397D78] text-white shadow-lg shadow-black/10' : 'border-white/10 text-white/65 hover:bg-white/10')}
                >
                  <span className={'grid h-7 w-7 shrink-0 place-items-center rounded-lg ' + (selected ? 'bg-white/15' : 'bg-white/5')}>
                    {done ? <Check size={14}/> : <StepIcon size={14}/>}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[9px] font-bold uppercase tracking-[.12em] opacity-65">0{index + 1}</span>
                    <span className="block truncate text-[10px] font-semibold">{item.short}</span>
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="mt-auto hidden rounded-2xl border border-[#A9D1C7]/20 bg-[#397D78]/20 p-3 sm:block">
            <div className="flex items-center gap-2 text-[10px] font-semibold text-[#A9D1C7]"><CircleHelp size={14}/> ¿Necesitas ayuda?</div>
            <p className="mt-1.5 text-[10px] leading-5 text-white/65">Te orientamos directamente por WhatsApp.</p>
            <a href={whatsappUrl} target="_blank" rel="noreferrer" aria-label={'WhatsApp ' + WHATSAPP_CONTACT_DISPLAY} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#A9D1C7] px-3 py-2.5 text-[10px] font-bold text-[#172B3A] transition hover:bg-white">
              <MessageCircle size={14}/> WhatsApp · {WHATSAPP_CONTACT_DISPLAY}
            </a>
            <a href={callUrl} aria-label={'Llamar al ' + CALL_CONTACT_DISPLAY} className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/5 px-3 py-2.5 text-[10px] font-bold text-white transition hover:bg-white/10">
              <Phone size={14}/> Llamar · {CALL_CONTACT_DISPLAY}
            </a>
          </div>
        </aside>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
          <header className="hidden items-center justify-between border-b border-[#DDE7E2] bg-white px-7 py-4 sm:flex">
            <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.14em] text-[#397D78]">
              <span className="h-2 w-2 rounded-full bg-[#397D78]"/> Primeros pasos · Paso {step + 1} de 6
            </div>
            <button type="button" onClick={onClose} aria-label="Cerrar tutorial" className="grid h-9 w-9 place-items-center rounded-full border border-[#E2E9E5] text-[#53666A] hover:bg-[#F5F7F4]"><X size={16}/></button>
          </header>

          <div className="flex-1 px-4 py-5 sm:px-7 sm:py-6">
            <div className="mb-5 flex items-center justify-between sm:hidden">
              <span className="text-[10px] font-bold uppercase tracking-[.14em] text-[#397D78]">Paso {step + 1} de 6</span>
              <button type="button" onClick={onClose} className="rounded-full border border-[#DDE7E2] p-2 text-[#53666A]" aria-label="Cerrar tutorial"><X size={15}/></button>
            </div>

            <div className="grid gap-5 xl:grid-cols-[1.1fr_.9fr]">
              <div>
                <div className="flex items-center gap-3">
                  <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#DCEBE6] text-[#397D78] shadow-sm"><Icon size={23}/></div>
                  <div className="min-w-0">
                    <div className="text-[9px] font-bold uppercase tracking-[.16em] text-[#397D78]">{current.short} · FM Digital Growth</div>
                    <div className="mt-1 text-[11px] text-[#718087]">Una guía práctica para {label}.</div>
                  </div>
                </div>
                <h3 id="onboarding-title" className="mt-5 text-[26px] font-semibold leading-[1.12] tracking-[-.045em] text-[#172B3A] sm:text-[32px]">{current.title}</h3>
                <p className="mt-3 max-w-xl text-[12px] leading-6 text-[#53666A] sm:text-[13px]">{current.description}</p>

                <div className="mt-5 overflow-hidden rounded-2xl border border-[#DDE7E2] bg-white shadow-sm">
                  <div className="flex items-center justify-between border-b border-[#E8EFEB] px-4 py-3">
                    <div className="text-[9px] font-bold uppercase tracking-[.13em] text-[#397D78]">Así funciona</div>
                    <span className="rounded-full bg-[#F0F6F3] px-2.5 py-1 text-[9px] font-semibold text-[#397D78]">Ejemplo ilustrativo</span>
                  </div>
                  <div className="p-4">
                    {step === 0 && (
                      <div>
                        <div className="mb-3 flex items-center justify-between">
                          <div className="text-[13px] font-semibold text-[#172B3A]">Resumen de tu agenda</div>
                          <span className="rounded-lg bg-[#F5F7F4] px-2 py-1 text-[9px] text-[#718087]">Hoy</span>
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          {[['03','Pendientes'],['05','Confirmadas'],['02','Completadas']].map(([value,label])=>(
                            <div key={label} className="rounded-xl bg-[#F5F7F4] p-3">
                              <div className="text-xl font-semibold tabular-nums text-[#172B3A]">{value}</div>
                              <div className="mt-1 text-[9px] text-[#718087]">{label}</div>
                            </div>
                          ))}
                        </div>
                        <div className="mt-3 space-y-2">
                          {[['09:00','Solicitud nueva','Pendiente'],['10:30','Atención confirmada','Confirmada'],['12:00','Espacio disponible','Libre']].map(([time,title,status])=>(
                            <div key={time} className="flex items-center gap-3 rounded-xl border border-[#E8EFEB] px-3 py-2.5">
                              <span className="text-[10px] font-bold text-[#397D78]">{time}</span>
                              <span className="min-w-0 flex-1 truncate text-[10px] font-medium text-[#294553]">{title}</span>
                              <span className="rounded-full bg-[#F0F6F3] px-2 py-1 text-[8px] font-semibold text-[#397D78]">{status}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {step === 1 && (
                      <div>
                        <div className="mb-3 text-[13px] font-semibold text-[#172B3A]">Ejemplos de servicios para tu actividad</div>
                        <div className="space-y-2">
                          {exampleServices.map((name,index)=>(
                            <div key={name} className="flex items-center gap-3 rounded-xl border border-[#E8EFEB] p-3">
                              <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#DCEBE6] text-[#397D78]"><Scissors size={16}/></div>
                              <div className="min-w-0 flex-1">
                                <div className="text-[11px] font-semibold text-[#294553]">{name}</div>
                                <div className="mt-1 text-[9px] text-[#718087]">{index === 0 ? '30 minutos' : index === 1 ? '45 minutos' : '60 minutos'} · Ejemplo editable</div>
                              </div>
                              <span className="rounded-full bg-[#F0F6F3] px-2 py-1 text-[9px] font-semibold text-[#397D78]">Activo</span>
                            </div>
                          ))}
                        </div>
                        <p className="mt-3 text-[10px] leading-5 text-[#718087]">{contextualDetail}</p>
                      </div>
                    )}
                    {step === 2 && (
                      <div>
                        <div className="mb-3 flex items-center justify-between">
                          <div className="text-[13px] font-semibold text-[#172B3A]">Disponibilidad semanal</div>
                          <Clock3 size={16} className="text-[#397D78]"/>
                        </div>
                        <div className="grid grid-cols-7 gap-1.5">
                          {['L','M','M','J','V','S','D'].map((day,index)=>(
                            <div key={day+index} className={'rounded-lg py-2 text-center text-[10px] font-semibold ' + ([0,1,2,3,4].includes(index) ? 'bg-[#397D78] text-white' : 'bg-[#F5F7F4] text-[#A3AFAB]')}>{day}</div>
                          ))}
                        </div>
                        <div className="mt-3 rounded-xl bg-[#F5F7F4] p-3">
                          <div className="flex items-center justify-between text-[10px] text-[#53666A]"><span>Horario de ejemplo</span><strong className="text-[#172B3A]">09:00 – 18:00</strong></div>
                          <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#E0EAE5]"><div className="h-full w-[72%] rounded-full bg-[#397D78]"/></div>
                          <div className="mt-2 flex items-center gap-2 text-[9px] text-[#718087]"><span className="h-2 w-2 rounded-full bg-[#A9D1C7]"/> Bloqueo de ejemplo: 13:00 – 14:00</div>
                        </div>
                        <p className="mt-3 text-[10px] leading-5 text-[#718087]">{contextualDetail}</p>
                      </div>
                    )}
                    {step === 3 && (
                      <div>
                        <div className="mb-3 text-[13px] font-semibold text-[#172B3A]">Estados de una solicitud</div>
                        <div className="grid grid-cols-2 gap-2">
                          {[
                            ['Pendiente','Revisar solicitud','bg-[#FFF4E5] text-[#986A2D]'],
                            ['Confirmada','Hora reservada','bg-[#EAF4EF] text-[#397D78]'],
                            ['Completada','Atención realizada','bg-[#EAF0F7] text-[#45617A]'],
                            ['Cancelada','Hora liberada','bg-[#F8ECE9] text-[#A45F52]'],
                          ].map(([status,detail,style])=>(
                            <div key={status} className="rounded-xl border border-[#E8EFEB] p-3">
                              <span className={'inline-flex rounded-full px-2 py-1 text-[9px] font-bold ' + style}>{status}</span>
                              <div className="mt-2 text-[9px] text-[#718087]">{detail}</div>
                            </div>
                          ))}
                        </div>
                        <p className="mt-3 text-[10px] leading-5 text-[#718087]">{contextualDetail}</p>
                      </div>
                    )}
                    {step === 4 && (
                      <div>
                        <div className="flex items-center gap-3">
                          <div className="grid h-11 w-11 place-items-center rounded-full bg-[#DCEBE6] text-sm font-bold text-[#397D78]">CR</div>
                          <div>
                            <div className="text-[12px] font-semibold text-[#172B3A]">Ejemplo de cliente</div>
                            <div className="mt-1 text-[9px] text-[#718087]">Registro ilustrativo · No es un cliente real</div>
                          </div>
                        </div>
                        <div className="mt-3 grid grid-cols-2 gap-2">
                          <div className="rounded-xl bg-[#F5F7F4] p-3"><div className="text-[9px] text-[#718087]">Reservas</div><div className="mt-1 text-lg font-semibold text-[#172B3A]">4</div></div>
                          <div className="rounded-xl bg-[#F5F7F4] p-3"><div className="text-[9px] text-[#718087]">Última visita</div><div className="mt-1 text-[11px] font-semibold text-[#172B3A]">Reciente</div></div>
                        </div>
                        <div className="mt-3 rounded-xl border border-[#E8EFEB] p-3">
                          <div className="flex items-center gap-2 text-[10px] font-semibold text-[#397D78]"><Users size={14}/> Historial de atenciones</div>
                          <div className="mt-2 space-y-2 text-[9px] text-[#718087]"><div className="flex justify-between"><span>Servicio registrado</span><span>Completada</span></div><div className="flex justify-between"><span>Reserva anterior</span><span>Completada</span></div></div>
                        </div>
                      </div>
                    )}
                    {step === 5 && (
                      <div>
                        <div className="mb-3 text-[13px] font-semibold text-[#172B3A]">Tu enlace público</div>
                        <div className="rounded-xl border border-[#DDE7E2] bg-[#F5F7F4] p-3">
                          <div className="break-all text-[10px] font-semibold leading-5 text-[#294553]">{bookingUrl || 'Tu enlace aparecerá cuando el negocio esté configurado.'}</div>
                          <button type="button" onClick={copyBookingUrl} disabled={!bookingUrl} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#397D78] px-3 py-3 text-[10px] font-bold text-white transition hover:bg-[#2d6b67] disabled:opacity-40">
                            {copied ? <Check size={14}/> : <Copy size={14}/>}
                            {copied ? '¡Enlace copiado!' : 'Copiar enlace'}
                          </button>
                        </div>
                        <p className="mt-3 text-[10px] leading-5 text-[#718087]">{contextualDetail}</p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-4 rounded-2xl border border-[#DDE7E2] bg-[#EAF3EF] p-4">
                  <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.12em] text-[#397D78]"><Sparkles size={14}/> Recomendación para tu rubro</div>
                  <p className="mt-2 text-[11px] leading-5 text-[#45615D]">
                    {step === 1 ? (tips?.services || 'Mantén tus servicios claros y con duraciones realistas.') :
                     step === 2 ? (tips?.schedule || 'Publica solo horarios en los que puedas atender.') :
                     step === 4 && sectorKey === 'health' ? 'Solicita solo los datos necesarios para la atención y resguarda la información de tus pacientes.' :
                     step === 5 ? 'Prueba tu enlace desde otro teléfono o navegador para revisar la experiencia de tus clientes.' :
                     'Configura primero lo esencial. Puedes volver a esta guía cuando necesites revisar algún paso.'}
                  </p>
                </div>
              </div>

              <aside className="space-y-3">
                <div className="rounded-2xl border border-[#DDE7E2] bg-white p-4 shadow-sm sm:p-5">
                  <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.13em] text-[#397D78]"><ClipboardCheck size={14}/> Tu siguiente acción</div>
                  <div className="mt-2 text-[15px] font-semibold text-[#172B3A]">{current.action}</div>
                  <p className="mt-1.5 text-[10px] leading-5 text-[#718087]">
                    {step === 5 ? 'Copia el enlace y guárdalo para compartirlo con tus clientes.' : 'Abre esta sección y realiza la configuración en tu propia cuenta.'}
                  </p>
                  <button type="button" onClick={openSection} disabled={step === 5 && !bookingUrl} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#172B3A] px-4 py-3 text-[11px] font-bold text-white transition hover:bg-[#254657] disabled:opacity-40">
                    {step === 5 ? (copied ? 'Copiado' : current.action) : current.action}
                    {step === 5 ? <Copy size={14}/> : <ExternalLink size={14}/>}
                  </button>
                  <button type="button" onClick={toggleCompleted} className={'mt-3 flex w-full items-center gap-2 rounded-xl border px-3 py-3 text-left text-[10px] font-semibold transition ' +
                    (completed.includes(step) ? 'border-[#397D78] bg-[#EAF3EF] text-[#286B58]' : 'border-[#DDE7E2] text-[#53666A] hover:bg-[#F5F7F4]')}>
                    <span className={'grid h-5 w-5 place-items-center rounded-md border ' + (completed.includes(step) ? 'border-[#397D78] bg-[#397D78] text-white' : 'border-[#C9D5D0]')}>
                      {completed.includes(step) && <Check size={12}/>}
                    </span>
                    {completed.includes(step) ? 'Paso marcado como listo' : current.task}
                  </button>
                </div>

                <div className="rounded-2xl border border-[#DDE7E2] bg-white p-4">
                  <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.13em] text-[#397D78]"><CircleHelp size={14}/> ¿Tienes una duda?</div>
                  <p className="mt-2 text-[10px] leading-5 text-[#718087]">Abre las respuestas rápidas al final de la guía o escríbenos directamente.</p>
                  <a href={whatsappUrl} target="_blank" rel="noreferrer" aria-label={'WhatsApp ' + WHATSAPP_CONTACT_DISPLAY} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-3 py-3 text-[10px] font-bold text-[#103D2A] transition hover:bg-[#1fbd5a]">
                    <MessageCircle size={15}/> ¿Más dudas? WhatsApp · {WHATSAPP_CONTACT_DISPLAY}
                  </a>
                  <a href={callUrl} aria-label={'Llamar al ' + CALL_CONTACT_DISPLAY} className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#DDE7E2] bg-white px-3 py-3 text-[10px] font-bold text-[#294553] transition hover:bg-[#F5F7F4]">
                    <Phone size={15}/> Llamar · {CALL_CONTACT_DISPLAY}
                  </a>
                </div>
              </aside>
            </div>

            <section className="mt-6 rounded-2xl border border-[#DDE7E2] bg-white p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.13em] text-[#397D78]"><CircleHelp size={14}/> Centro de ayuda</div>
                  <h4 className="mt-1 text-[14px] font-semibold text-[#172B3A]">Respuestas a las dudas más comunes</h4>
                </div>
                <span className="rounded-full bg-[#EAF3EF] px-2.5 py-1 text-[9px] font-semibold text-[#397D78]">Interactivo</span>
              </div>
              <div className="mt-3 space-y-2">
                {faqs.map((faq,index)=>(
                  <div key={faq.question} className="overflow-hidden rounded-xl border border-[#E5ECE8]">
                    <button type="button" onClick={()=>setActiveFaq(activeFaq===index?null:index)} aria-expanded={activeFaq===index} className="flex w-full items-center gap-3 px-3.5 py-3 text-left transition hover:bg-[#F7FAF8]">
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#DCEBE6] text-[#397D78] text-[10px] font-bold">{index+1}</span>
                      <span className="min-w-0 flex-1 text-[10px] font-semibold text-[#294553] sm:text-[11px]">{faq.question}</span>
                      <ChevronDown size={15} className={'shrink-0 text-[#397D78] transition-transform ' + (activeFaq===index?'rotate-180':'')}/>
                    </button>
                    {activeFaq===index && (
                      <div className="border-t border-[#E8EFEB] bg-[#F7FAF8] px-4 py-3 pl-[54px]">
                        <p className="text-[10px] leading-5 text-[#53666A]">{faq.answer}</p>
                        {faq.href && <button type="button" onClick={()=>{onClose();router.push(faq.href)}} className="mt-2 inline-flex items-center gap-1.5 text-[10px] font-bold text-[#397D78] underline underline-offset-2">{faq.link}<ArrowRight size={12}/></button>}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#172B3A] p-3.5 text-white">
                <div>
                  <div className="text-[11px] font-semibold">¿Tienes más dudas?</div>
                  <div className="mt-1 text-[9px] text-white/65">Habla directamente con FM Digital Growth.</div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a href={whatsappUrl} target="_blank" rel="noreferrer" aria-label={'WhatsApp ' + WHATSAPP_CONTACT_DISPLAY} className="inline-flex items-center gap-2 rounded-xl bg-[#A9D1C7] px-3.5 py-2.5 text-[10px] font-bold text-[#172B3A] transition hover:bg-white"><MessageCircle size={14}/> WhatsApp · {WHATSAPP_CONTACT_DISPLAY}</a>
                  <a href={callUrl} aria-label={'Llamar al ' + CALL_CONTACT_DISPLAY} className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-3.5 py-2.5 text-[10px] font-bold text-white transition hover:bg-white/10"><Phone size={14}/> Llamar · {CALL_CONTACT_DISPLAY}</a>
                </div>
              </div>
            </section>

            <footer className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#DDE7E2] pt-4">
              <button type="button" onClick={onClose} className="text-[10px] font-semibold text-[#718087] underline underline-offset-4">Cerrar guía por ahora</button>
              <div className="flex items-center gap-2">
                <button type="button" onClick={()=>setStep(value=>Math.max(0,value-1))} disabled={step===0} aria-label="Paso anterior" className="grid h-10 w-10 place-items-center rounded-full border border-[#DDE7E2] bg-white text-[#294553] hover:bg-[#F5F7F4] disabled:cursor-not-allowed disabled:opacity-35"><ArrowLeft size={15}/></button>
                {step < steps.length-1 ? (
                  <button type="button" onClick={()=>setStep(value=>Math.min(steps.length-1,value+1))} className="inline-flex items-center gap-2 rounded-xl bg-[#397D78] px-5 py-3 text-[10px] font-bold text-white shadow-md shadow-[#397D78]/20 transition hover:bg-[#2d6b67]">Siguiente paso <ArrowRight size={14}/></button>
                ) : (
                  <button type="button" onClick={onClose} className="inline-flex items-center gap-2 rounded-xl bg-[#397D78] px-5 py-3 text-[10px] font-bold text-white shadow-md shadow-[#397D78]/20 transition hover:bg-[#2d6b67]">Terminar guía <Check size={14}/></button>
                )}
              </div>
            </footer>
          </div>
        </div>
      </section>
    </div>
  );
}
