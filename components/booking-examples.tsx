'use client';

import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CalendarDays, Clock3, UserRound, Pause, Play } from 'lucide-react';

const examples = [
  {
    sector: 'Barbería / Peluquería',
    client: 'Camila Rojas',
    phone: '+56 9 •••• ••••',
    service: 'Corte + perfilado',
    date: '10 de diciembre',
    time: '11:30 hrs.',
    message: 'Tus clientes eligen corte, barba o perfilado desde un enlace. Tú recibes cada solicitud ordenada y decides cuándo confirmarla.',
  },
  {
    sector: 'Salud / Atención clínica',
    client: 'Matías González',
    phone: '+56 9 •••• ••••',
    service: 'Evaluación inicial',
    date: '11 de diciembre',
    time: '09:00 hrs.',
    message: 'Organiza evaluaciones y controles con servicios y duraciones definidas. En este rubro, el formulario también solicita el RUT al reservar.',
  },
  {
    sector: 'Servicios profesionales',
    client: 'Javiera Soto',
    phone: '+56 9 •••• ••••',
    service: 'Asesoría contable',
    date: '11 de diciembre',
    time: '12:00 hrs.',
    message: 'Agenda asesorías, reuniones o sesiones de trabajo sin tener que coordinar cada disponibilidad por mensajes.',
  },
  {
    sector: 'Servicios técnicos',
    client: 'Tomás Pérez',
    phone: '+56 9 •••• ••••',
    service: 'Revisión de equipo',
    date: '12 de diciembre',
    time: '15:30 hrs.',
    message: 'Ordena diagnósticos, mantenciones y visitas técnicas según el tiempo que necesita cada trabajo.',
  },
  {
    sector: 'Educación / Capacitación',
    client: 'Daniela Muñoz',
    phone: '+56 9 •••• ••••',
    service: 'Clase de reforzamiento',
    date: '13 de diciembre',
    time: '10:00 hrs.',
    message: 'Organiza clases particulares, reforzamientos y sesiones de capacitación con horarios claros para tus alumnos.',
  },
  {
    sector: 'Atención a domicilio',
    client: 'Andrés Silva',
    phone: '+56 9 •••• ••••',
    service: 'Visita a domicilio',
    date: '13 de diciembre',
    time: '16:00 hrs.',
    message: 'Recibe solicitudes de visitas y distribuye tus atenciones según los días y horarios que tienes disponibles.',
  },
  {
    sector: 'Belleza / Estética',
    client: 'Fernanda Díaz',
    phone: '+56 9 •••• ••••',
    service: 'Limpieza facial',
    date: '14 de diciembre',
    time: '11:00 hrs.',
    message: 'Muestra tratamientos, manicure, perfilados y otros servicios para que tus clientas puedan solicitar su hora.',
  },
  {
    sector: 'Empresa / Institución / Equipo',
    client: 'Equipo Comercial',
    phone: 'Contacto de empresa',
    service: 'Reunión de coordinación',
    date: '15 de diciembre',
    time: '09:30 hrs.',
    message: 'Centraliza reuniones, atenciones y espacios de reserva para que las solicitudes de tu equipo no se pierdan en distintos chats.',
  },
  {
    sector: 'Profesional independiente',
    client: 'Sebastián Torres',
    phone: '+56 9 •••• ••••',
    service: 'Sesión de asesoría',
    date: '15 de diciembre',
    time: '17:00 hrs.',
    message: 'Comparte un solo enlace para que tus clientes soliciten una sesión y tú mantengas tu tiempo de trabajo organizado.',
  },
];

export function BookingExamples() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [interacting, setInteracting] = useState(false);

  useEffect(() => {
    if (paused || interacting) return;
    const timer = window.setInterval(() => {
      setActive(current => (current + 1) % examples.length);
    }, 4200);
    return () => window.clearInterval(timer);
  }, [paused, interacting]);

  const previous = () => setActive(current => (current - 1 + examples.length) % examples.length);
  const next = () => setActive(current => (current + 1) % examples.length);
  const example = examples[active];

  return (
    <div
      className="booking-examples mx-auto mt-8 max-w-[560px]"
      onMouseEnter={() => setInteracting(true)}
      onMouseLeave={() => setInteracting(false)}
      onFocus={() => setInteracting(true)}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setInteracting(false);
      }}
      role="region"
      aria-roledescription="carrusel"
      aria-label="Ejemplos de solicitudes de los nueve rubros de FM Digital Growth"
    >
      <div className="overflow-hidden rounded-2xl border border-[#DDE7E2] bg-white p-5 shadow-sm sm:p-6" aria-live={paused || interacting ? 'polite' : 'off'}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <span className="rounded-full bg-[#DCEBE6] px-3 py-1.5 text-[10px] font-semibold text-[#397D78]">{example.sector}</span>
          <span className="rounded-full bg-[#F5EDDD] px-3 py-1.5 text-[10px] font-semibold text-[#8B7042]">Pendiente</span>
        </div>
        <div className="flex items-center justify-between border-b border-[#E2E9E5] pb-4">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#397D78]">Nueva solicitud</div>
            <div className="mt-1 text-[14px] font-semibold text-[#172B3A]">Reserva pendiente de confirmar</div>
          </div>
          <CalendarDays size={21} className="shrink-0 text-[#397D78]" />
        </div>
        <div className="grid gap-4 pt-4 sm:grid-cols-2">
          <div>
            <div className="flex items-center gap-1 text-[10px] text-[#718087]"><UserRound size={12}/> Cliente</div>
            <div className="mt-1 text-[12px] font-semibold text-[#172B3A]">{example.client}</div>
            <div className="mt-1 text-[11px] text-[#718087]">{example.phone}</div>
          </div>
          <div>
            <div className="text-[10px] text-[#718087]">Servicio solicitado</div>
            <div className="mt-1 text-[12px] font-semibold text-[#172B3A]">{example.service}</div>
          </div>
          <div>
            <div className="text-[10px] text-[#718087]">Fecha</div>
            <div className="mt-1 text-[12px] font-semibold text-[#172B3A]">{example.date}</div>
          </div>
          <div>
            <div className="flex items-center gap-1 text-[10px] text-[#718087]"><Clock3 size={12}/> Hora</div>
            <div className="mt-1 text-[12px] font-semibold text-[#172B3A]">{example.time}</div>
          </div>
        </div>
        <p className="mt-4 rounded-xl bg-[#F5F7F4] px-3 py-3 text-[10px] leading-5 text-[#53666A]">{example.message}</p>
        <p className="mt-2 text-[9px] leading-4 text-[#8A9693]">Ejemplo ilustrativo con datos ficticios. Cada negocio configura sus propios servicios y horarios.</p>
      </div>
      <div className="mt-4 flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5" aria-label={`Ejemplo ${active + 1} de ${examples.length}`}>
          {examples.map((item, index) => (
            <button
              key={item.sector}
              type="button"
              onClick={() => setActive(index)}
              aria-label={`Ver ejemplo: ${item.sector}`}
              aria-current={active === index ? 'true' : undefined}
              aria-pressed={active === index}
              className="grid h-6 w-6 shrink-0 place-items-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#286B58]"
            ><span aria-hidden="true" className={`block h-2 rounded-full transition-all ${active === index ? 'w-4 bg-[#397D78]' : 'w-2 bg-[#C9D8D1] hover:bg-[#8AAFA2]'}`}/></button>
          ))}
        </div>
        <div className="flex shrink-0 gap-2">
          <button type="button" onClick={previous} aria-label="Ejemplo anterior" className="grid h-11 w-11 place-items-center rounded-full border border-[#D7E5DF] text-[#294553] transition hover:bg-[#F5F7F4]"><ArrowLeft size={17}/></button>
          <button type="button" onClick={next} aria-label="Siguiente ejemplo" className="grid h-11 w-11 place-items-center rounded-full border border-[#D7E5DF] text-[#294553] transition hover:bg-[#F5F7F4]"><ArrowRight size={17}/></button>
          <button type="button" onClick={() => setPaused(value => !value)} aria-label={paused ? 'Reanudar ejemplos automáticos' : 'Pausar ejemplos automáticos'} aria-pressed={paused} className="grid h-11 w-11 place-items-center rounded-full border border-[#D7E5DF] text-[#294553] transition hover:bg-[#F5F7F4]">{paused ? <Play size={17}/> : <Pause size={17}/>}</button>
        </div>
      </div>
      <p className="mt-2 text-center text-[10px] text-[#718087]">Usa las flechas, los indicadores o pausa el recorrido para explorar los nueve rubros.</p>
    </div>
  );
}
