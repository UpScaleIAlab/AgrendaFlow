'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft, ArrowRight, CalendarCheck, CalendarClock, Check, ChevronDown,
  Clock3, Copy, MessageCircle, Pause, Phone, Play, Plus, RotateCcw, Scissors, ShieldCheck, Sparkles, Users, X,
} from 'lucide-react';
import {
  buildWhatsAppContactHref, CALL_CONTACT_DISPLAY, CALL_CONTACT_HREF, WHATSAPP_CONTACT_DISPLAY,
} from '@/lib/contact';
import type { BlockedTime, Service, WorkingDay } from '@/lib/types';

type TutorialSector =
  | 'barber_beauty' | 'beauty' | 'health' | 'professional'
  | 'technical' | 'education' | 'business' | 'home' | 'independent';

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

const stepItems = [
  { title: 'Conoce tu agenda', short: 'Agenda', description: 'Este es tu espacio de trabajo. Aquí revisarás las solicitudes y sabrás cuáles están pendientes, confirmadas o completadas.', button: 'Abrir mi agenda', href: '/dashboard', task: 'Ya sé dónde revisar mis reservas.', icon: CalendarCheck },
  { title: 'Publica tus servicios', short: 'Servicios', description: 'Agrega cada servicio que ofreces. Escribe un nombre claro, cuánto dura y su precio. Solo los servicios activos aparecerán para reservar.', button: 'Ir a Servicios', href: '/dashboard/servicios', task: 'Tengo al menos un servicio activo.', icon: Scissors },
  { title: 'Define cuándo atiendes', short: 'Horarios', description: 'Activa los días que trabajas y elige la hora de apertura y cierre. Después puedes bloquear colación, trámites o descansos.', button: 'Abrir Horarios', href: '/dashboard/horarios', task: 'Guardé mis días y horarios de atención.', icon: CalendarClock },
  { title: 'Administra cada reserva', short: 'Reservas', description: 'Cuando un cliente solicita una hora, aparece como pendiente. Revisa los datos y confirma, edita o cancela la solicitud.', button: 'Ver reservas', href: '/dashboard', task: 'Sé cómo revisar y confirmar una reserva.', icon: Clock3 },
  { title: 'Revisa tus clientes', short: 'Clientes', description: 'Aquí puedes consultar el contacto y el historial de reservas de las personas que han solicitado una hora en tu negocio.', button: 'Ver clientes', href: '/dashboard/clientes', task: 'Sé dónde consultar mis clientes.', icon: Users },
  { title: 'Recibe avisos por WhatsApp', short: 'WhatsApp', description: 'Agrega tu número personal o de trabajo: será el número que recibirá los avisos cuando alguien solicite una hora. No es el número que usarán tus clientes para reservar.', button: 'Configurar WhatsApp', href: '/dashboard/configuracion', task: 'Entiendo qué número debo registrar y para qué.', icon: MessageCircle },
  { title: 'Comparte tu enlace', short: 'Enlace', description: 'Este enlace es tu agenda online. Compártelo por WhatsApp, Instagram o donde tengas contacto con tus clientes para que puedan solicitar una hora.', button: 'Copiar enlace', href: '', task: 'Copié mi enlace de reservas.', icon: Copy },
  { title: 'Tú controlas tus datos', short: 'Tus datos', description: 'Puedes dejar de usar FM Digital Growth y solicitar la eliminación de tu cuenta y de los datos asociados. Te explicamos qué se elimina antes de confirmar.', button: 'Ver opciones de cuenta', href: '/dashboard/configuracion', task: 'Sé dónde revisar las opciones para eliminar mi cuenta.', icon: ShieldCheck },
];

const faqs = [
  { question: '¿Cómo cambio o pauso un servicio?', answer: 'En Servicios puedes crear, editar o pausar tus servicios. Si un servicio ya tiene reservas, es preferible pausarlo para conservar el historial.', href: '/dashboard/servicios', link: 'Ir a Servicios' },
  { question: '¿Cómo bloqueo una hora?', answer: 'En Horarios puedes bloquear una fecha puntual o repetir el bloqueo cada semana. Ese espacio dejará de mostrarse como disponible.', href: '/dashboard/horarios', link: 'Ir a Horarios' },
  { question: '¿Qué hago con una reserva nueva?', answer: 'En Mi agenda aparecerá como pendiente. Revisa los datos y confírmala cuando estés de acuerdo con la fecha y la hora.', href: '/dashboard', link: 'Ir a Mi agenda' },
  { question: '¿Qué número debo poner en WhatsApp?', answer: 'Escribe el número donde tú, como responsable del negocio, quieres recibir los avisos. No pongas el número de tus clientes. La conexión central de FM Digital todavía debe estar habilitada para comenzar a enviar mensajes.', href: '/dashboard/configuracion', link: 'Ir a Configuración' },
  { question: '¿El cliente recibe un WhatsApp de confirmación?', answer: 'Esta preferencia está pensada para avisarte a ti cuando alguien solicita una hora. Los mensajes automáticos al cliente son una función distinta y todavía no están incluidos en este flujo.', href: '', link: '' },
  { question: '¿Cómo elimino mi cuenta y mis datos?', answer: 'En Configuración puedes iniciar la eliminación. Tendrás que confirmar tu contraseña y escribir ELIMINAR. Se borran la cuenta y los datos del negocio; si tienes una suscripción de Mercado Pago, primero se intenta cancelar y verificar.', href: '/dashboard/configuracion', link: 'Ir a Configuración' },
  { question: '¿Cómo comparto mi agenda?', answer: 'Copia tu enlace de reservas y pégalo en WhatsApp, Instagram, Facebook o tu sitio web.', href: '', link: '' },
];

const weekdayOptions = [
  { label: 'Lun', value: 1 }, { label: 'Mar', value: 2 }, { label: 'Mié', value: 3 },
  { label: 'Jue', value: 4 }, { label: 'Vie', value: 5 }, { label: 'Sáb', value: 6 },
  { label: 'Dom', value: 0 },
];

function localToday() {
  const date = new Date();
  return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
}

function nextLocalDate() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
}

type DemoScene = { label: string; title: string; description: string; preview: string };
const serviceDemo: DemoScene[] = [
  { label: 'PANTALLA 1 · SERVICIOS', title: 'Abre “Servicios”', description: 'En el menú del dashboard entra a Mis servicios y pulsa Agregar servicio.', preview: 'Mis servicios  →  + Agregar servicio' },
  { label: 'PANTALLA 2 · DATOS', title: 'Completa los datos', description: 'Escribe el nombre que entenderá tu cliente, la duración real y el precio.', preview: 'Corte clásico  ·  30 minutos  ·  $8.000' },
  { label: 'PANTALLA 3 · GUARDAR', title: 'Guarda y revisa', description: 'Deja el servicio activo para que aparezca en tu enlace de reservas.', preview: '✓ Servicio activo y disponible para reservar' },
];
const hoursDemo: DemoScene[] = [
  { label: 'PANTALLA 1 · DÍAS', title: 'Activa tus días de atención', description: 'Marca los días en que realmente puedes recibir clientes.', preview: 'Lunes  ✓   Martes  ✓   Miércoles  ✓   Jueves  ✓   Viernes  ✓' },
  { label: 'PANTALLA 2 · HORARIO', title: 'Indica apertura y cierre', description: 'Selecciona la hora desde la que atiendes y la hora en que termina tu jornada.', preview: 'Desde 09:00  →  Hasta 18:00' },
  { label: 'PANTALLA 3 · BLOQUEOS', title: 'Reserva tus pausas', description: 'Agrega un bloqueo para que nadie pueda elegir tu hora de colación.', preview: 'Colación  ·  13:00 a 14:00  ·  Lunes a viernes' },
];
const whatsappDemo: DemoScene[] = [
  { label: 'PANTALLA 1 · NÚMERO', title: 'Escribe tu número', description: 'Ingresa el WhatsApp donde tú quieres recibir los avisos de las nuevas solicitudes.', preview: '+56 9 1234 5678  ·  Número receptor' },
  { label: 'PANTALLA 2 · PREFERENCIA', title: 'Activa y guarda', description: 'Marca la casilla para indicar que deseas recibir avisos y guarda tus preferencias.', preview: '☑ Quiero recibir avisos de nuevas reservas' },
  { label: 'PANTALLA 3 · AVISO', title: 'Así se verá el aviso', description: 'Cuando la conexión central de FM Digital esté habilitada, recibirás un mensaje con los datos de la solicitud.', preview: 'Nueva solicitud  ·  Cliente  ·  Servicio  ·  Fecha y hora' },
];

function TutorialDemo({ title, scenes }: { title: string; scenes: DemoScene[] }) {
  const [sceneIndex, setSceneIndex] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setSceneIndex(current => (current + 1) % scenes.length);
    }, 2300);
    return () => window.clearInterval(timer);
  }, [playing, scenes.length]);

  useEffect(() => {
    setSceneIndex(0);
    setPlaying(false);
  }, [title]);

  const scene = scenes[sceneIndex];
  return (
    <section className="mt-4 overflow-hidden rounded-2xl border border-[#DDE7E2] bg-white p-3 shadow-sm sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2 text-[10px] font-bold text-[#294553]"><Play size={13} className="text-[#397D78]"/>{title}</div>
        <span className="shrink-0 rounded-full bg-[#EAF3EF] px-2 py-1 text-[8px] font-bold text-[#397D78]">Demostración guiada</span>
      </div>
      <div className="mt-3 rounded-xl bg-[#172B3A] p-3 text-white">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[8px] font-bold tracking-[.12em] text-[#A9D1C7]">{scene.label}</span>
          <span className="text-[8px] text-white/60">{sceneIndex + 1}/{scenes.length}</span>
        </div>
        <h3 className="mt-2 text-[13px] font-semibold">{scene.title}</h3>
        <p className="mt-1 text-[10px] leading-5 text-white/75">{scene.description}</p>
        <div className="mt-3 rounded-lg border border-white/10 bg-white/10 px-3 py-2 text-[10px] font-medium leading-5 text-[#E9F4EF]">{scene.preview}</div>
        <div className="mt-3 flex gap-1">{scenes.map((item,index)=><span key={item.label} className={'h-1 flex-1 rounded-full ' + (index <= sceneIndex ? 'bg-[#A9D1C7]' : 'bg-white/20')}/>)}</div>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="text-[9px] text-[#718087]">Puedes reproducirla o avanzar a tu ritmo.</span>
        <div className="flex shrink-0 items-center gap-1.5">
          <button type="button" aria-label="Reiniciar demostración" onClick={() => { setSceneIndex(0); setPlaying(false); }} className="grid h-8 w-8 place-items-center rounded-lg border border-[#DDE7E2] text-[#53666A]"><RotateCcw size={13}/></button>
          <button type="button" onClick={() => setSceneIndex(current => (current + 1) % scenes.length)} className="grid h-8 w-8 place-items-center rounded-lg border border-[#DDE7E2] text-[#53666A]" aria-label="Siguiente escena"><ArrowRight size={13}/></button>
          <button type="button" onClick={() => setPlaying(value => !value)} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#397D78] px-2.5 text-[9px] font-bold text-white"><span>{playing ? <Pause size={12}/> : <Play size={12}/>}</span>{playing ? 'Pausar' : 'Reproducir'}</button>
        </div>
      </div>
    </section>
  );
}

export function OnboardingTutorial({
  open, required = false, dataReady, onClose, onFinish, sector, businessName, bookingUrl,
  services, hours, blockedTimes, saveService, saveHours, updateBlocked, removeBlocked, addBlocked, addWeeklyBlocked,
}: Props) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [completed, setCompleted] = useState<number[]>([]);
  const [copied, setCopied] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [activeFaq, setActiveFaq] = useState<number | null>(null);

  const [serviceFormOpen, setServiceFormOpen] = useState(false);
  const [serviceName, setServiceName] = useState('');
  const [serviceDuration, setServiceDuration] = useState(30);
  const [servicePrice, setServicePrice] = useState(0);
  const [serviceSaving, setServiceSaving] = useState(false);
  const [serviceError, setServiceError] = useState('');
  const [serviceSaved, setServiceSaved] = useState(false);

  const [hoursDraft, setHoursDraft] = useState<WorkingDay[]>([]);
  const hoursInitializedForOpen = useRef(false);
  const [hoursSaving, setHoursSaving] = useState(false);
  const [hoursSaved, setHoursSaved] = useState(false);
  const [hoursError, setHoursError] = useState('');

  const [blockFormOpen, setBlockFormOpen] = useState(false);
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [blockRemovingId, setBlockRemovingId] = useState<string | null>(null);
  const [repeatWeekly, setRepeatWeekly] = useState(false);
  const [blockDate, setBlockDate] = useState(nextLocalDate);
  const [blockStart, setBlockStart] = useState('13:00');
  const [blockEnd, setBlockEnd] = useState('14:00');
  const [blockReason, setBlockReason] = useState('Colación');
  const [blockWeekdays, setBlockWeekdays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [blockSaving, setBlockSaving] = useState(false);
  const [blockError, setBlockError] = useState('');
  const [blockSaved, setBlockSaved] = useState(false);

  useEffect(() => {
    if (!open) {
      hoursInitializedForOpen.current = false;
      return;
    }
    if (!dataReady || hoursInitializedForOpen.current) return;
    setHoursDraft(hours.map(day => ({ ...day })));
    setHoursSaved(false);
    setHoursError('');
    hoursInitializedForOpen.current = true;
  }, [open, dataReady, hours]);

  useEffect(() => {
    if (!open) return;
    setStep(0);
    setCompleted([]);
    setCopied(false);
    setShowHelp(false);
    setActiveFaq(null);
    setServiceFormOpen(false);
    setServiceError('');
    setServiceSaved(false);
    setBlockFormOpen(false);
    setEditingBlockId(null);
    setRepeatWeekly(false);
    setBlockDate(nextLocalDate());
    setBlockStart('13:00');
    setBlockEnd('14:00');
    setBlockReason('Colación');
    setBlockWeekdays([1, 2, 3, 4, 5]);
    setBlockError('');
    setBlockSaved(false);
  }, [open]);

  if (!open) return null;

  const current = stepItems[step];
  const Icon = current.icon;
  const sectorKey = sector as TutorialSector;
  const sectorLabel = sectorLabels[sectorKey] || 'tu negocio';
  const examples = sectorExamples[sectorKey] || ['Servicio inicial', 'Atención principal', 'Seguimiento'];
  const activeServices = services.filter(service => service.active);
  const completedCount = completed.length;
  const progress = Math.round(((step + 1) / stepItems.length) * 100);
  const showFirstServiceForm = activeServices.length === 0 || serviceFormOpen;
  const showBlockForm = blockedTimes.length === 0 || blockFormOpen;
  const tip = step === 1
    ? sectorTips[sectorKey]?.services
    : step === 2
      ? sectorTips[sectorKey]?.schedule
      : step === 4 && sectorKey === 'health'
        ? 'Solicita solo los datos necesarios para agendar y protege la información de tus pacientes.'
        : 'Puedes volver a esta guía desde el botón Tutorial cuando necesites ayuda.';

  const markStepComplete = (index: number) => {
    setCompleted(previous => previous.includes(index) ? previous : [...previous, index]);
  };

  const toggleComplete = () => {
    setCompleted(previous => previous.includes(step) ? previous.filter(item => item !== step) : [...previous, step]);
  };

  const copyBookingUrl = async () => {
    if (!bookingUrl) return;
    try {
      await navigator.clipboard.writeText(bookingUrl);
      setCopied(true);
      markStepComplete(6);
    } catch {
      window.prompt('Copia tu enlace de reservas:', bookingUrl);
    }
  };

  const saveFirstService = async () => {
    setServiceError('');
    const cleanName = serviceName.trim();
    if (!cleanName) {
      setServiceError('Escribe el nombre del servicio.');
      return;
    }
    if (!Number.isFinite(serviceDuration) || serviceDuration < 5 || serviceDuration > 600) {
      setServiceError('La duración debe estar entre 5 y 600 minutos.');
      return;
    }
    if (!Number.isFinite(servicePrice) || servicePrice < 0) {
      setServiceError('Ingresa un precio válido.');
      return;
    }

    setServiceSaving(true);
    try {
      const result = await saveService({
        id: 'tutorial-' + Date.now(),
        name: cleanName,
        duration: serviceDuration,
        price: servicePrice,
        active: true,
      });
      if (!result.ok) {
        setServiceError(result.message || 'No se pudo guardar el servicio.');
        return;
      }
      setServiceName('');
      setServiceDuration(30);
      setServicePrice(0);
      setServiceFormOpen(false);
      setServiceSaved(true);
      markStepComplete(1);
    } catch (error) {
      setServiceError(error instanceof Error ? error.message : 'No se pudo guardar el servicio.');
    } finally {
      setServiceSaving(false);
    }
  };

  const updateHour = (index: number, patch: Partial<WorkingDay>) => {
    setHoursSaved(false);
    setHoursError('');
    setHoursDraft(previous => previous.map((day, dayIndex) =>
      dayIndex === index ? { ...day, ...patch } : day
    ));
  };

  const saveTutorialHours = async () => {
    setHoursError('');
    if (!hoursDraft.some(day => day.enabled)) {
      setHoursError('Activa al menos un día para recibir reservas.');
      return;
    }
    if (hoursDraft.some(day => day.enabled && (!day.open || !day.close || day.open >= day.close))) {
      setHoursError('En cada día activo, el cierre debe ser posterior a la apertura.');
      return;
    }

    setHoursSaving(true);
    try {
      const result = await saveHours(hoursDraft);
      if (!result.ok) {
        setHoursError(result.message || 'No se pudieron guardar los horarios.');
        return;
      }
      setHoursSaved(true);
      markStepComplete(2);
    } catch (error) {
      setHoursError(error instanceof Error ? error.message : 'No se pudieron guardar los horarios.');
    } finally {
      setHoursSaving(false);
    }
  };

  const startEditingBlock = (block: BlockedTime) => {
    setEditingBlockId(block.id);
    setRepeatWeekly(Boolean(block.recurring));
    setBlockDate(block.date || nextLocalDate());
    setBlockStart(block.start);
    setBlockEnd(block.end);
    setBlockReason(block.reason || 'No disponible');
    setBlockWeekdays(block.weekdays?.length ? [...block.weekdays] : [1, 2, 3, 4, 5]);
    setBlockError('');
    setBlockSaved(false);
    setBlockFormOpen(true);
  };

  const cancelBlockEdit = () => {
    setEditingBlockId(null);
    setBlockFormOpen(false);
    setBlockError('');
    setBlockDate(nextLocalDate());
    setBlockStart('13:00');
    setBlockEnd('14:00');
    setBlockReason('Colación');
    setBlockWeekdays([1, 2, 3, 4, 5]);
    setRepeatWeekly(false);
  };

  const deleteTutorialBlock = async (id: string) => {
    setBlockRemovingId(id);
    setBlockError('');
    try {
      const result = await removeBlocked(id);
      if (!result.ok) setBlockError(result.message || 'No se pudo eliminar el bloqueo.');
    } catch (error) {
      setBlockError(error instanceof Error ? error.message : 'No se pudo eliminar el bloqueo.');
    } finally {
      setBlockRemovingId(null);
    }
  };

  const toggleWeekday = (day: number) => {
    setBlockWeekdays(previous => previous.includes(day) ? previous.filter(value => value !== day) : [...previous, day]);
  };

  const saveTutorialBlock = async () => {
    setBlockError('');
    if (blockStart >= blockEnd) {
      setBlockError('La hora de término debe ser posterior a la hora de inicio.');
      return;
    }
    if (repeatWeekly && blockWeekdays.length === 0) {
      setBlockError('Selecciona al menos un día.');
      return;
    }
    if (!repeatWeekly && (!blockDate || blockDate < localToday())) {
      setBlockError('Selecciona una fecha válida desde hoy.');
      return;
    }

    setBlockSaving(true);
    try {
      let result: ActionResult;
      const cleanReason = blockReason.trim() || 'No disponible';
      if (editingBlockId) {
        result = await updateBlocked(editingBlockId, {
          date: repeatWeekly ? '' : blockDate,
          start: blockStart,
          end: blockEnd,
          reason: cleanReason,
          recurring: repeatWeekly,
          weekdays: repeatWeekly ? blockWeekdays : undefined,
        });
      } else if (repeatWeekly) {
        result = await addWeeklyBlocked({
          weekdays: blockWeekdays,
          start: blockStart,
          end: blockEnd,
          reason: cleanReason,
        });
      } else {
        result = await addBlocked({
          date: blockDate,
          start: blockStart,
          end: blockEnd,
          reason: cleanReason,
        });
      }

      if (!result.ok) {
        setBlockError(result.message || 'No se pudo guardar el bloqueo.');
        return;
      }
      setBlockFormOpen(false);
      setEditingBlockId(null);
      setBlockSaved(true);
      markStepComplete(2);
    } catch (error) {
      setBlockError(error instanceof Error ? error.message : 'No se pudo guardar el bloqueo.');
    } finally {
      setBlockSaving(false);
    }
  };

  const changeStep = (nextStep: number) => {
    const bounded = Math.max(0, Math.min(stepItems.length - 1, nextStep));
    setStep(bounded);
    setShowHelp(false);
    setActiveFaq(null);
  };

  const goNext = () => {
    if (!dataReady) return;
    if (required && step === 1 && activeServices.length === 0) {
      setServiceFormOpen(true);
      setServiceError('Agrega al menos un servicio para continuar.');
      return;
    }
    if (required && step === 2 && !hoursSaved) {
      setHoursError('Guarda tus días y horarios para continuar.');
      return;
    }
    markStepComplete(step);
    if (step < stepItems.length - 1) {
      changeStep(step + 1);
    } else {
      onFinish?.();
    }
  };

  const goToAction = () => {
    if (step === 6) {
      void copyBookingUrl();
      return;
    }
    if (required) return;
    onClose();
    router.push(current.href);
  };

  const showClose = !required;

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
      <section className="flex h-[100dvh] max-h-[100dvh] w-full flex-col overflow-hidden bg-[#F5F7F4] sm:h-auto sm:max-h-[92dvh] sm:max-w-[720px] sm:rounded-[24px] sm:border sm:border-[#DDE7E2] sm:shadow-2xl">
        <header className="shrink-0 border-b border-[#DDE7E2] bg-[#172B3A] px-4 py-3 text-white sm:px-6 sm:py-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-[.15em] text-[#A9D1C7]"><Sparkles size={13}/> FM Digital Growth</div>
              <div className="mt-1 truncate text-[13px] font-semibold">{businessName || 'Tu negocio'}</div>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <span className="text-[10px] font-semibold text-white/70">Paso {step + 1} de 8</span>
              {showClose && (
                <button type="button" onClick={onClose} aria-label="Cerrar guía" className="grid h-9 w-9 place-items-center rounded-full border border-white/20 text-white hover:bg-white/10"><X size={17}/></button>
              )}
            </div>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/15">
            <div className="h-full rounded-full bg-[#A9D1C7] transition-all duration-300" style={{ width: progress + '%' }}/>
          </div>
          <nav aria-label="Pasos de la guía" className="mt-3 grid grid-cols-8 gap-1">
            {stepItems.map((item, index) => (
              <button
                key={item.task}
                type="button"
                onClick={() => changeStep(index)}
                disabled={required && index > step}
                aria-label={'Ir al paso ' + (index + 1) + ': ' + item.title}
                aria-current={step === index ? 'step' : undefined}
                className={'h-8 rounded-lg text-[10px] font-bold transition disabled:cursor-not-allowed disabled:opacity-45 ' +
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
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#DCEBE6] text-[#397D78]"><Icon size={22}/></div>
              <div className="min-w-0">
                <div className="text-[9px] font-bold uppercase tracking-[.14em] text-[#397D78]">{sectorLabel}</div>
                <h2 id="onboarding-title" className="mt-0.5 text-[22px] font-bold leading-tight tracking-[-.035em] text-[#172B3A] sm:text-[26px]">{current.title}</h2>
              </div>
            </div>
            <p className="mt-3 text-[12px] leading-6 text-[#53666A] sm:text-[13px]">{current.description}</p>

            {(step === 1 || step === 2 || step === 5) && (
              <TutorialDemo
                title={step === 1 ? 'Cómo agregar un servicio' : step === 2 ? 'Cómo configurar tus horarios' : 'Cómo activar los avisos'}
                scenes={step === 1 ? serviceDemo : step === 2 ? hoursDemo : whatsappDemo}
              />
            )}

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
                    <span className="text-[12px] font-bold text-[#172B3A]">{activeServices.length > 0 ? 'Tus servicios activos' : 'Agrega tu primer servicio'}</span>
                    <Scissors size={16} className="text-[#397D78]"/>
                  </div>
                  {!dataReady && <p className="mt-3 text-[10px] text-[#718087]">Cargando tus servicios...</p>}
                  {dataReady && activeServices.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {activeServices.slice(0, 4).map(service => (
                        <div key={service.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#F5F7F4] px-3 py-2.5">
                          <div className="min-w-0">
                            <div className="truncate text-[10px] font-bold text-[#294553]">{service.name}</div>
                            <div className="mt-0.5 text-[9px] text-[#718087]">{service.duration} min · {'$' + service.price.toLocaleString('es-CL')}</div>
                          </div>
                          <span className="rounded-full bg-[#EAF3EF] px-2 py-1 text-[8px] font-bold text-[#397D78]">Activo</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {dataReady && (!activeServices.length || serviceFormOpen) && (
                    <div className="mt-3 rounded-xl border border-[#DDE7E2] bg-[#F8FAF8] p-3">
                      <div className="mb-3 text-[10px] font-bold text-[#294553]">{activeServices.length > 0 ? 'Nuevo servicio' : 'Completa tu primer servicio'}</div>
                      <label className="block text-[10px] font-semibold text-[#52666B]">Nombre del servicio
                        <input value={serviceName} onChange={event => setServiceName(event.target.value)} className="field mt-1.5" placeholder={examples[0] || 'Ej. Atención inicial'} maxLength={80}/>
                      </label>
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <label className="block text-[10px] font-semibold text-[#52666B]">Duración (min)
                          <input type="number" min="5" max="600" step="5" value={serviceDuration} onChange={event => setServiceDuration(Number(event.target.value))} className="field mt-1.5"/>
                        </label>
                        <label className="block text-[10px] font-semibold text-[#52666B]">Precio (CLP)
                          <input type="number" min="0" step="500" value={servicePrice} onChange={event => setServicePrice(Number(event.target.value))} className="field mt-1.5"/>
                        </label>
                      </div>
                      {serviceError && <p role="alert" className="mt-2 text-[10px] text-[#A45F52]">{serviceError}</p>}
                      <div className="mt-3 flex flex-wrap justify-end gap-2">
                        {activeServices.length > 0 && <button type="button" onClick={() => { setServiceFormOpen(false); setServiceError(''); }} className="btn-secondary">Cancelar</button>}
                        <button type="button" onClick={() => void saveFirstService()} disabled={serviceSaving} className="btn-primary disabled:opacity-50">{serviceSaving ? 'Guardando...' : 'Guardar servicio'}</button>
                      </div>
                    </div>
                  )}
                  {serviceSaved && <p role="status" className="mt-2 text-[10px] font-semibold text-[#397D78]">Servicio guardado en tu agenda.</p>}
                  <p className="mt-3 text-[10px] leading-5 text-[#53666A]">{sectorTips[sectorKey]?.services || 'Define nombres claros y una duración realista para cada servicio.'}</p>
                  {activeServices.length > 0 && !serviceFormOpen && (
                    <button type="button" onClick={() => setServiceFormOpen(true)} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#A9CFC2] bg-[#F4FAF7] px-3 py-3 text-[10px] font-bold text-[#397D78]"><Plus size={14}/> Agregar otro servicio</button>
                  )}
                </>
              )}

              {step === 2 && (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-bold text-[#172B3A]">Días y horas de atención</span>
                    <Clock3 size={16} className="text-[#397D78]"/>
                  </div>
                  {!dataReady && <p className="mt-3 text-[10px] text-[#718087]">Cargando tus horarios...</p>}
                  {dataReady && (
                    <>
                      <div className="mt-3 space-y-2">
                        {[...hoursDraft].sort((a,b) => ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'].indexOf(a.day) - ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'].indexOf(b.day)).map((day) => {
                          const index = hoursDraft.findIndex(item => item.day === day.day);
                          return (
                            <div key={day.day} className="rounded-xl border border-[#E8EFEB] bg-[#F8FAF8] p-3">
                              <div className="flex items-center justify-between gap-3">
                                <label className="flex min-w-0 items-center gap-2 text-[10px] font-semibold text-[#294553]">
                                  <input type="checkbox" checked={day.enabled} onChange={event => updateHour(index, { enabled: event.target.checked })} className="h-4 w-4 accent-[#397D78]"/>
                                  {day.day}
                                </label>
                                <span className={'rounded-full px-2 py-1 text-[8px] font-bold ' + (day.enabled ? 'bg-[#EAF3EF] text-[#397D78]' : 'bg-[#EEF1EF] text-[#718087]')}>{day.enabled ? 'Atiende' : 'Cerrado'}</span>
                              </div>
                              <div className="mt-2 grid grid-cols-2 gap-2">
                                <label className="text-[9px] font-medium text-[#718087]">Desde
                                  <input type="time" disabled={!day.enabled} value={day.open} onChange={event => updateHour(index, { open: event.target.value })} className="field mt-1 disabled:opacity-50"/>
                                </label>
                                <label className="text-[9px] font-medium text-[#718087]">Hasta
                                  <input type="time" disabled={!day.enabled} value={day.close} onChange={event => updateHour(index, { close: event.target.value })} className="field mt-1 disabled:opacity-50"/>
                                </label>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      {hoursError && <p role="alert" className="mt-2 text-[10px] text-[#A45F52]">{hoursError}</p>}
                      <button type="button" onClick={() => void saveTutorialHours()} disabled={hoursSaving} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#397D78] px-4 py-3 text-[10px] font-bold text-white disabled:opacity-50">
                        {hoursSaving ? 'Guardando horarios...' : hoursSaved ? 'Horarios guardados ✓' : 'Guardar horarios'}
                      </button>
                    </>
                  )}

                  <div className="mt-5 border-t border-[#E8EFEB] pt-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-[12px] font-bold text-[#172B3A]">Bloqueos de horario</div>
                        <p className="mt-1 text-[9px] text-[#718087]">Reserva pausas, colación o días en que no atenderás.</p>
                      </div>
                      <span className="rounded-full bg-[#EAF3EF] px-2 py-1 text-[9px] font-bold text-[#397D78]">{blockedTimes.length}</span>
                    </div>

                    {blockedTimes.length > 0 && (
                      <div className="mt-3 space-y-2">
                        {blockedTimes.map(block => {
                          const days = block.weekdays?.map(day => weekdayOptions.find(option => option.value === Number(day))?.label).filter(Boolean).join(', ');
                          return (
                            <div key={block.id} className="flex items-center gap-2 rounded-xl border border-[#E8EFEB] p-3">
                              <div className="min-w-0 flex-1">
                                <div className="truncate text-[10px] font-bold text-[#294553]">{block.reason || 'No disponible'}</div>
                                <div className="mt-1 text-[9px] text-[#718087]">{block.recurring ? 'Semanal: ' + days : block.date} · {block.start}–{block.end}</div>
                              </div>
                              <button type="button" onClick={() => startEditingBlock(block)} className="rounded-lg border border-[#DDE7E2] px-2.5 py-2 text-[9px] font-semibold text-[#397D78]">Editar</button>
                              <button type="button" disabled={blockRemovingId === block.id} onClick={() => void deleteTutorialBlock(block.id)} className="rounded-lg px-2 py-2 text-[9px] font-semibold text-[#A45F52] disabled:opacity-50">{blockRemovingId === block.id ? '...' : 'Quitar'}</button>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {(!blockFormOpen && dataReady) && (
                      <button type="button" onClick={() => { setEditingBlockId(null); setRepeatWeekly(false); setBlockDate(nextLocalDate()); setBlockStart('13:00'); setBlockEnd('14:00'); setBlockReason('Colación'); setBlockWeekdays([1,2,3,4,5]); setBlockError(''); setBlockFormOpen(true); }} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#A9CFC2] bg-[#F4FAF7] px-3 py-3 text-[10px] font-bold text-[#397D78]">
                        <Plus size={14}/> Agregar bloqueo
                      </button>
                    )}

                    {blockFormOpen && (
                      <div className="mt-3 rounded-xl border border-[#DDE7E2] bg-[#F8FAF8] p-3">
                        <div className="text-[10px] font-bold text-[#294553]">{editingBlockId ? 'Editar bloqueo' : 'Nuevo bloqueo'}</div>
                        <div className="mt-2 grid grid-cols-2 gap-2">
                          <button type="button" onClick={() => setRepeatWeekly(false)} className={'rounded-lg border px-2 py-2 text-[9px] font-semibold ' + (!repeatWeekly ? 'border-[#397D78] bg-[#EAF3EF] text-[#286B58]' : 'border-[#DDE7E2] bg-white text-[#718087]')}>Una fecha</button>
                          <button type="button" onClick={() => setRepeatWeekly(true)} className={'rounded-lg border px-2 py-2 text-[9px] font-semibold ' + (repeatWeekly ? 'border-[#397D78] bg-[#EAF3EF] text-[#286B58]' : 'border-[#DDE7E2] bg-white text-[#718087]')}>Cada semana</button>
                        </div>
                        {repeatWeekly ? (
                          <div className="mt-3">
                            <div className="mb-2 text-[9px] font-semibold text-[#52666B]">Repetir los días</div>
                            <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-7">
                              {weekdayOptions.map(day => <label key={day.value} className={'flex items-center justify-center rounded-lg border px-1.5 py-2 text-[9px] font-semibold ' + (blockWeekdays.includes(day.value) ? 'border-[#397D78] bg-[#DCEBE6] text-[#286B58]' : 'border-[#DDE7E2] bg-white text-[#718087]')}><input type="checkbox" className="sr-only" checked={blockWeekdays.includes(day.value)} onChange={() => toggleWeekday(day.value)}/>{day.label}</label>)}
                            </div>
                          </div>
                        ) : (
                          <label className="mt-3 block text-[9px] font-semibold text-[#52666B]">Fecha
                            <input type="date" min={localToday()} value={blockDate} onChange={event => setBlockDate(event.target.value)} className="field mt-1.5"/>
                          </label>
                        )}
                        <div className="mt-3 grid grid-cols-2 gap-2">
                          <label className="block text-[9px] font-semibold text-[#52666B]">Desde<input type="time" value={blockStart} onChange={event => setBlockStart(event.target.value)} className="field mt-1.5"/></label>
                          <label className="block text-[9px] font-semibold text-[#52666B]">Hasta<input type="time" value={blockEnd} onChange={event => setBlockEnd(event.target.value)} className="field mt-1.5"/></label>
                        </div>
                        <label className="mt-3 block text-[9px] font-semibold text-[#52666B]">Motivo
                          <input value={blockReason} onChange={event => setBlockReason(event.target.value)} className="field mt-1.5" placeholder="Ej. Colación o trámite" maxLength={80}/>
                        </label>
                        {blockError && <p role="alert" className="mt-2 text-[10px] text-[#A45F52]">{blockError}</p>}
                        <div className="mt-3 flex flex-wrap justify-end gap-2">
                          <button type="button" onClick={cancelBlockEdit} className="btn-secondary">Cancelar</button>
                          <button type="button" onClick={() => void saveTutorialBlock()} disabled={blockSaving} className="btn-primary disabled:opacity-50">{blockSaving ? 'Guardando...' : editingBlockId ? 'Guardar cambios' : 'Guardar bloqueo'}</button>
                        </div>
                      </div>
                    )}
                    {blockSaved && <p role="status" className="mt-2 text-[10px] font-semibold text-[#397D78]">Bloqueo guardado en tu agenda.</p>}
                    {blockError && !blockFormOpen && <p role="alert" className="mt-2 text-[10px] text-[#A45F52]">{blockError}</p>}
                  </div>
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
                    ].map(([status,description,style]) => <div key={status} className="rounded-xl border border-[#E8EFEB] p-3"><span className={'inline-flex rounded-full px-2 py-1 text-[9px] font-bold ' + style}>{status}</span><div className="mt-1.5 text-[9px] text-[#718087]">{description}</div></div>)}
                  </div>
                </>
              )}

              {step === 4 && (
                <>
                  <div className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-full bg-[#DCEBE6] text-[12px] font-bold text-[#397D78]">CL</div><div className="min-w-0"><div className="text-[11px] font-bold text-[#172B3A]">Ficha de cliente</div><div className="text-[9px] text-[#718087]">Ejemplo ilustrativo</div></div></div>
                  <div className="mt-3 grid grid-cols-2 gap-2"><div className="rounded-xl bg-[#F5F7F4] p-3"><div className="text-[9px] text-[#718087]">Reservas registradas</div><div className="mt-1 text-lg font-bold text-[#172B3A]">04</div></div><div className="rounded-xl bg-[#F5F7F4] p-3"><div className="text-[9px] text-[#718087]">Historial</div><div className="mt-1 text-[11px] font-bold text-[#397D78]">Disponible</div></div></div>
                  {sectorKey === 'health' && <p className="mt-3 text-[10px] leading-5 text-[#53666A]">Solicita solo los datos necesarios para agendar y protege la información de tus pacientes.</p>}
                </>
              )}

              {step === 5 && (
                <>
                  <div className="flex items-center gap-2 text-[12px] font-bold text-[#172B3A]"><MessageCircle size={16} className="text-[#397D78]"/> Tu número para recibir avisos</div>
                  <div className="mt-3 rounded-xl border border-[#CFE2DA] bg-[#EAF3EF] p-3">
                    <p className="text-[10px] leading-5 text-[#365C55]"><strong>¿Qué número debes escribir?</strong> El WhatsApp donde tú, como responsable del negocio, quieres recibir las notificaciones. Por ejemplo, tu número personal o el teléfono del local.</p>
                    <p className="mt-2 text-[10px] leading-5 text-[#365C55]">No ingreses aquí el número de tus clientes. El mensaje saldrá desde el número central de FM Digital y llegará al número que registres.</p>
                  </div>
                  <div className="mt-3 rounded-xl border border-[#DDE7E2] bg-[#F8FAF8] p-3">
                    <div className="text-[9px] font-bold uppercase tracking-wide text-[#718087]">Ejemplo del aviso que recibirás</div>
                    <div className="mt-2 rounded-xl bg-[#E4F2E8] p-3 text-[10px] leading-5 text-[#294553]">
                      <strong>Nueva solicitud de reserva</strong><br/>
                      Negocio: {businessName || 'Tu negocio'}<br/>
                      Cliente: Camila Rojas<br/>
                      Servicio: Corte clásico<br/>
                      Fecha: 22 de diciembre<br/>
                      Hora: 16:00<br/>
                      Teléfono: +56 9 1234 5678
                    </div>
                  </div>
                  <p className="mt-3 text-[9px] leading-5 text-[#A45F52]">Importante: guardar tu número solo registra la preferencia. Los avisos comenzarán cuando FM Digital termine de habilitar la conexión central con Meta WhatsApp Business. Este aviso es para el dueño del negocio; el cliente no recibe una confirmación automática en este flujo.</p>
                </>
              )}

              {step === 7 && (
                <>
                  <div className="flex items-center gap-2 text-[12px] font-bold text-[#172B3A]"><ShieldCheck size={16} className="text-[#397D78]"/> Tu cuenta y tus datos</div>
                  <p className="mt-2 text-[10px] leading-5 text-[#53666A]">Tú decides si quieres seguir utilizando FM Digital Growth. Si algún día deseas retirarte, desde Configuración puedes solicitar la eliminación de tu cuenta y de la información asociada.</p>
                  <div className="mt-3 rounded-xl border border-[#E8D5D0] bg-[#FDF5F3] p-3">
                    <div className="text-[10px] font-bold text-[#8F5148]">¿Qué se elimina?</div>
                    <ul className="mt-2 space-y-1.5 text-[9px] leading-5 text-[#76544E]">
                      <li>• Tu usuario y acceso a FM Digital Growth.</li>
                      <li>• El perfil de tu negocio, servicios y horarios.</li>
                      <li>• Clientes, reservas, notificaciones y referidos.</li>
                      <li>• Archivos asociados, como el logo del negocio.</li>
                    </ul>
                  </div>
                  <div className="mt-3 rounded-xl border border-[#DDE7E2] bg-white p-3">
                    <div className="text-[10px] font-bold text-[#294553]">Antes de eliminar</div>
                    <p className="mt-1 text-[9px] leading-5 text-[#718087]">Deberás volver a ingresar tu contraseña y escribir ELIMINAR. Si tienes una suscripción de Mercado Pago, primero intentaremos cancelarla y comprobar que quedó cancelada. Si no podemos verificarlo, no borramos tus datos.</p>
                  </div>
                  <p className="mt-3 text-[9px] font-semibold text-[#A45F52]">La eliminación es permanente y no se puede deshacer. Descarga o guarda previamente cualquier información que necesites conservar.</p>
                </>
              )}

              {step === 6 && (
                <>
                  <div className="text-[12px] font-bold text-[#172B3A]">Tu enlace de reservas</div>
                  <div className="mt-3 rounded-xl border border-[#DDE7E2] bg-[#F5F7F4] p-3"><div className="break-all text-[10px] leading-5 text-[#294553]">{bookingUrl || 'Tu enlace aparecerá cuando el negocio esté configurado.'}</div><button type="button" onClick={() => void copyBookingUrl()} disabled={!bookingUrl} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#397D78] px-4 py-3 text-[10px] font-bold text-white disabled:opacity-40">{copied ? <Check size={14}/> : <Copy size={14}/>} {copied ? 'Enlace copiado' : 'Copiar enlace'}</button></div>
                  <p className="mt-3 text-[10px] leading-5 text-[#53666A]">Compártelo por WhatsApp, Instagram, Facebook o tu sitio web.</p>
                </>
              )}
            </section>

            {(step === 1 || step === 2) && <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#CFE2DA] bg-[#EAF3EF] p-3"><Sparkles size={15} className="mt-0.5 shrink-0 text-[#397D78]"/><p className="text-[10px] leading-5 text-[#365C55]"><strong>Consejo para {sectorLabel}:</strong> {tip}</p></div>}

            {step !== 1 && step !== 2 && (
              <button type="button" onClick={toggleComplete} className={'mt-3 flex w-full items-center gap-2 rounded-xl border px-3 py-3 text-left text-[10px] font-semibold transition ' + (completed.includes(step) ? 'border-[#397D78] bg-[#EAF3EF] text-[#286B58]' : 'border-[#DDE7E2] bg-white text-[#53666A] hover:bg-[#F7FAF8]')}>
                <span className={'grid h-5 w-5 shrink-0 place-items-center rounded-md border ' + (completed.includes(step) ? 'border-[#397D78] bg-[#397D78] text-white' : 'border-[#C9D5D0]')}>{completed.includes(step) && <Check size={12}/>}</span>
                <span className="min-w-0 flex-1">{completed.includes(step) ? 'Paso completado' : current.task}</span>
                <span className="shrink-0 text-[9px] text-[#718087]">{completedCount}/8</span>
              </button>
            )}

            <div className="mt-4 rounded-xl border border-[#DDE7E2] bg-white">
              <button type="button" onClick={() => setShowHelp(value => !value)} aria-expanded={showHelp} className="flex w-full items-center gap-2 px-3.5 py-3 text-left"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#DCEBE6] text-[#397D78]">?</span><span className="min-w-0 flex-1 text-[10px] font-bold text-[#294553]">¿Necesitas ayuda? Preguntas frecuentes</span><ChevronDown size={15} className={'shrink-0 text-[#397D78] transition-transform ' + (showHelp ? 'rotate-180' : '')}/></button>
              {showHelp && <div className="border-t border-[#E8EFEB] px-3 py-2">
                {faqs.map((faq,index) => <div key={faq.question} className="border-b border-[#EEF2EF] last:border-0"><button type="button" onClick={() => setActiveFaq(activeFaq === index ? null : index)} aria-expanded={activeFaq === index} className="flex w-full items-center gap-2 py-3 text-left"><span className="min-w-0 flex-1 text-[10px] font-semibold text-[#294553]">{faq.question}</span><ChevronDown size={13} className={'shrink-0 text-[#397D78] transition-transform ' + (activeFaq === index ? 'rotate-180' : '')}/></button>{activeFaq === index && <div className="pb-3"><p className="text-[10px] leading-5 text-[#53666A]">{faq.answer}</p>{faq.href && !required && <button type="button" onClick={() => { onClose(); router.push(faq.href); }} className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold text-[#397D78]">{faq.link}<ArrowRight size={12}/></button>}</div>}</div>)}
                <div className="mt-2 rounded-xl bg-[#172B3A] p-3"><div className="text-[10px] font-semibold text-white">¿Necesitas hablar con nosotros?</div><div className="mt-2 grid grid-cols-2 gap-2"><a href={whatsappUrl} target="_blank" rel="noreferrer" aria-label={'WhatsApp ' + WHATSAPP_CONTACT_DISPLAY} className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#A9D1C7] px-2 py-2.5 text-[9px] font-bold text-[#172B3A]"><MessageCircle size={13}/> WhatsApp</a><a href={CALL_CONTACT_HREF} aria-label={'Llamar al ' + CALL_CONTACT_DISPLAY} className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-2 py-2.5 text-[9px] font-bold text-white"><Phone size={13}/> Llamar</a></div><div className="mt-2 grid grid-cols-2 gap-2 text-center text-[8px] text-white/65"><span>{WHATSAPP_CONTACT_DISPLAY}</span><span>{CALL_CONTACT_DISPLAY}</span></div></div>
              </div>}
            </div>

            {step !== 6 && !required && <button type="button" onClick={goToAction} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#172B3A] px-4 py-3 text-[10px] font-bold text-white transition hover:bg-[#254657]">{current.button}<ArrowRight size={14}/></button>}
          </div>
        </main>

        <footer className="shrink-0 border-t border-[#DDE7E2] bg-white px-4 py-3 sm:px-6">
          <div className="mx-auto flex max-w-[560px] items-center justify-between gap-3">
            {required ? <span className="text-[9px] font-medium text-[#718087]">Completa la guía para continuar</span> : <button type="button" onClick={onClose} className="text-[10px] font-semibold text-[#718087]">Salir</button>}
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => changeStep(step - 1)} disabled={step === 0} aria-label="Paso anterior" className="grid h-10 w-10 place-items-center rounded-xl border border-[#DDE7E2] text-[#294553] disabled:opacity-35"><ArrowLeft size={15}/></button>
              <button type="button" onClick={goNext} disabled={!dataReady || (required && step === 1 && activeServices.length === 0) || (required && step === 2 && !hoursSaved)} className="inline-flex min-w-[132px] items-center justify-center gap-2 rounded-xl bg-[#397D78] px-4 py-3 text-[10px] font-bold text-white hover:bg-[#2d6b67] disabled:cursor-not-allowed disabled:opacity-45">{step < stepItems.length - 1 ? 'Siguiente' : 'Finalizar tutorial'}{step < stepItems.length - 1 ? <ArrowRight size={14}/> : <Check size={14}/>}</button>
            </div>
          </div>
        </footer>
      </section>
    </div>
  );
}
