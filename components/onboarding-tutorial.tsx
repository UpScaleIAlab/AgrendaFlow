'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft, ArrowRight, Bell, CalendarCheck, CalendarClock, Check,
  CheckCircle2, Clock3, ExternalLink, Gift, Info, Pencil, Scissors,
  ShieldCheck, Trash2, Users, WalletCards, X,
} from 'lucide-react';

type Moment = { title: string; instruction: string; why: string; focus: string; reminder: string };
type Step = {
  title: string; short: string; intro: string; href: string; action: string;
  icon: 'agenda' | 'services' | 'hours' | 'referrals' | 'settings';
  moments: Moment[];
};
type Props = {
  open: boolean; required?: boolean; onClose: () => void; onFinish?: () => void;
  userId?: string; businessName: string;
};

const guide: Step[] = [
  {
    title: 'Gestiona las solicitudes de tus clientes', short: 'Agenda',
    intro: 'Mi agenda es el lugar donde llegan las solicitudes de hora. Aquí revisas cada petición y decides si la confirmas, editas o cancelas.',
    href: '/dashboard', action: 'Abrir Mi agenda', icon: 'agenda',
    moments: [
      { title: '1. Revisa las solicitudes pendientes', instruction: 'Entra a “Mi agenda”. Arriba verás el resumen de las reservas del día y cuántas están pendientes de confirmar. Usa el selector de fecha para revisar otros días.', why: 'Una solicitud no significa que la hora ya esté confirmada. Primero revisa la disponibilidad y los datos del cliente.', focus: 'agenda-summary', reminder: 'Ubica el contador “Por confirmar” y la lista de reservas.' },
      { title: '2. Comprueba los datos de la reserva', instruction: 'En cada reserva revisa la hora, el nombre del cliente, el servicio y su duración. Abre la reserva con el lápiz para revisar o corregir más información.', why: 'Revisar estos datos evita confusiones de horario y te permite preparar la atención.', focus: 'agenda-booking', reminder: 'Comprueba nombre, servicio, fecha y hora antes de confirmar.' },
      { title: '3. Confirma, edita o cancela', instruction: 'El visto bueno confirma la reserva. El lápiz permite editarla. La X la cancela; úsala solo cuando la atención realmente no se realizará.', why: 'Mantener el estado actualizado permite que tu agenda refleje lo que ocurrirá en el negocio.', focus: 'agenda-actions', reminder: 'Visto bueno = confirmar · Lápiz = editar · X = cancelar.' },
    ],
  },
  {
    title: 'Registra lo que ofreces', short: 'Servicios',
    intro: 'Tus servicios son las opciones que verá la persona al reservar. Cada uno necesita un nombre claro, una duración real y su precio.',
    href: '/dashboard/servicios', action: 'Abrir Servicios', icon: 'services',
    moments: [
      { title: '1. Pulsa “Agregar servicio”', instruction: 'Abre “Servicios” en el menú y pulsa “Agregar servicio”. Aparecerá un formulario para crear una atención nueva.', why: 'Si no tienes servicios activos, tus clientes no tendrán qué seleccionar al solicitar una hora.', focus: 'service-add', reminder: 'Ubica el botón “Agregar servicio”.' },
      { title: '2. Escribe el nombre del servicio', instruction: 'En “Nombre”, escribe cómo quieres que el cliente identifique la atención. Por ejemplo: “Corte clásico”, “Manicure permanente” o “Consulta inicial”.', why: 'Evita nombres internos o abreviaturas que tus clientes no entiendan.', focus: 'service-name', reminder: 'Usa un nombre breve y fácil de reconocer.' },
      { title: '3. Define duración y precio', instruction: 'En “Duración” indica cuántos minutos necesitas para realizar el servicio. En “Precio” escribe el valor en pesos chilenos. La duración se utiliza para calcular los espacios disponibles.', why: 'Una duración incorrecta puede permitir reservas demasiado juntas o dejar espacios que no puedes atender.', focus: 'service-details', reminder: 'Revisa que el tiempo y el precio sean correctos.' },
      { title: '4. Déjalo disponible y guarda', instruction: 'Mantén marcada la opción “Disponible para reservas” si quieres ofrecerlo. Después pulsa “Guardar servicio”. Si desmarcas esa opción, el servicio queda pausado y no aparece para nuevas reservas.', why: 'Puedes editarlo más adelante. Si ya tiene reservas asociadas, es preferible pausarlo en vez de eliminarlo para conservar el historial.', focus: 'service-save', reminder: 'Guarda al menos un servicio que realmente ofrezcas.' },
    ],
  },
  {
    title: 'Configura cuándo puedes atender', short: 'Horarios',
    intro: 'Los horarios determinan cuándo pueden solicitar una reserva. Configúralos según tu disponibilidad real y bloquea los momentos en que no atenderás.',
    href: '/dashboard/horarios', action: 'Abrir Horarios', icon: 'hours',
    moments: [
      { title: '1. Activa los días de atención', instruction: 'En “Horario semanal”, marca la casilla de cada día en que recibes clientes. Deja desmarcados los días en que no atiendes.', why: 'Los días desactivados no ofrecerán horas para reservar.', focus: 'hours-days', reminder: 'Marca solo los días en que puedes atender.' },
      { title: '2. Define la apertura y el cierre', instruction: 'Para cada día activo completa “Desde” y “Hasta”. La hora de cierre debe ser posterior a la apertura y dejar tiempo suficiente para terminar tus servicios.', why: 'El sistema combina estos horarios con la duración de cada servicio para calcular las horas disponibles.', focus: 'hours-range', reminder: 'Revisa la hora de inicio y término de cada día.' },
      { title: '3. Guarda tu horario semanal', instruction: 'Cuando termines de ajustar los días y las horas, pulsa “Guardar horarios”. Espera la confirmación antes de salir de la sección.', why: 'Los cambios que no guardes no se aplicarán a la agenda de reservas.', focus: 'hours-save', reminder: 'Pulsa “Guardar horarios” y verifica que aparezca la confirmación.' },
      { title: '4. Bloquea descansos y tiempos no disponibles', instruction: 'En “Bloquear un horario”, pulsa “Agregar bloqueo”. Elige una fecha puntual o una repetición semanal, define el rango de horas y escribe el motivo. Después guarda el bloqueo.', why: 'Un bloqueo oculta ese espacio para nuevas solicitudes. Puedes usarlo para almuerzo, trámites, vacaciones o pausas.', focus: 'hours-block', reminder: 'Crea un bloqueo cuando sepas que no podrás recibir reservas.' },
    ],
  },
  {
    title: 'Recomienda y gana beneficios', short: 'Referidos',
    intro: 'El programa de referidos te permite invitar a otros negocios a probar FM Digital Growth. Cuando una invitación cumple las condiciones, recibes un mes de beneficio.',
    href: '/dashboard/referidos', action: 'Abrir Referidos', icon: 'referrals',
    moments: [
      { title: '1. Encuentra tu código y enlace personal', instruction: 'Entra a “Referidos”. En la tarjeta principal aparece tu código y el botón “Copiar enlace”. También puedes usar “Compartir” para enviar la invitación por WhatsApp.', why: 'El enlace incluye tu código y permite reconocer qué negocio hizo la recomendación.', focus: 'referral-link', reminder: 'Ubica tu código y los botones para copiar o compartir el enlace.' },
      { title: '2. El invitado debe registrarse desde tu enlace', instruction: 'Envía el enlace a un negocio que todavía no tenga una cuenta. La persona debe abrirlo y completar el registro desde esa página. El código se guarda al crear la cuenta; no se puede agregar después.', why: 'Si se registra directamente sin usar tu enlace, el sistema no podrá asociar esa cuenta a tu recomendación.', focus: 'referral-signup', reminder: 'Comparte la invitación antes de que la persona se registre.' },
      { title: '3. Espera la prueba y el primer pago', instruction: 'El negocio invitado tendrá 15 días de prueba. La invitación queda registrada, pero todavía no genera el beneficio. Tu propia cuenta también debe tener una prueba vigente o una suscripción activa cuando se registre el invitado. No cuentan los autorreferidos ni las cuentas con el mismo correo. Después, el invitado debe contratar el servicio y Mercado Pago confirmar su primer pago aprobado.', why: 'El mes gratis se entrega por un nuevo cliente que comienza a pagar, no solamente por compartir el enlace o crear una cuenta.', focus: 'referral-qualification', reminder: 'El primer pago aprobado es lo que califica al referido.' },
      { title: '4. Revisa el estado y tu beneficio', instruction: 'En “Actividad de tus invitaciones” verás el estado. “En prueba o esperando su primer pago” significa que aún no se genera el beneficio. “Primer pago confirmado” significa que ya calificó. “No elegible” indica que la invitación no cumple las condiciones. Los meses disponibles y aplicados aparecen en el resumen.', why: 'Si tu cuenta está en prueba, el mes se suma automáticamente como 30 días adicionales. Si ya tienes una suscripción, el crédito queda disponible y debes solicitar su aplicación para coordinar el cobro.', focus: 'referral-status', reminder: 'Revisa los estados y los meses disponibles en tu panel.' },
    ],
  },
  {
    title: 'Configura avisos y administra tus datos', short: 'Configuración',
    intro: 'Aquí puedes registrar dónde recibir avisos de nuevas reservas y revisar cómo solicitar la eliminación de tu cuenta y la información de tu negocio.',
    href: '/dashboard/configuracion', action: 'Abrir Configuración', icon: 'settings',
    moments: [
      { title: '1. Registra tu propio WhatsApp', instruction: 'En “Tu WhatsApp para recibir avisos” escribe el número donde tú, como responsable del negocio, quieres recibir notificaciones. Incluye el código del país. Para Chile: +56 9 1234 5678. Marca la casilla y guarda tus preferencias.', why: 'Ese número es el destinatario del aviso. El mensaje saldrá desde el número central de FM Digital; no debes ingresar el teléfono de tus clientes ni crear una cuenta de API.', focus: 'settings-phone', reminder: 'Registra el teléfono donde tú recibirías los avisos.' },
      { title: '2. Así se verá el aviso de una reserva', instruction: 'El aviso incluirá el nombre del negocio, cliente, servicio, fecha, hora y teléfono de contacto. Es una notificación para el dueño del negocio cuando alguien solicita una hora.', why: 'La conexión central con Meta WhatsApp Business todavía debe habilitarse. Guardar el número registra tu preferencia, pero no activa envíos. Esta configuración tampoco envía una confirmación automática al cliente.', focus: 'settings-message', reminder: 'El aviso es para el negocio; el cliente no recibe una confirmación automática.' },
      { title: '3. Solicita la eliminación de tu cuenta', instruction: 'En la parte inferior de Configuración encontrarás “Eliminar cuenta y datos”. Antes de confirmar, guarda cualquier información que quieras conservar. El proceso pide tu contraseña actual y que escribas ELIMINAR.', why: 'La eliminación es permanente: borra el usuario y la información del negocio, incluidos servicios, horarios, bloqueos, clientes, reservas, notificaciones, referidos y archivos asociados. Si hay una suscripción de Mercado Pago, primero se intenta cancelar y verificar. Si no se logra confirmar, la eliminación se detiene y los datos permanecen.', focus: 'settings-delete', reminder: 'Es una acción permanente y no se puede deshacer.' },
    ],
  },
];

const icons = { agenda: CalendarCheck, services: Scissors, hours: CalendarClock, referrals: Gift, settings: ShieldCheck };

function MiniFrame({ active, focus, businessName }: { active: Step['icon']; focus: string; businessName: string }) {
  const ring = (name: string) => focus === name ? 'relative z-10 rounded-lg ring-2 ring-[#D49B35] ring-offset-2 ring-offset-white' : '';
  const nav = [
    { label: 'Mi agenda', icon: CalendarCheck, key: 'agenda' },
    { label: 'Servicios', icon: Scissors, key: 'services' },
    { label: 'Horarios', icon: Clock3, key: 'hours' },
    { label: 'Clientes', icon: Users, key: 'clients' },
    { label: 'Referidos', icon: Gift, key: 'referrals' },
    { label: 'Configuración', icon: ShieldCheck, key: 'settings' },
  ];
  return <div className="flex h-full min-h-[290px] overflow-hidden rounded-lg border border-[#D9E3DE] bg-[#F5F7F4] text-left shadow-[0_6px_18px_#172b3a10]">
    <aside className="hidden w-[100px] shrink-0 flex-col bg-[#172B3A] px-2 py-3 text-white sm:flex">
      <div className="mb-4 px-1 text-[7px] font-bold tracking-[.08em] text-[#A9D1C7]">FM DIGITAL<br/>GROWTH</div>
      <div className="space-y-1">{nav.map(item => { const Icon = item.icon; return <div key={item.key} className={'flex items-center gap-1.5 rounded-md px-1.5 py-2 text-[7px] ' + (item.key === active ? 'bg-[#397D78]/40 text-white' : 'text-white/55')}><Icon size={10}/><span className="truncate">{item.label}</span></div>; })}</div>
    </aside>
    <div className="min-w-0 flex-1">
      <div className="flex h-8 items-center justify-between border-b border-[#E2E9E5] bg-white px-3"><div className="truncate text-[8px] text-[#718087]">Espacio de trabajo / <strong className="text-[#294553]">{businessName || 'Mi negocio'}</strong></div><div className="flex items-center gap-2 text-[#718087]"><Bell size={10}/><span className="text-[7px]">Claro&nbsp; Oscuro</span></div></div>
      <div className="h-[calc(100%-2rem)] overflow-hidden p-2.5 sm:p-3">
        {active === 'agenda' && <AgendaPreview focus={focus} ring={ring}/>}
        {active === 'services' && <ServicesPreview focus={focus} ring={ring}/>}
        {active === 'hours' && <HoursPreview focus={focus} ring={ring}/>}
        {active === 'referrals' && <ReferralsPreview focus={focus} ring={ring}/>}
        {active === 'settings' && <SettingsPreview focus={focus} ring={ring} businessName={businessName}/>}
      </div>
    </div>
  </div>;
}

function AgendaPreview({ focus, ring }: { focus: string; ring: (name: string) => string }) {
  return <div className="space-y-2.5 text-[#172B3A]">
    <div><div className="text-[6px] font-bold uppercase tracking-[.12em] text-[#397D78]">Tu espacio de trabajo</div><div className="mt-0.5 text-[14px] font-bold">Mi agenda</div><div className="text-[8px] text-[#718087]">Organiza tus horas y mantén todo bajo control.</div></div>
    <div className={'grid grid-cols-3 gap-1.5 '+ring('agenda-summary')}>{[['2','Reservas del día'],['1','Confirmadas'],['1','Por confirmar']].map(([n,l])=><div key={l} className="rounded-md border border-[#E2E9E5] bg-white p-2"><div className="text-[13px] font-bold">{n}</div><div className="text-[7px] leading-3 text-[#718087]">{l}</div></div>)}</div>
    <div className="rounded-lg border border-[#E2E9E5] bg-white"><div className="border-b border-[#E2E9E5] px-2.5 py-2 text-[8px] font-bold">Reservas de hoy</div>
      <div className={'flex items-center gap-2 p-2.5 '+ring('agenda-booking')}><div className="text-[9px] font-bold">10:30</div><div className="h-7 w-[2px] rounded-full bg-[#397D78]"/><div className="min-w-0 flex-1"><div className="text-[8px] font-bold">Camila Rojas</div><div className="text-[7px] text-[#718087]">Corte clásico · 30 min</div></div><span className="rounded-full bg-[#F5EDDD] px-2 py-1 text-[6px] font-bold text-[#80653D]">Pendiente</span></div>
      <div className={'flex items-center justify-end gap-2 border-t border-[#EEF2EF] px-2.5 py-2 '+ring('agenda-actions')}><span className="inline-flex items-center gap-1 text-[7px] font-semibold text-[#397D78]"><Check size={9}/> Confirmar</span><span className="inline-flex items-center gap-1 text-[7px] text-[#718087]"><Pencil size={8}/> Editar</span><span className="inline-flex items-center gap-1 text-[7px] text-[#A45F52]"><X size={8}/> Cancelar</span></div>
    </div>
  </div>;
}

function ServicesPreview({ focus, ring }: { focus: string; ring: (name: string) => string }) {
  return <div className="space-y-2 text-[#172B3A]">
    <div className="flex items-end justify-between gap-2"><div><div className="text-[6px] font-bold uppercase tracking-[.12em] text-[#397D78]">Configuración básica</div><div className="mt-0.5 text-[14px] font-bold">Mis servicios</div><div className="text-[7px] text-[#718087]">Define qué ofreces y cuánto dura.</div></div><div className={'rounded-full bg-[#172B3A] px-2.5 py-2 text-[7px] font-bold text-white '+ring('service-add')}>+ Agregar servicio</div></div>
    <div className="grid grid-cols-2 gap-1.5"><div className="rounded-md border border-[#E2E9E5] bg-white p-2"><div className="text-[12px] font-bold">2</div><div className="text-[7px] text-[#718087]">Servicios registrados</div></div><div className="rounded-md border border-[#E2E9E5] bg-white p-2"><div className="text-[12px] font-bold">2</div><div className="text-[7px] text-[#718087]">Disponibles para reservar</div></div></div>
    <div className="rounded-lg border border-[#E2E9E5] bg-white p-2.5"><div className="mb-2 text-[8px] font-bold">Nuevo servicio</div>
      <div className={'space-y-1.5 '+ring('service-name')}><div className="text-[7px] font-semibold">Nombre</div><div className="rounded border border-[#DDE7E2] px-2 py-1.5 text-[7px] text-[#718087]">Ej. Corte clásico</div></div>
      <div className={'mt-2 grid grid-cols-2 gap-2 '+ring('service-details')}><div><div className="text-[7px] font-semibold">Duración (minutos)</div><div className="mt-1 rounded border border-[#DDE7E2] px-2 py-1.5 text-[7px]">30</div></div><div><div className="text-[7px] font-semibold">Precio (CLP)</div><div className="mt-1 rounded border border-[#DDE7E2] px-2 py-1.5 text-[7px]">$8.000</div></div></div>
      <div className={'mt-2 flex items-center justify-between gap-2 '+ring('service-save')}><span className="inline-flex items-center gap-1 text-[7px]"><CheckCircle2 size={9} className="text-[#397D78]"/> Disponible para reservas</span><span className="rounded-full bg-[#172B3A] px-3 py-1.5 text-[7px] font-bold text-white">Guardar servicio</span></div>
    </div>
  </div>;
}

function HoursPreview({ focus, ring }: { focus: string; ring: (name: string) => string }) {
  return <div className="space-y-2 text-[#172B3A]">
    <div><div className="text-[6px] font-bold uppercase tracking-[.12em] text-[#397D78]">Disponibilidad</div><div className="mt-0.5 text-[14px] font-bold">Horarios de atención</div><div className="text-[7px] text-[#718087]">Define cuándo pueden reservar tus clientes.</div></div>
    <div className="rounded-lg border border-[#E2E9E5] bg-white"><div className="border-b border-[#E2E9E5] px-2.5 py-2"><div className="text-[8px] font-bold">Horario semanal</div><div className="text-[6px] text-[#718087]">Activa los días que atiendes.</div></div>
      <div className={'space-y-1.5 p-2.5 '+ring('hours-days')}>{['Lunes','Martes','Miércoles','Jueves'].map(day=><div key={day} className="flex items-center justify-between text-[7px]"><span className="inline-flex items-center gap-1.5"><span className="grid h-2.5 w-2.5 place-items-center rounded-[2px] bg-[#397D78] text-[6px] text-white">✓</span>{day}</span><span className="text-[#718087]">Horario activo</span></div>)}</div>
      <div className={'grid grid-cols-2 gap-2 border-t border-[#EEF2EF] p-2.5 '+ring('hours-range')}><div><div className="text-[7px] font-semibold">Desde</div><div className="mt-1 rounded border border-[#DDE7E2] px-2 py-1 text-[7px]">09:00</div></div><div><div className="text-[7px] font-semibold">Hasta</div><div className="mt-1 rounded border border-[#DDE7E2] px-2 py-1 text-[7px]">18:00</div></div></div>
      <div className={'flex items-center justify-between gap-2 border-t border-[#EEF2EF] p-2.5 '+ring('hours-save')}><span className="text-[7px] text-[#718087]">Guarda los cambios.</span><span className="rounded-full bg-[#172B3A] px-3 py-1.5 text-[7px] font-bold text-white">Guardar horarios</span></div>
    </div>
    <div className={'rounded-lg border border-[#E2E9E5] bg-white p-2.5 '+ring('hours-block')}><div className="text-[8px] font-bold">Bloquear un horario</div><div className="mt-1 text-[7px] text-[#718087]">Almuerzo, trámites, descanso o días libres.</div><div className="mt-2 inline-flex rounded-full border border-[#DDE7E2] px-2.5 py-1.5 text-[7px] font-semibold">+ Agregar bloqueo</div></div>
  </div>;
}

function ReferralsPreview({ focus, ring }: { focus: string; ring: (name: string) => string }) {
  return <div className="space-y-2 text-[#172B3A]">
    <div><div className="text-[6px] font-bold uppercase tracking-[.12em] text-[#397D78]">Recomienda FM Digital Growth</div><div className="mt-0.5 text-[13px] font-bold leading-4">Recomienda nuestra agenda y gana 1 mes gratis</div><div className="text-[7px] text-[#718087]">Invita a otro negocio a probar la agenda.</div></div>
    <div className="grid grid-cols-[1fr_.75fr] gap-2"><div className={'rounded-lg border border-[#DDE7E2] bg-white p-2.5 '+ring('referral-link')}><div className="text-[6px] font-bold uppercase text-[#82918F]">Tu código</div><div className="mt-1 font-mono text-[11px] font-bold tracking-[.1em]">TU CÓDIGO</div><div className="mt-2 flex gap-1"><span className="rounded-full border border-[#DDE7E2] px-2 py-1 text-[6px] font-bold">Copiar enlace</span><span className="rounded-full bg-[#172B3A] px-2 py-1 text-[6px] font-bold text-white">Compartir</span></div></div><div className="rounded-lg bg-[#172B3A] p-2.5 text-white"><div className="text-[7px] text-[#A9D1C7]">Tu beneficio</div><div className="mt-1 text-[18px] font-bold">1 mes</div><div className="text-[6px] text-white/70">$7.990 CLP</div></div></div>
    <div className={'rounded-lg border border-[#DDE7E2] bg-white p-2.5 '+ring('referral-signup')}><div className="text-[8px] font-bold">Cómo funciona</div><div className="mt-1 grid grid-cols-3 gap-1 text-center text-[6px] text-[#53666A]"><div className="rounded bg-[#F5F7F4] p-2"><Gift size={10} className="mx-auto mb-1 text-[#397D78]"/>Comparte</div><div className="rounded bg-[#F5F7F4] p-2"><Users size={10} className="mx-auto mb-1 text-[#397D78]"/>Prueba 15 días</div><div className="rounded bg-[#F5F7F4] p-2"><WalletCards size={10} className="mx-auto mb-1 text-[#397D78]"/>Primer pago</div></div></div>
    <div className={'rounded-lg border border-[#DDE7E2] bg-white p-2.5 '+ring('referral-qualification')}><div className="text-[8px] font-bold">Actividad de tus invitaciones</div><div className="mt-2 flex items-center justify-between gap-2 text-[7px]"><span>Negocio invitado</span><span className="rounded-full bg-[#F5EDDD] px-2 py-1 text-[#80653D]">En prueba</span></div><div className={'mt-2 flex items-center justify-between gap-2 border-t border-[#EEF2EF] pt-2 text-[7px] '+ring('referral-status')}><span>Negocio invitado</span><span className="rounded-full bg-[#DCEBE6] px-2 py-1 text-[#24514E]">Primer pago confirmado</span></div></div>
  </div>;
}

function SettingsPreview({ focus, ring, businessName }: { focus: string; ring: (name: string) => string; businessName: string }) {
  return <div className="space-y-2 text-[#172B3A]">
    <div><div className="text-[6px] font-bold uppercase tracking-[.12em] text-[#397D78]">Tu espacio de trabajo</div><div className="mt-0.5 text-[14px] font-bold">Configuración</div><div className="text-[7px] text-[#718087]">Administra avisos y datos de tu cuenta.</div></div>
    <div className={'rounded-lg border border-[#DDE7E2] bg-white p-2.5 '+ring('settings-phone')}><div className="flex items-center gap-1.5 text-[8px] font-bold"><Bell size={10} className="text-[#397D78]"/> Avisos de nuevas reservas por WhatsApp</div><div className="mt-1.5 text-[7px] text-[#718087]">Número para recibir avisos</div><div className="mt-1 rounded border border-[#DDE7E2] px-2 py-1.5 text-[7px] text-[#718087]">+56 9 1234 5678</div><div className="mt-1.5 flex items-center gap-1.5 text-[7px]"><span className="grid h-2.5 w-2.5 place-items-center rounded-[2px] border border-[#397D78] bg-[#397D78] text-white">✓</span> Quiero recibir avisos por WhatsApp</div><div className="mt-2 flex justify-end"><span className="rounded-full bg-[#172B3A] px-3 py-1.5 text-[7px] font-bold text-white">Guardar preferencias</span></div></div>
    <div className={'rounded-lg border border-[#DDE7E2] bg-white p-2.5 '+ring('settings-message')}><div className="text-[8px] font-bold">Vista previa del aviso</div><div className="mt-1 rounded-lg bg-[#E4F2E8] p-2 text-[7px] leading-4 text-[#294553]"><strong>Nueva solicitud de reserva</strong><br/>Negocio: {businessName || 'Tu negocio'}<br/>Cliente: Camila Rojas<br/>Servicio: Corte clásico<br/>Fecha: 22 de diciembre · 16:00<br/>Teléfono: +56 9 1234 5678</div></div>
    <div className={'rounded-lg border border-[#EAD5D0] bg-white p-2.5 '+ring('settings-delete')}><div className="flex items-center gap-1.5 text-[8px] font-bold text-[#9C5147]"><Trash2 size={10}/> Eliminar cuenta y datos</div><div className="mt-1 text-[7px] leading-4 text-[#718087]">La eliminación es permanente. Confirma con tu contraseña y escribe ELIMINAR.</div><div className="mt-2 rounded-full border border-[#EAD5D0] px-2.5 py-1.5 text-center text-[7px] font-semibold text-[#9C5147]">Revisar y eliminar mi cuenta</div></div>
  </div>;
}

export function OnboardingTutorial({ open, required = false, onClose, onFinish, userId = '', businessName }: Props) {
  const [stepIndex, setStepIndex] = useState(0);
  const [momentIndex, setMomentIndex] = useState(0);
  const [helpOpen, setHelpOpen] = useState(false);
  const step = guide[stepIndex];
  const moment = step.moments[momentIndex];
  const StepIcon = icons[step.icon];
  const totalMoments = useMemo(() => guide.reduce((sum, item) => sum + item.moments.length, 0), []);
  const completedMoments = guide.slice(0, stepIndex).reduce((sum, item) => sum + item.moments.length, momentIndex + 1);
  const progress = Math.round((completedMoments / totalMoments) * 100);
  const progressKey = userId ? 'fmdg:tutorial:v6:progress:' + userId : '';

  useEffect(() => {
    if (!open) return;
    setHelpOpen(false);
    if (progressKey) {
      try {
        const saved = JSON.parse(window.localStorage.getItem(progressKey) || '{}') as { step?: number; moment?: number };
        const nextStep = Math.max(0, Math.min(guide.length - 1, Number(saved.step) || 0));
        const nextMoment = Math.max(0, Math.min(guide[nextStep].moments.length - 1, Number(saved.moment) || 0));
        setStepIndex(nextStep);
        setMomentIndex(nextMoment);
        return;
      } catch {}
    }
    setStepIndex(0);
    setMomentIndex(0);
  }, [open, progressKey]);

  const changePosition = (nextStep: number, nextMoment: number) => {
    const safeStep = Math.max(0, Math.min(guide.length - 1, nextStep));
    const safeMoment = Math.max(0, Math.min(guide[safeStep].moments.length - 1, nextMoment));
    setStepIndex(safeStep);
    setMomentIndex(safeMoment);
    setHelpOpen(false);
    if (progressKey) {
      try { window.localStorage.setItem(progressKey, JSON.stringify({ step: safeStep, moment: safeMoment })); } catch {}
    }
  };

  const next = () => {
    if (momentIndex < step.moments.length - 1) return changePosition(stepIndex, momentIndex + 1);
    if (stepIndex < guide.length - 1) return changePosition(stepIndex + 1, 0);
    if (progressKey) { try { window.localStorage.removeItem(progressKey); } catch {} }
    onFinish?.();
  };

  const previous = () => {
    if (momentIndex > 0) return changePosition(stepIndex, momentIndex - 1);
    if (stepIndex > 0) return changePosition(stepIndex - 1, guide[stepIndex - 1].moments.length - 1);
  };

  if (!open) return null;

  const openRealSection = () => {
    const url = step.href + (step.href.includes('?') ? '&' : '?') + 'from_tutorial=1';
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="onboarding-v6 fixed inset-0 z-[90] flex items-center justify-center bg-[#10232C]/70 p-0 backdrop-blur-sm sm:p-4" role="dialog" aria-modal="true" aria-labelledby="guide-title">
      <section className="flex h-[100dvh] max-h-[100dvh] w-full flex-col overflow-hidden bg-[#F5F7F4] sm:h-auto sm:max-h-[88dvh] sm:max-w-[1040px] sm:rounded-[22px] sm:border sm:border-[#DDE7E2] sm:shadow-2xl">
        <header className="shrink-0 bg-[#172B3A] px-4 py-3 text-white sm:px-5 sm:py-3.5">
          <div className="flex items-start justify-between gap-3"><div className="min-w-0"><div className="inline-flex items-center gap-1.5 text-[8px] font-bold uppercase tracking-[.16em] text-[#A9D1C7]"><ShieldCheck size={12}/> FM Digital Growth · Guía paso a paso</div><h2 id="guide-title" className="mt-1 truncate text-[14px] font-semibold">{businessName || 'Tu negocio'}</h2></div><div className="flex shrink-0 items-center gap-2"><span className="text-[9px] font-semibold text-white/70">Sección {stepIndex + 1} de {guide.length}</span>{!required && <button type="button" onClick={onClose} aria-label="Cerrar guía" className="grid h-8 w-8 place-items-center rounded-full border border-white/20 hover:bg-white/10"><X size={15}/></button>}</div></div>
          <div className="mt-3 flex gap-1.5">{guide.map((item, index) => <button key={item.short} type="button" onClick={() => changePosition(index, 0)} aria-current={stepIndex === index ? 'step' : undefined} className={'h-1.5 flex-1 rounded-full transition '+(index <= stepIndex ? 'bg-[#A9D1C7]' : 'bg-white/20')} title={item.short}/>)}</div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">{guide.map((item, index) => <button key={item.short} type="button" onClick={() => changePosition(index, 0)} className={'rounded-full px-2.5 py-1 text-[8px] font-semibold transition sm:text-[9px] '+(stepIndex === index ? 'bg-[#A9D1C7] text-[#172B3A]' : index < stepIndex ? 'bg-white/15 text-[#A9D1C7]' : 'bg-white/5 text-white/60 hover:bg-white/10')}>{item.short}</button>)}</div>
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-4">
          <div className="mx-auto grid max-w-[960px] gap-3 md:grid-cols-[minmax(260px,.9fr)_minmax(0,1.18fr)] md:gap-4">
            <div className="flex min-w-0 flex-col gap-3">
              <section className="rounded-xl border border-[#DDE7E2] bg-white p-3.5 sm:p-4"><div className="flex items-center gap-2 text-[#397D78]"><StepIcon size={16}/><span className="text-[8px] font-bold uppercase tracking-[.12em]">{step.short} · {momentIndex + 1}/{step.moments.length}</span></div><h3 className="mt-2 text-[17px] font-bold leading-tight tracking-[-.03em] text-[#172B3A] sm:text-[19px]">{step.title}</h3><p className="mt-2 text-[11px] leading-[1.65] text-[#53666A] sm:text-[12px]">{step.intro}</p></section>
              <section className="rounded-xl border border-[#CFE2DA] bg-[#EAF3EF] p-3.5 sm:p-4"><div className="text-[8px] font-bold uppercase tracking-[.12em] text-[#397D78]">Qué tienes que hacer</div><h4 className="mt-1.5 text-[12px] font-bold leading-snug text-[#244D48] sm:text-[13px]">{moment.title}</h4><p className="mt-2 text-[11px] leading-[1.7] text-[#365C55] sm:text-[12px]">{moment.instruction}</p><div className="mt-3 border-t border-[#CFE2DA] pt-2.5"><div className="text-[8px] font-bold uppercase tracking-[.1em] text-[#397D78]">Por qué es importante</div><p className="mt-1 text-[10px] leading-[1.6] text-[#53666A] sm:text-[11px]">{moment.why}</p></div></section>
              <div className="rounded-xl border border-[#E8DCC4] bg-[#FBF7ED] px-3 py-2.5"><div className="flex items-start gap-2"><CheckCircle2 size={13} className="mt-0.5 shrink-0 text-[#8A6A2E]"/><div><div className="text-[8px] font-bold uppercase tracking-[.1em] text-[#80683F]">Antes de avanzar</div><p className="mt-0.5 text-[9px] leading-4 text-[#786B53]">{moment.reminder}</p></div></div></div>
              <button type="button" onClick={openRealSection} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#172B3A] px-3 py-2.5 text-[10px] font-bold text-white transition hover:bg-[#29485A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#397D78] focus-visible:ring-offset-2">{step.action} <ExternalLink size={13}/></button>
              <p className="text-[8px] leading-4 text-[#718087]">La sección real se abrirá en otra pestaña. Así puedes seguir esta guía mientras configuras tu negocio.</p>
            </div>
            <section className="min-w-0 overflow-hidden rounded-xl border border-[#DDE7E2] bg-white p-2.5 sm:p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1"><div><div className="text-[9px] font-bold text-[#172B3A]">Así se ve en FM Digital Growth</div><div className="text-[7px] text-[#718087]">Vista visual de referencia · observa el área destacada</div></div><div className="inline-flex items-center gap-1 rounded-full bg-[#FFF4D9] px-2.5 py-1 text-[8px] font-bold uppercase tracking-[.08em] text-[#7D5B16]"><Info size={10}/> Ubica esta parte</div></div>
              <div className="mx-auto h-[292px] w-full max-w-[620px] sm:h-[340px]"><MiniFrame active={step.icon} focus={moment.focus} businessName={businessName}/></div>
              <div className="mt-2 flex items-start gap-2 rounded-lg bg-[#F7F9F7] p-2.5"><Info size={12} className="mt-0.5 shrink-0 text-[#397D78]"/><p className="text-[8px] leading-4 text-[#718087]">La vista es una guía visual reducida de los controles reales. No realiza cambios; usa el botón “Abrir sección” para configurar los datos en tu cuenta.</p></div>
            </section>
          </div>
          <section className="mx-auto mt-3 max-w-[960px]"><button type="button" onClick={() => setHelpOpen(value => !value)} aria-expanded={helpOpen} className="flex w-full items-center justify-between rounded-xl border border-[#DDE7E2] bg-white px-3.5 py-3 text-left"><span className="inline-flex items-center gap-2 text-[9px] font-semibold text-[#294553]"><Info size={13} className="text-[#397D78]"/> Ver una aclaración sobre esta sección</span><span className="text-[13px] text-[#397D78]">{helpOpen ? '−' : '+'}</span></button>
            {helpOpen && <div className="mt-2 rounded-xl border border-[#DDE7E2] bg-white p-3 text-[10px] leading-5 text-[#53666A]">
              {stepIndex === 0 && 'Las reservas que llegan desde el enlace público aparecen en esta agenda. Una solicitud pendiente debe revisarse y confirmarse manualmente.'}
              {stepIndex === 1 && 'Los servicios activos se muestran para que la persona elija al reservar. Si un servicio deja de ofrecerse pero tiene reservas antiguas, conviene pausarlo para mantener el historial.'}
              {stepIndex === 2 && 'Los bloqueos evitan que se soliciten nuevas horas durante ese periodo. Revisa también las reservas que ya tenías confirmadas antes de bloquear un horario.'}
              {stepIndex === 3 && 'El referido debe ser un negocio nuevo y debe registrarse desde tu enlace. El beneficio depende de que se confirme el primer pago aprobado; una invitación por sí sola no genera meses gratis.'}
              {stepIndex === 4 && 'Guardar tu número de WhatsApp registra la preferencia, pero los mensajes no se enviarán hasta que FM Digital termine de habilitar su conexión central. La eliminación de cuenta es permanente.'}
            </div>}
          </section>
        </main>
        <footer className="shrink-0 border-t border-[#DDE7E2] bg-white px-3 py-2.5 sm:px-4"><div className="mx-auto flex max-w-[960px] items-center justify-between gap-3">{required ? <span className="text-[8px] font-medium text-[#718087]">Tu avance se guarda automáticamente.</span> : <button type="button" onClick={onClose} className="text-[9px] font-semibold text-[#718087] hover:text-[#294553]">Salir de la guía</button>}<div className="flex items-center gap-2"><span className="hidden text-[8px] text-[#718087] sm:inline">{progress}% completado</span><button type="button" onClick={previous} disabled={stepIndex === 0 && momentIndex === 0} aria-label="Paso anterior" className="grid h-11 w-11 place-items-center rounded-lg border border-[#DDE7E2] text-[#294553] disabled:opacity-35"><ArrowLeft size={14}/></button><button type="button" onClick={next} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#397D78] px-3.5 py-2 text-[9px] font-bold text-white transition hover:bg-[#2D6B67] sm:px-4">{stepIndex === guide.length - 1 && momentIndex === step.moments.length - 1 ? 'Finalizar guía' : 'Siguiente'} <ArrowRight size={13}/></button></div></div></footer>
      </section>
    </div>
  );
}
