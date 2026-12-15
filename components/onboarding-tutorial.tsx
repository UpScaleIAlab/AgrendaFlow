'use client';

import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, CalendarCheck, CalendarClock, Check, Copy, Scissors, Users, X } from 'lucide-react';

type TutorialSector =
  | 'barber_beauty'
  | 'beauty'
  | 'health'
  | 'professional'
  | 'technical'
  | 'education'
  | 'business'
  | 'home'
  | 'independent';

type Props = {
  open: boolean;
  onClose: () => void;
  sector: string;
  businessName: string;
  bookingUrl: string;
};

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

const sectorGuides: Record<TutorialSector, { services: string; schedule: string }> = {
  barber_beauty: {
    services: 'Registra cada corte, barba o tratamiento como un servicio distinto. Define su duración real y bloquea tiempo adicional para limpieza o preparación cuando lo necesites.',
    schedule: 'Configura tus días de atención y considera pausas entre clientes. Usa los bloqueos para colación, limpieza, compras o actividades fuera del local.',
  },
  beauty: {
    services: 'Separa los tratamientos por tipo de atención. Indica la duración real de cada procedimiento y evita agrupar servicios que requieren tiempos o preparación diferentes.',
    schedule: 'Considera los tiempos de preparación, sanitización o recuperación entre atenciones. Usa bloqueos puntuales o semanales para reservar esos espacios.',
  },
  health: {
    services: 'Crea cada tipo de consulta o atención con su duración correspondiente. Solicita solo los datos necesarios para agendar y evita registrar antecedentes clínicos sensibles en notas generales.',
    schedule: 'Define los bloques de atención según la duración de cada consulta. Reserva pausas y tiempos administrativos mediante bloqueos para evitar sobrecargar la agenda.',
  },
  professional: {
    services: 'Diferencia reuniones iniciales, asesorías y seguimientos. Usa nombres claros y asigna a cada servicio su duración real para que el cliente seleccione correctamente.',
    schedule: 'Organiza los días de reuniones y deja espacios para preparación o trabajo interno. Los bloqueos ayudan a reservar periodos que no deben ofrecerse al público.',
  },
  technical: {
    services: 'Separa diagnóstico, reparación, instalación y mantención. En la descripción del servicio explica qué incluye la visita y qué información debe preparar el cliente.',
    schedule: 'Al planificar visitas, considera traslados y tiempos de preparación. Bloquea esos espacios para que no se ofrezcan horas que no puedes cumplir.',
  },
  education: {
    services: 'Registra clases, tutorías o sesiones por separado. Indica la duración de cada sesión y utiliza nombres que permitan distinguir nivel, materia o tipo de capacitación.',
    schedule: 'Define los bloques disponibles para clases y reserva pausas o preparación. Si una sesión no se puede agendar en determinado horario, utiliza un bloqueo.',
  },
  business: {
    services: 'Identifica cada tipo de atención o reunión que ofrece tu organización. Mantén nombres claros y duraciones consistentes para que las solicitudes lleguen bien clasificadas.',
    schedule: 'Configura la disponibilidad que realmente puede atender tu agenda. Reserva reuniones internas, pausas y actividades institucionales con bloqueos.',
  },
  home: {
    services: 'Diferencia los tipos de visita y explica brevemente qué incluye cada servicio. Considera en la duración el trabajo y el tiempo que necesitas para desplazarte.',
    schedule: 'Agrupa las visitas por disponibilidad y considera el traslado entre domicilios. Usa bloqueos para proteger esos tiempos y evitar reservas consecutivas imposibles.',
  },
  independent: {
    services: 'Comienza con los servicios que realizas con mayor frecuencia. Define nombres, duración y precio de forma consistente; luego puedes ajustar cada ficha cuando cambie tu oferta.',
    schedule: 'Publica solo los horarios que puedes cumplir personalmente. Reserva tiempo para administración, preparación y descanso mediante bloqueos.',
  },
};

const steps = [
  {
    eyebrow: 'Paso 1 de 6 · Tu espacio',
    title: 'Esta es tu agenda de trabajo',
    description: 'Desde aquí vas a organizar las solicitudes, revisar qué horas tienes ocupadas y mantener los datos de tus clientes en un mismo lugar.',
    detail: 'La agenda parte con datos de tu negocio. A medida que agregues servicios, horarios y reservas, esta vista se irá completando.',
    icon: CalendarCheck,
    section: 'Mi agenda',
  },
  {
    eyebrow: 'Paso 2 de 6 · Servicios',
    title: 'Primero crea lo que ofreces',
    description: 'En Servicios agrega cada atención, define cuánto dura y establece su precio. Tus clientes podrán elegir entre los servicios activos al reservar.',
    detail: 'Ejemplos para tu rubro: corte y barba, limpieza facial, evaluación inicial, asesoría, diagnóstico, clase o visita a domicilio. Usa los nombres y valores reales de tu negocio.',
    icon: Scissors,
    section: 'Servicios',
  },
  {
    eyebrow: 'Paso 3 de 6 · Disponibilidad',
    title: 'Configura tus horarios',
    description: 'Indica qué días atiendes y a qué hora comienzas y terminas. También puedes bloquear un horario por almuerzo, trámites, descanso o una actividad puntual.',
    detail: 'Los horarios y bloqueos definen cuándo pueden solicitar una reserva tus clientes. Puedes crear bloqueos para una fecha específica o repetirlos cada semana.',
    icon: CalendarClock,
    section: 'Horarios',
  },
  {
    eyebrow: 'Paso 4 de 6 · Solicitudes',
    title: 'Administra las reservas desde tu agenda',
    description: 'Cuando alguien solicita una hora, aparece como pendiente. Desde la agenda puedes revisar sus datos, confirmar, editar, completar o cancelar la reserva.',
    detail: 'Antes de cambiar la fecha u hora de una reserva, revisa la disponibilidad y registra el motivo del cambio para mantener el contexto.',
    icon: CalendarCheck,
    section: 'Mi agenda',
  },
  {
    eyebrow: 'Paso 5 de 6 · Clientes',
    title: 'Consulta los datos y el historial',
    description: 'Las reservas registradas alimentan el historial de clientes. Puedes revisar sus datos de contacto, servicios solicitados y visitas anteriores.',
    detail: 'En salud, el RUT también se solicita en el formulario público de reserva. Utiliza los datos de clientes de acuerdo con la finalidad de atención de tu negocio.',
    icon: Users,
    section: 'Clientes',
  },
  {
    eyebrow: 'Paso 6 de 6 · Publica tu enlace',
    title: 'Comparte tu agenda online',
    description: 'Tu enlace permite que los clientes vean los servicios y horarios disponibles y envíen una solicitud desde su teléfono o computador.',
    detail: 'Compártelo por WhatsApp, Instagram, tu sitio web o donde tus clientes suelen encontrarte. La solicitud queda pendiente hasta que la gestiones en tu agenda.',
    icon: BookOpen,
    section: 'Enlace de reservas',
  },
];

export function OnboardingTutorial({ open, onClose, sector, businessName, bookingUrl }: Props) {
  const [step, setStep] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) {
      setStep(0);
      setCopied(false);
    }
  }, [open]);

  if (!open) return null;

  const current = steps[step];
  const Icon = current.icon;
  const label = sectorLabels[sector as TutorialSector] || 'tu tipo de negocio';
  const sectorGuide = sectorGuides[sector as TutorialSector];
  const contextualDetail = step === 1
    ? sectorGuide?.services || current.detail
    : step === 2
      ? sectorGuide?.schedule || current.detail
      : current.detail;

  const copyBookingUrl = async () => {
    if (!bookingUrl) return;
    try {
      await navigator.clipboard.writeText(bookingUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt('Copia tu enlace de reservas:', bookingUrl);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-[#10232C]/65 p-3 backdrop-blur-sm sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="relative my-auto w-full max-w-[620px] overflow-hidden rounded-[26px] border border-[#DDE7E2] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E2E9E5] px-5 py-4 sm:px-7">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[.16em] text-[#397D78]">Guía de inicio · FM Digital Growth</div>
            <div className="mt-1 text-[11px] text-[#718087]">{businessName || 'Tu negocio'} · {label}</div>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar tutorial" className="grid h-9 w-9 place-items-center rounded-full border border-[#E2E9E5] text-[#53666A] hover:bg-[#F5F7F4]">
            <X size={17}/>
          </button>
        </div>

        <div className="px-5 py-7 sm:px-8 sm:py-9">
          <div className="mb-6 flex items-center gap-2" aria-label={`Paso ${step + 1} de ${steps.length}`}>
            {steps.map((item, index) => (
              <span key={item.section + index} className={`h-1.5 flex-1 rounded-full ${index <= step ? 'bg-[#397D78]' : 'bg-[#E2E9E5]'}`}/>
            ))}
          </div>

          <div className="grid h-14 w-14 place-items-center rounded-2xl bg-[#DCEBE6] text-[#397D78]">
            <Icon size={25}/>
          </div>
          <div className="mt-6 text-[10px] font-semibold uppercase tracking-[.15em] text-[#397D78]">{current.eyebrow}</div>
          <h2 id="onboarding-title" className="mt-2 text-[25px] font-semibold leading-tight tracking-[-.04em] text-[#172B3A] sm:text-[31px]">{current.title}</h2>
          <p className="mt-3 text-[13px] leading-7 text-[#53666A]">{current.description}</p>

          <div className="mt-5 rounded-2xl border border-[#DDE7E2] bg-[#F7FAF8] p-4 sm:p-5">
            <div className="text-[10px] font-bold uppercase tracking-[.12em] text-[#397D78]">{current.section}</div>
            <p className="mt-2 text-[12px] leading-6 text-[#53666A]">{contextualDetail}</p>
            {step === 5 && bookingUrl && (
              <div className="mt-4 rounded-xl border border-[#DDE7E2] bg-white p-3">
                <div className="break-all text-[11px] font-medium text-[#294553]">{bookingUrl}</div>
                <button type="button" onClick={copyBookingUrl} className="btn-secondary mt-3 w-full justify-center">
                  {copied ? <Check size={14}/> : <Copy size={14}/>}
                  {copied ? 'Enlace copiado' : 'Copiar enlace de reservas'}
                </button>
              </div>
            )}
          </div>

          <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
            <button type="button" onClick={onClose} className="text-[11px] font-semibold text-[#718087] underline underline-offset-4">
              Omitir tutorial
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setStep(value => Math.max(0, value - 1))}
                disabled={step === 0}
                className="grid h-10 w-10 place-items-center rounded-full border border-[#DDE7E2] text-[#294553] hover:bg-[#F5F7F4] disabled:cursor-not-allowed disabled:opacity-35"
                aria-label="Paso anterior"
              >
                <ArrowLeft size={16}/>
              </button>
              {step < steps.length - 1 ? (
                <button type="button" onClick={() => setStep(value => Math.min(steps.length - 1, value + 1))} className="btn-primary">
                  Siguiente <ArrowRight size={15}/>
                </button>
              ) : (
                <button type="button" onClick={onClose} className="btn-primary">
                  Finalizar tutorial <Check size={15}/>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
