'use client';

import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CalendarDays, Clock3, UserRound } from 'lucide-react';

const examples = [
  { sector: 'Barbería / Peluquería', client: 'Camila Rojas', phone: '+56 9 •••• ••••', service: 'Corte + perfilado', date: '10 de diciembre', time: '11:30 hrs.' },
  { sector: 'Salud / Atención clínica', client: 'Matías González', phone: '+56 9 •••• ••••', service: 'Evaluación inicial', date: '11 de diciembre', time: '09:00 hrs.' },
  { sector: 'Servicios profesionales', client: 'Javiera Soto', phone: '+56 9 •••• ••••', service: 'Asesoría contable', date: '11 de diciembre', time: '12:00 hrs.' },
  { sector: 'Servicios técnicos', client: 'Tomás Pérez', phone: '+56 9 •••• ••••', service: 'Revisión de equipo', date: '12 de diciembre', time: '15:30 hrs.' },
  { sector: 'Educación / Capacitación', client: 'Daniela Muñoz', phone: '+56 9 •••• ••••', service: 'Clase de reforzamiento', date: '13 de diciembre', time: '10:00 hrs.' },
  { sector: 'Atención a domicilio', client: 'Andrés Silva', phone: '+56 9 •••• ••••', service: 'Visita a domicilio', date: '13 de diciembre', time: '16:00 hrs.' },
  { sector: 'Belleza / Estética', client: 'Fernanda Díaz', phone: '+56 9 •••• ••••', service: 'Limpieza facial', date: '14 de diciembre', time: '11:00 hrs.' },
  { sector: 'Empresa / Institución / Equipo', client: 'Equipo Comercial', phone: 'Contacto de empresa', service: 'Reunión de coordinación', date: '15 de diciembre', time: '09:30 hrs.' },
  { sector: 'Profesional independiente', client: 'Sebastián Torres', phone: '+56 9 •••• ••••', service: 'Sesión de asesoría', date: '15 de diciembre', time: '17:00 hrs.' },
];

export function BookingExamples() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      setActive(current => (current + 1) % examples.length);
    }, 4200);
    return () => window.clearInterval(timer);
  }, [paused]);

  const previous = () => setActive(current => (current - 1 + examples.length) % examples.length);
  const next = () => setActive(current => (current + 1) % examples.length);
  const example = examples[active];

  return (
    <div
      className="mx-auto mt-8 max-w-[560px]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false);
      }}
      aria-roledescription="carrusel"
      aria-label="Ejemplos de solicitudes de distintos rubros"
    >
      <div className="overflow-hidden rounded-2xl border border-[#DDE7E2] bg-white p-5 shadow-sm sm:p-6" aria-live="polite">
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
        <p className="mt-4 rounded-xl bg-[#F5F7F4] px-3 py-2.5 text-[10px] leading-5 text-[#718087]">Ejemplo ilustrativo. Los servicios y datos se adaptan a la configuración de cada negocio.</p>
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
              className={`h-2 rounded-full transition-all ${active === index ? 'w-6 bg-[#397D78]' : 'w-2 bg-[#C9D8D1] hover:bg-[#8AAFA2]'}`}
            />
          ))}
        </div>
        <div className="flex shrink-0 gap-2">
          <button type="button" onClick={previous} aria-label="Ejemplo anterior" className="grid h-9 w-9 place-items-center rounded-full border border-[#D7E5DF] text-[#294553] transition hover:bg-[#F5F7F4]"><ArrowLeft size={15}/></button>
          <button type="button" onClick={next} aria-label="Siguiente ejemplo" className="grid h-9 w-9 place-items-center rounded-full border border-[#D7E5DF] text-[#294553] transition hover:bg-[#F5F7F4]"><ArrowRight size={15}/></button>
        </div>
      </div>
      <p className="mt-2 text-center text-[10px] text-[#718087]">Desliza, usa las flechas o espera para ver otros rubros.</p>
    </div>
  );
}
