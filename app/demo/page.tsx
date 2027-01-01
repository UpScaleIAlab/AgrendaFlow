'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Check, Clock3, Plus, Trash2 } from 'lucide-react';

type Sector =
  | 'barber_beauty'
  | 'beauty'
  | 'health'
  | 'professional'
  | 'technical'
  | 'education'
  | 'business'
  | 'home'
  | 'independent';

type DemoAppointment = {
  id: number;
  day: string;
  time: string;
  customer: string;
  service: string;
  status: 'Confirmada' | 'Pendiente';
};

type SectorExample = {
  name: string;
  sector: string;
  message: string;
  services: string[];
  appointments: DemoAppointment[];
};

const examples: Record<Sector, SectorExample> = {
  barber_beauty: {
    name: 'Estudio Central',
    sector: 'Barbería / Peluquería',
    message: 'Tus clientes pueden solicitar corte, barba o perfilado desde un solo enlace. Recibes cada solicitud organizada y puedes confirmar desde tu agenda.',
    services: ['Corte clásico · 30 min', 'Corte + barba · 45 min', 'Perfilado · 30 min'],
    appointments: [
      { id: 1, day: 'Hoy', time: '09:30', customer: 'Matías González', service: 'Corte clásico', status: 'Confirmada' },
      { id: 2, day: 'Hoy', time: '10:30', customer: 'Camila Rojas', service: 'Corte + barba', status: 'Confirmada' },
      { id: 3, day: 'Hoy', time: '12:00', customer: 'Javiera Soto', service: 'Perfilado', status: 'Pendiente' },
      { id: 4, day: 'Mañana', time: '11:00', customer: 'Tomás Pérez', service: 'Corte clásico', status: 'Confirmada' },
    ],
  },
  beauty: {
    name: 'Espacio Serena',
    sector: 'Belleza / Estética',
    message: 'Presenta tus tratamientos, manicure y servicios de estética con su duración. Tus clientas eligen una hora disponible sin coordinar cada detalle por chat.',
    services: ['Limpieza facial · 60 min', 'Manicure · 45 min', 'Perfilado de cejas · 30 min'],
    appointments: [
      { id: 1, day: 'Hoy', time: '10:00', customer: 'Antonia Silva', service: 'Limpieza facial', status: 'Confirmada' },
      { id: 2, day: 'Hoy', time: '11:30', customer: 'Camila Rojas', service: 'Manicure', status: 'Pendiente' },
      { id: 3, day: 'Mañana', time: '14:00', customer: 'Javiera Soto', service: 'Perfilado de cejas', status: 'Confirmada' },
    ],
  },
  health: {
    name: 'Centro Bienestar',
    sector: 'Salud / Atención clínica',
    message: 'Organiza evaluaciones, controles y atenciones clínicas. El formulario público solicita el RUT al momento de reservar para este rubro.',
    services: ['Evaluación inicial · 45 min', 'Control de seguimiento · 30 min', 'Consulta nutricional · 60 min'],
    appointments: [
      { id: 1, day: 'Hoy', time: '09:00', customer: 'Matías González', service: 'Evaluación inicial', status: 'Confirmada' },
      { id: 2, day: 'Hoy', time: '10:00', customer: 'Daniela Muñoz', service: 'Control de seguimiento', status: 'Pendiente' },
      { id: 3, day: 'Mañana', time: '12:30', customer: 'Fernanda Díaz', service: 'Consulta nutricional', status: 'Confirmada' },
    ],
  },
  professional: {
    name: 'Consultora Norte',
    sector: 'Servicios profesionales',
    message: 'Agenda asesorías, reuniones y sesiones de trabajo. Define cuánto dura cada servicio y deja que tus clientes soliciten un horario disponible.',
    services: ['Asesoría contable · 60 min', 'Reunión de consultoría · 45 min', 'Orientación inicial · 30 min'],
    appointments: [
      { id: 1, day: 'Hoy', time: '09:30', customer: 'Javiera Soto', service: 'Asesoría contable', status: 'Confirmada' },
      { id: 2, day: 'Hoy', time: '11:00', customer: 'Sebastián Torres', service: 'Reunión de consultoría', status: 'Pendiente' },
      { id: 3, day: 'Mañana', time: '15:00', customer: 'Camila Rojas', service: 'Orientación inicial', status: 'Confirmada' },
    ],
  },
  technical: {
    name: 'Servicio Técnico Norte',
    sector: 'Servicios técnicos',
    message: 'Ordena diagnósticos, mantenciones y visitas técnicas con tiempos definidos. Revisa cada solicitud y administra tu disponibilidad desde la agenda.',
    services: ['Diagnóstico · 30 min', 'Mantención · 60 min', 'Visita técnica · 90 min'],
    appointments: [
      { id: 1, day: 'Hoy', time: '09:00', customer: 'Felipe Muñoz', service: 'Diagnóstico', status: 'Confirmada' },
      { id: 2, day: 'Hoy', time: '11:00', customer: 'Daniela Pérez', service: 'Mantención', status: 'Pendiente' },
      { id: 3, day: 'Mañana', time: '15:00', customer: 'Jorge Soto', service: 'Visita técnica', status: 'Confirmada' },
    ],
  },
  education: {
    name: 'Aula Abierta',
    sector: 'Educación / Capacitación',
    message: 'Organiza clases particulares, reforzamientos y capacitaciones. Cada alumno puede solicitar una sesión según tus horarios publicados.',
    services: ['Clase de reforzamiento · 60 min', 'Tutoría individual · 45 min', 'Capacitación · 90 min'],
    appointments: [
      { id: 1, day: 'Hoy', time: '10:00', customer: 'Daniela Muñoz', service: 'Clase de reforzamiento', status: 'Confirmada' },
      { id: 2, day: 'Hoy', time: '12:00', customer: 'Tomás Pérez', service: 'Tutoría individual', status: 'Pendiente' },
      { id: 3, day: 'Mañana', time: '16:00', customer: 'Antonia Silva', service: 'Capacitación', status: 'Confirmada' },
    ],
  },
  business: {
    name: 'Equipo Comercial',
    sector: 'Empresa / Institución / Equipo',
    message: 'Centraliza reuniones y espacios de atención para tu empresa o equipo. Mantén las solicitudes ordenadas en un solo calendario de trabajo.',
    services: ['Reunión de coordinación · 45 min', 'Entrevista inicial · 30 min', 'Sesión de equipo · 60 min'],
    appointments: [
      { id: 1, day: 'Hoy', time: '09:30', customer: 'Equipo Comercial', service: 'Reunión de coordinación', status: 'Confirmada' },
      { id: 2, day: 'Hoy', time: '11:00', customer: 'Área de Personas', service: 'Entrevista inicial', status: 'Pendiente' },
      { id: 3, day: 'Mañana', time: '14:00', customer: 'Equipo Operaciones', service: 'Sesión de equipo', status: 'Confirmada' },
    ],
  },
  home: {
    name: 'Atención en Terreno',
    sector: 'Atención a domicilio',
    message: 'Recibe solicitudes para visitas a domicilio y organiza tus atenciones según los días y horarios que tienes disponibles.',
    services: ['Visita a domicilio · 60 min', 'Evaluación en terreno · 45 min', 'Servicio programado · 90 min'],
    appointments: [
      { id: 1, day: 'Hoy', time: '09:30', customer: 'Andrés Silva', service: 'Visita a domicilio', status: 'Confirmada' },
      { id: 2, day: 'Hoy', time: '12:00', customer: 'Paula González', service: 'Evaluación en terreno', status: 'Pendiente' },
      { id: 3, day: 'Mañana', time: '15:30', customer: 'Felipe Muñoz', service: 'Servicio programado', status: 'Confirmada' },
    ],
  },
  independent: {
    name: 'Profesional Independiente',
    sector: 'Profesional independiente',
    message: 'Comparte un enlace para que tus clientes soliciten una sesión contigo. Tú decides qué servicios ofrecer y cuándo recibir reservas.',
    services: ['Sesión de asesoría · 60 min', 'Primera consulta · 30 min', 'Seguimiento · 45 min'],
    appointments: [
      { id: 1, day: 'Hoy', time: '10:00', customer: 'Sebastián Torres', service: 'Sesión de asesoría', status: 'Confirmada' },
      { id: 2, day: 'Hoy', time: '12:00', customer: 'Javiera Soto', service: 'Primera consulta', status: 'Pendiente' },
      { id: 3, day: 'Mañana', time: '17:00', customer: 'Camila Rojas', service: 'Seguimiento', status: 'Confirmada' },
    ],
  },
};

const sectorOptions: { value: Sector; label: string }[] = [
  { value: 'barber_beauty', label: 'Barbería / Peluquería' },
  { value: 'beauty', label: 'Belleza / Estética' },
  { value: 'health', label: 'Salud / Atención clínica' },
  { value: 'professional', label: 'Servicios profesionales' },
  { value: 'technical', label: 'Servicios técnicos' },
  { value: 'education', label: 'Educación / Capacitación' },
  { value: 'business', label: 'Empresa / Institución / Equipo' },
  { value: 'home', label: 'Atención a domicilio' },
  { value: 'independent', label: 'Profesional independiente' },
];

export default function DemoPage() {
  const [sector, setSector] = useState<Sector>('barber_beauty');
  const [day, setDay] = useState('Hoy');
  const [appointments, setAppointments] = useState<DemoAppointment[]>(examples.barber_beauty.appointments);
  const [showForm, setShowForm] = useState(false);
  const [customer, setCustomer] = useState('');
  const [time, setTime] = useState('13:00');
  const [service, setService] = useState('Corte clásico');
  const current = examples[sector];
  const visible = useMemo(
    () => appointments.filter(a => a.day === day).sort((a, b) => a.time.localeCompare(b.time)),
    [appointments, day]
  );

  const changeSector = (value: Sector) => {
    setSector(value);
    setAppointments(examples[value].appointments);
    setDay('Hoy');
    setService(examples[value].services[0].split(' · ')[0]);
    setShowForm(false);
    setCustomer('');
  };

  const addAppointment = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!customer.trim()) return;
    setAppointments(items => [
      ...items,
      { id: Date.now(), day, time, customer: customer.trim(), service, status: 'Pendiente' },
    ]);
    setCustomer('');
    setShowForm(false);
  };

  const toggleStatus = (id: number) => setAppointments(items =>
    items.map(item => item.id === id
      ? { ...item, status: item.status === 'Pendiente' ? 'Confirmada' : 'Pendiente' }
      : item)
  );
  const removeAppointment = (id: number) =>
    setAppointments(items => items.filter(item => item.id !== id));

  return (
    <main className="demo-page min-h-screen bg-[#F5F7F4] px-5 py-8 md:py-12">
      <div className="mx-auto max-w-[1050px]">
        <Link href="/" className="mb-8 inline-flex items-center gap-2 text-xs font-semibold text-[#397D78]">
          <ArrowLeft size={14}/> Volver al inicio
        </Link>

        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <div className="eyebrow">Demo interactiva · 9 rubros · datos ficticios</div>
            <h1 className="mt-3 text-[38px] font-semibold leading-tight tracking-[-.05em] md:text-[50px]">
              Prueba cómo se organiza tu agenda.
            </h1>
            <p className="mt-4 text-sm leading-6 text-[#718087]">
              Explora los nueve tipos de negocio que pueden usar FM Digital Growth. Cada ejemplo muestra servicios,
              solicitudes y mensajes pensados para ese rubro. Puedes agregar, confirmar o eliminar reservas ficticias;
              ningún cambio se guarda en una cuenta real.
            </p>
          </div>
          <Link href="/registro" className="btn-primary shrink-0">
            Crear cuenta gratis <ArrowUpRight size={14}/>
          </Link>
        </div>

        <section className="panel mt-8 overflow-hidden">
          <div className="flex flex-col gap-4 border-b border-[#E2E9E5] bg-white p-5 md:flex-row md:items-center md:justify-between md:px-7">
            <div>
              <div className="text-[16px] font-semibold text-[#172B3A]">{current.name}</div>
              <div className="mt-1 text-[10px] text-[#718087]">{current.sector} · Espacio de demostración</div>
            </div>
            <label className="text-[10px] font-semibold text-[#718087]">
              Explorar rubro
              <select className="field mt-1 min-w-[240px]" value={sector} onChange={e => changeSector(e.target.value as Sector)}>
                {sectorOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </label>
          </div>

          <div className="border-b border-[#E2E9E5] bg-[#F7FAF8] px-5 py-4 md:px-7">
            <div className="text-[10px] font-semibold uppercase tracking-[.16em] text-[#397D78]">Así funciona para este rubro</div>
            <p className="mt-2 max-w-3xl text-[12px] leading-6 text-[#53666A]">{current.message}</p>
          </div>

          <div className="grid gap-6 p-5 md:grid-cols-[.75fr_1.5fr] md:p-7">
            <aside>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-[#F5F7F4] p-4">
                  <div className="text-[25px] font-semibold text-[#172B3A]">{appointments.length}</div>
                  <div className="mt-1 text-[10px] text-[#718087]">Reservas de ejemplo</div>
                </div>
                <div className="rounded-2xl bg-[#DCEBE6] p-4">
                  <div className="text-[25px] font-semibold text-[#397D78]">{appointments.filter(a => a.status === 'Pendiente').length}</div>
                  <div className="mt-1 text-[10px] text-[#4E6C6A]">Por confirmar</div>
                </div>
              </div>

              <div className="mt-6">
                <div className="mb-3 text-[11px] font-semibold text-[#172B3A]">Servicios del negocio</div>
                <div className="space-y-2">
                  {current.services.map(item => (
                    <div key={item} className="rounded-xl border border-[#E2E9E5] bg-white px-3 py-3 text-[11px] text-[#53636A]">{item}</div>
                  ))}
                </div>
              </div>

              <div className="mt-5 rounded-xl bg-[#F5F7F4] p-4">
                <div className="flex items-center gap-2 text-[11px] font-semibold text-[#172B3A]">
                  <Clock3 size={14} className="text-[#397D78}"/> Horario de atención
                </div>
                <p className="mt-2 text-[10px] leading-5 text-[#718087]">Lunes a viernes · 09:00 a 18:00<br/>Sábado · 10:00 a 14:00</p>
              </div>
            </aside>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[14px] font-semibold text-[#172B3A]">Agenda de reservas</div>
                  <div className="mt-1 text-[10px] text-[#718087]">Selecciona un día y administra las citas.</div>
                </div>
                <button onClick={() => setShowForm(value => !value)} className="btn-primary">
                  <Plus size={14}/>{showForm ? 'Cerrar' : 'Agregar reserva'}
                </button>
              </div>

              <div className="mt-5 flex gap-2">
                {['Hoy', 'Mañana'].map(value => (
                  <button
                    key={value}
                    onClick={() => setDay(value)}
                    className={`rounded-xl px-4 py-2 text-[11px] font-semibold ${day === value ? 'bg-[#172B3A] text-white' : 'border border-[#E2E9E5] bg-white text-[#53636A]'}`}
                  >
                    {value}
                  </button>
                ))}
              </div>

              {showForm && (
                <form onSubmit={addAppointment} className="mt-4 grid gap-3 rounded-2xl border border-[#C8DDD6] bg-[#F8FBF9] p-4 sm:grid-cols-2">
                  <label className="text-[10px] font-semibold text-[#53636A]">
                    Nombre del cliente
                    <input required className="field mt-1" value={customer} onChange={e => setCustomer(e.target.value)} placeholder="Ej. Paula González"/>
                  </label>
                  <label className="text-[10px] font-semibold text-[#53636A]">
                    Servicio
                    <select className="field mt-1" value={service} onChange={e => setService(e.target.value.split(' · ')[0])}>
                      {current.services.map(item => <option key={item} value={item.split(' · ')[0]}>{item}</option>)}
                    </select>
                  </label>
                  <label className="text-[10px] font-semibold text-[#53636A]">
                    Hora
                    <input required type="time" className="field mt-1" value={time} onChange={e => setTime(e.target.value)}/>
                  </label>
                  <div className="flex items-end">
                    <button className="btn-primary w-full" type="submit">Guardar reserva ficticia <Check size={14}/></button>
                  </div>
                </form>
              )}

              <div className="mt-4 space-y-2">
                {visible.length ? visible.map(appointment => (
                  <article key={appointment.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-[#E2E9E5] bg-white p-3">
                    <div className="min-w-[48px] text-[12px] font-semibold tabular-nums text-[#172B3A]">{appointment.time}</div>
                    <div className="h-8 w-px bg-[#397D78]"/>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-semibold text-[#172B3A]">{appointment.customer}</div>
                      <div className="mt-1 text-[10px] text-[#718087]">{appointment.service}</div>
                    </div>
                    <button
                      onClick={() => toggleStatus(appointment.id)}
                      className={`rounded-full px-2.5 py-1 text-[9px] font-semibold ${appointment.status === 'Confirmada' ? 'bg-[#DCEBE6] text-[#397D78]' : 'bg-[#FFF2D9] text-[#946C2C]'}`}
                    >
                      {appointment.status}
                    </button>
                    <button
                      aria-label="Eliminar reserva ficticia"
                      title="Eliminar"
                      onClick={() => removeAppointment(appointment.id)}
                      className="rounded-lg p-2 text-[#9AA4A3] hover:bg-[#F5F7F4] hover:text-[#9c5147]"
                    >
                      <Trash2 size={14}/>
                    </button>
                  </article>
                )) : (
                  <div className="rounded-xl border border-dashed border-[#C8D7D1] p-8 text-center text-[11px] text-[#718087]">
                    No hay reservas para este día. Puedes agregar una de ejemplo.
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        <div className="mt-6 flex flex-col items-start justify-between gap-4 rounded-2xl bg-[#DCEBE6] p-6 sm:flex-row sm:items-center">
          <div>
            <div className="text-sm font-semibold text-[#172B3A]">¿Listo para configurar tu propio negocio?</div>
            <p className="mt-1 text-xs text-[#4E6C6A]">Crea tu cuenta gratis y comienza con el plan Free desde el primer día.</p>
          </div>
          <Link href="/registro" className="btn-primary">Crear cuenta gratis <ArrowUpRight size={14}/></Link>
        </div>
      </div>
    </main>
  );
}
