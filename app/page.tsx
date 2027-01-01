import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Agenda online para negocios y profesionales',
  description: 'Organiza reservas, servicios y horarios de tu negocio con una agenda online. Comparte un enlace para que tus clientes soliciten horas. Comienza gratis.',
  alternates: { canonical: '/' },
  openGraph: {
    title: 'Agenda online para negocios y profesionales | FM Digital Growth',
    description: 'Organiza reservas, servicios y horarios desde un solo enlace. Comienza gratis con FM Digital Growth.',
    url: 'https://fmdigitalgrowth.cl/',
    type: 'website',
  },
};
import { ArrowUpRight, CalendarDays, Check, Clock3, MessageCircle, Phone, ShieldCheck, UsersRound, ListChecks, Scissors, Sparkles, HeartPulse, BriefcaseBusiness, Wrench, GraduationCap, Building2, House, UserRound } from 'lucide-react';
import { BrandLogo } from '@/components/brand-logo';
import { WhatsAppHelp } from '@/components/whatsapp-help';
import { ThemeSwitcher } from '@/components/theme-provider';
import { BookingExamples } from '@/components/booking-examples';
import { buildWhatsAppContactHref, CALL_CONTACT_DISPLAY, CALL_CONTACT_HREF, WHATSAPP_CONTACT_DISPLAY } from '@/lib/contact';

const benefits=[
 {icon:CalendarDays,title:'Tu agenda en orden',desc:'Visualiza las reservas del día y mantén tus atenciones organizadas en un solo lugar.'},
 {icon:Clock3,title:'Horarios bajo control',desc:'Configura tus horas de atención, servicios y disponibilidad según tu negocio.'},
 {icon:MessageCircle,title:'Un enlace para reservar',desc:'Comparte tu agenda pública para que tus clientes soliciten una hora sin coordinar todo por chat.'},
 {icon:UsersRound,title:'Historial de clientes',desc:'Consulta los datos y las reservas de tus clientes para tener mejor contexto al atender.'},
 {icon:ListChecks,title:'Servicios claros',desc:'Identifica qué servicio reservó cada cliente y evita confusiones al confirmar o recordar su hora.'},
 {icon:ShieldCheck,title:'Tu espacio de trabajo',desc:'Administra la información de tu negocio desde tu propia cuenta.'}
];
const faqs=[
 {q:'¿Qué incluye el plan Free?',a:'Comienzas con Free desde el primer día: hasta 50 reservas nuevas al mes, 3 servicios activos y 1 profesional. Amplía a Premium cuando necesites más capacidad.'},
 {q:'¿Cuándo necesito Premium?',a:'Cuando necesites más de 3 servicios, más de 1 profesional o superar 50 reservas nuevas al mes, puedes contratar Premium por $7.990 CLP al mes. Conservas tus datos al cambiar de plan.'},
 {q:'¿Cuándo se cobra Premium?',a:'Solo cuando decides contratar Premium y autorizas la suscripción en Mercado Pago. Desde entonces, el cobro de $7.990 CLP se renueva automáticamente cada mes hasta que canceles la suscripción.'},
 {q:'¿Mis clientes necesitan instalar una aplicación?',a:'No. Puedes compartir el enlace público de reservas para que lo abran desde el navegador de su teléfono o computador.'},
 {q:'¿Cómo me entero de las nuevas solicitudes?',a:'Cada solicitud queda registrada en tu agenda con el nombre, teléfono, servicio, fecha y hora. Desde tu panel puedes revisar los datos y gestionar la confirmación. La notificación automática al WhatsApp del negocio todavía requiere completar la conexión con WhatsApp Business.'},
 {q:'¿Y si necesito ayuda para configurarlo?',a:'Puedes escribirnos por WhatsApp. La configuración online la realizas tú, con orientación si la necesitas; la implementación presencial se coordina aparte.'}
];
export default function Home(){
 return <main className="min-h-screen overflow-hidden bg-[#F5F7F4]">
 <nav className="mx-auto flex max-w-[1200px] flex-col gap-3 px-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-2 sm:px-6 sm:py-5"><Link href="/"><BrandLogo responsive className="h-auto w-[205px] sm:w-[220px] lg:w-[245px]" /></Link><div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto sm:gap-3"><ThemeSwitcher/><Link href="/login" className="inline-flex whitespace-nowrap rounded-full px-2 py-2 text-[11px] font-semibold text-[#294553] sm:px-3 sm:text-[12px]">Iniciar sesión</Link><Link href="/registro" className="btn-primary whitespace-nowrap px-3 py-2.5 text-[10px] sm:px-4 sm:text-[12px]">Probar gratis <ArrowUpRight size={14}/></Link></div></nav>
 <section className="hero-glow mx-auto grid max-w-[1200px] items-start gap-9 px-4 pb-12 pt-8 sm:gap-12 sm:px-6 sm:pb-16 sm:pt-10 lg:grid-cols-[1fr_.9fr] lg:gap-16 lg:pb-24 lg:pt-14"><span aria-hidden="true" className="shooting-star star-one"/><span aria-hidden="true" className="shooting-star star-two"/><span aria-hidden="true" className="shooting-star star-three"/><span aria-hidden="true" className="shooting-star star-four"/><div className="hero-copy relative z-10"><div className="eyebrow mb-5 flex items-center gap-2"><span className="h-px w-7 bg-[#397D78]"/> Agenda online para emprendedores y profesionales</div><h1 className="max-w-[660px] text-[clamp(2rem,7.6vw,2.6rem)] font-semibold leading-[1.06] tracking-[-.06em] text-[#172B3A] sm:text-[58px] md:text-[68px]">¿Todavía coordinas cada reserva mensaje por mensaje?<br/><span className="text-[#397D78]">Haz que tus clientes soliciten una hora desde un solo enlace.</span></h1><p className="mt-6 max-w-[510px] text-[15px] leading-7 text-[#718087]">Comparte tu agenda online: tus clientes eligen el servicio, la fecha y la hora; cada solicitud queda organizada en tu panel para que puedas revisarla y gestionarla. Menos conversaciones repetidas. Más tiempo para atender y hacer crecer tu negocio.</p><div className="mt-5">
 <div className="mb-2.5 text-[11px] font-semibold text-[#294553]">Elige el tipo de negocio que mejor te representa:</div>
 <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
  <div className="flex min-w-0 items-center gap-2 rounded-xl border border-[#D7E5DF] bg-white/85 px-2.5 py-2 text-[10px] font-medium text-[#294553] sm:text-[11px]"><Scissors size={14} className="shrink-0 text-[#397D78]"/> <span>Barbería / Peluquería</span></div>
  <div className="flex min-w-0 items-center gap-2 rounded-xl border border-[#D7E5DF] bg-white/85 px-2.5 py-2 text-[10px] font-medium text-[#294553] sm:text-[11px]"><Sparkles size={14} className="shrink-0 text-[#397D78]"/> <span>Belleza / Estética</span></div>
  <div className="flex min-w-0 items-center gap-2 rounded-xl border border-[#D7E5DF] bg-white/85 px-2.5 py-2 text-[10px] font-medium text-[#294553] sm:text-[11px]"><HeartPulse size={14} className="shrink-0 text-[#397D78]"/> <span>Salud / Atención clínica</span></div>
  <div className="flex min-w-0 items-center gap-2 rounded-xl border border-[#D7E5DF] bg-white/85 px-2.5 py-2 text-[10px] font-medium text-[#294553] sm:text-[11px]"><BriefcaseBusiness size={14} className="shrink-0 text-[#397D78]"/> <span>Servicios profesionales</span></div>
  <div className="flex min-w-0 items-center gap-2 rounded-xl border border-[#D7E5DF] bg-white/85 px-2.5 py-2 text-[10px] font-medium text-[#294553] sm:text-[11px]"><Wrench size={14} className="shrink-0 text-[#397D78]"/> <span>Servicios técnicos</span></div>
  <div className="flex min-w-0 items-center gap-2 rounded-xl border border-[#D7E5DF] bg-white/85 px-2.5 py-2 text-[10px] font-medium text-[#294553] sm:text-[11px]"><GraduationCap size={14} className="shrink-0 text-[#397D78]"/> <span>Educación / Capacitación</span></div>
  <div className="flex min-w-0 items-center gap-2 rounded-xl border border-[#D7E5DF] bg-white/85 px-2.5 py-2 text-[10px] font-medium text-[#294553] sm:text-[11px]"><Building2 size={14} className="shrink-0 text-[#397D78]"/> <span>Empresa / Institución / Equipo</span></div>
  <div className="flex min-w-0 items-center gap-2 rounded-xl border border-[#D7E5DF] bg-white/85 px-2.5 py-2 text-[10px] font-medium text-[#294553] sm:text-[11px]"><House size={14} className="shrink-0 text-[#397D78]"/> <span>Atención a domicilio</span></div>
  <div className="flex min-w-0 items-center gap-2 rounded-xl border border-[#D7E5DF] bg-white/85 px-2.5 py-2 text-[10px] font-medium text-[#294553] sm:text-[11px]"><UserRound size={14} className="shrink-0 text-[#397D78]"/> <span>Profesional independiente</span></div>
 </div>
</div><div className="mt-7 flex flex-col gap-2.5 min-[420px]:flex-row min-[420px]:flex-wrap sm:mt-8"><Link href="/registro" className="btn-primary hero-cta w-full px-5 py-3.5 min-[420px]:w-auto">Empieza gratis con Free <ArrowUpRight size={16}/></Link><Link href="/demo" className="btn-secondary hero-demo-cta w-full px-5 py-3.5 min-[420px]:w-auto">Ver cómo funciona</Link></div><div className="mt-6 rounded-2xl border border-[#D7E5DF] bg-white/85 px-4 py-3.5 shadow-sm"><div className="text-[11px] font-semibold text-[#172B3A]">No sigas postergando el orden de tu agenda</div><div className="mt-1 text-[14px] font-bold text-[#397D78]">Plan Free desde el primer día</div><div className="mt-1 text-[11px] leading-5 text-[#718087]">Comienza con las funciones esenciales de tu agenda sin pagar. Cuando necesites más capacidad, contrata Premium por $7.990 CLP al mes.</div></div><div className="mt-6 flex flex-wrap gap-x-5 gap-y-3 text-[11px] text-[#718087]"><span className="flex items-center gap-2"><Check size={14} className="text-[#397D78]"/> Configura en pocos pasos</span><span className="flex items-center gap-2"><Check size={14} className="text-[#397D78]"/> Solicitudes en un solo lugar</span><span className="flex items-center gap-2"><Check size={14} className="text-[#397D78]"/> Comparte tu enlace donde quieras</span></div></div>
 <div className="hero-visual relative z-10 mx-auto w-full max-w-[520px] lg:mt-8 xl:mt-8"><div className="panel relative p-3.5 sm:p-5 md:p-7"><div className="flex items-center justify-between border-b border-[#E2E9E5] pb-5"><div><div className="text-[13px] font-semibold">Vista de agenda</div><div className="mt-1 text-[10px] text-[#718087]">Tu día, de un vistazo</div></div><span className="rounded-full bg-[#DCEBE6] px-3 py-2 text-[10px] font-medium text-[#397D78]">Hoy</span></div><div className="grid grid-cols-3 gap-2.5 py-5">{[['06','Reservas'],['04','Confirmadas'],['02','Pendientes']].map(([n,l])=><div key={l} className="rounded-2xl bg-[#F5F7F4] p-3"><div className="text-[25px] font-semibold">{n}</div><div className="mt-1 text-[9px] text-[#718087]">{l}</div></div>)}</div><div className="space-y-2.5">{[['09:30','Matías González','Corte clásico','Confirmada'],['10:30','Camila Rojas','Corte + barba','Confirmada'],['12:00','Javiera Soto','Perfilado','Pendiente'],['14:30','Tomás Pérez','Corte clásico','Confirmada']].map(a=><div key={a[0]} className="flex items-center gap-3 rounded-2xl border border-[#E2E9E5] bg-white px-3.5 py-3"><div className="text-[11px] font-semibold tabular-nums">{a[0]}</div><div className="h-8 w-px bg-[#397D78]"/><div className="min-w-0 flex-1"><div className="text-[11px] font-semibold">{a[1]}</div><div className="mt-1 text-[9px] text-[#718087]">{a[2]}</div></div><span className={`status ${a[3]==='Confirmada'?'status-confirmed':'status-pending'}`}>{a[3]}</span></div>)}</div><div className="mt-5 flex items-center justify-between rounded-xl bg-[#172B3A] px-4 py-3 text-white"><div className="flex items-center gap-2 text-[10px]"><MessageCircle size={14} className="text-[#A9D1C7]"/> Comparte tu enlace de reservas</div><ArrowUpRight size={15} className="text-[#A9D1C7]"/></div></div></div></section>

 <section className="border-y border-[#E2E9E5] bg-white/75"><div className="mx-auto max-w-[1200px] px-5 py-14 sm:px-6 sm:py-16"><div className="mx-auto max-w-2xl text-center"><div className="eyebrow">El costo de seguir coordinando a mano</div><h2 className="mt-3 text-[30px] font-semibold tracking-[-.05em] sm:text-[36px]">Cada reserva no debería convertirse en otra cadena de mensajes.</h2><p className="mt-4 text-[13px] leading-6 text-[#718087]">Cada día que coordinas una hora manualmente, repites mensajes que podrían resolverse con un enlace. Empieza con Free: configura tu agenda y comparte tu enlace para gestionar reservas desde hoy.</p></div><div className="mt-9 grid gap-4 md:grid-cols-3"><article className="rounded-2xl border border-[#E2E9E5] bg-white p-5"><div className="text-[11px] font-bold text-[#397D78]">01 · MENOS IDAS Y VUELTAS</div><h3 className="mt-3 text-[15px] font-semibold text-[#172B3A]">Evita repetir la misma conversación.</h3><p className="mt-2 text-[12px] leading-6 text-[#718087]">Tus clientes consultan tus servicios y solicitan una hora desde tu enlace. Tú revisas cada solicitud en tu agenda.</p></article><article className="rounded-2xl border border-[#E2E9E5] bg-white p-5"><div className="text-[11px] font-bold text-[#397D78]">02 · TÚ MANTIENES EL CONTROL</div><h3 className="mt-3 text-[15px] font-semibold text-[#172B3A]">Tú decides qué reservas confirmar.</h3><p className="mt-2 text-[12px] leading-6 text-[#718087]">Revisa el nombre del cliente, el servicio, la fecha y la hora. Confirma, edita o cancela desde tu espacio de trabajo.</p></article><article className="rounded-2xl border border-[#E2E9E5] bg-white p-5"><div className="text-[11px] font-bold text-[#397D78]">03 · MÁS TIEMPO PARA ATENDER</div><h3 className="mt-3 text-[15px] font-semibold text-[#172B3A]">Dedica menos tiempo a coordinar.</h3><p className="mt-2 text-[12px] leading-6 text-[#718087]">Comparte tu agenda y reduce los mensajes repetidos para concentrarte en las personas que estás atendiendo.</p></article></div><p className="mt-8 text-center text-[14px] font-semibold text-[#397D78]">No necesitas más herramientas que aprender. Necesitas una agenda que te ayude a trabajar con más orden desde hoy.</p></div></section>
 <section className="mx-auto max-w-[1200px] px-5 py-16 sm:px-6"><div className="grid gap-8 lg:grid-cols-[.9fr_1.1fr] lg:items-center"><div><div className="eyebrow">Empieza hoy, compruébalo con tu negocio</div><h2 className="mt-3 text-[32px] font-semibold tracking-[-.05em]">Comprueba desde hoy si tu agenda puede trabajar mejor contigo.</h2><p className="mt-3 text-[13px] leading-6 text-[#718087]">No esperes a que se acumulen los mensajes o se te crucen los horarios. Configura tus servicios, comparte tu enlace y utiliza FM Digital Growth con tus propios clientes desde hoy, comenzando con Free.</p><Link href="/registro" className="btn-primary mt-6 inline-flex px-5 py-3">Quiero empezar hoy <ArrowUpRight size={15}/></Link><p className="mt-3 text-[10px] leading-5 text-[#718087]">Tu cuenta comienza en Free sin cobro. Premium cuesta $7.990 CLP al mes y se activa cuando eliges contratarlo y Mercado Pago confirma el pago.</p></div><div className="grid gap-3"><article className="flex gap-4 rounded-2xl border border-[#DDE7E2] bg-white p-5"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#DCEBE6] text-sm font-bold text-[#397D78]">01</span><div><h3 className="text-[13px] font-semibold text-[#172B3A]">Configura tus servicios y horarios</h3><p className="mt-1 text-[11px] leading-5 text-[#718087]">Agrega lo que ofreces, cuánto dura cada atención y cuándo estás disponible.</p></div></article><article className="flex gap-4 rounded-2xl border border-[#DDE7E2] bg-white p-5"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#DCEBE6] text-sm font-bold text-[#397D78]">02</span><div><h3 className="text-[13px] font-semibold text-[#172B3A]">Comparte tu enlace de reservas</h3><p className="mt-1 text-[11px] leading-5 text-[#718087]">Publícalo en tus redes sociales o envíalo directamente a tus clientes por WhatsApp.</p></div></article><article className="flex gap-4 rounded-2xl border border-[#DDE7E2] bg-white p-5"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#DCEBE6] text-sm font-bold text-[#397D78]">03</span><div><h3 className="text-[13px] font-semibold text-[#172B3A]">Recibe y administra solicitudes</h3><p className="mt-1 text-[11px] leading-5 text-[#718087]">Revisa quién solicitó la hora, qué servicio eligió y cuándo quiere asistir. Confirma desde tu agenda.</p></div></article></div></div></section>
 <section className="border-y border-[#E2E9E5] bg-white/80"><div className="mx-auto max-w-[1200px] px-5 py-14 sm:px-6"><div className="mx-auto max-w-2xl text-center"><div className="eyebrow">Así se ve una solicitud</div><h2 className="mt-3 text-[30px] font-semibold tracking-[-.05em]">Una agenda para el ritmo real de tu negocio.</h2><p className="mt-3 text-[13px] leading-6 text-[#718087]">Cada negocio configura sus propios servicios y horarios. Mira cómo podría verse una solicitud según el rubro.</p></div><BookingExamples /></div></section>
 <section id="beneficios" className="border-y border-[#E2E9E5] bg-white/80"><div className="mx-auto max-w-[1200px] px-5 py-16 sm:px-6"><div className="max-w-xl"><div className="eyebrow">Lo que obtienes</div><h2 className="mt-3 text-[32px] font-semibold tracking-[-.05em]">Ordena tus reservas. Recupera tiempo para tu negocio.</h2><p className="mt-3 text-[13px] leading-6 text-[#718087]">Ten tus servicios, horarios y solicitudes en un solo lugar. Menos tiempo buscando conversaciones; más claridad para organizar tu día.</p></div><div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{benefits.map(({icon:Icon,title,desc})=><article key={title} className="feature-card rounded-2xl border border-[#E2E9E5] bg-white p-6"><div className="grid h-11 w-11 place-items-center rounded-xl bg-[#DCEBE6] text-[#397D78]"><Icon size={19}/></div><h3 className="mt-5 text-[14px] font-semibold">{title}</h3><p className="mt-2 text-[12px] leading-6 text-[#718087]">{desc}</p></article>)}</div></div></section>
 <section id="proposito" className="border-y border-[#E2E9E5] bg-[#F5F7F4]">
  <div className="mx-auto max-w-[1200px] px-5 py-16 sm:px-6 sm:py-20">
    <div className="grid gap-8 lg:grid-cols-[.9fr_1.1fr] lg:items-center lg:gap-14">
      <div>
        <div className="eyebrow">Tu tiempo también es parte de tu negocio</div>
        <h2 className="mt-3 text-[32px] font-semibold tracking-[-.05em] text-[#172B3A] sm:text-[40px]">
          Tu tiempo vale demasiado como para perderlo coordinando cada hora.
        </h2>
        <p className="mt-4 text-[14px] leading-7 text-[#718087]">
          Detrás de cada reserva hay una persona que quiere atenderse y un tiempo que necesitas organizar. Creamos FM Digital Growth para que coordinar una cita no te robe tiempo de atender, mejorar tu servicio y hacer avanzar tu negocio. Tus clientes solicitan una hora desde un enlace; tú mantienes las reservas ordenadas en un solo lugar.
        </p>
        <p className="mt-4 text-[13px] font-semibold leading-6 text-[#397D78]">
          No necesitas esperar a tener un negocio más grande para empezar a trabajar con más orden.
        </p>
      </div>

      <div className="rounded-[24px] bg-[#172B3A] p-6 text-white sm:p-8">
        <div className="text-[10px] font-bold uppercase tracking-[.18em] text-[#A9D1C7]">Nuestro compromiso contigo</div>
        <h3 className="mt-3 text-[23px] font-semibold leading-tight tracking-[-.035em] sm:text-[28px]">
          Queremos que puedas organizarte mejor desde hoy, con una herramienta clara y útil.
        </h3>
        <p className="mt-4 text-[12px] leading-6 text-white/70">
          Sin promesas infladas ni funciones que no estén disponibles: te mostramos con claridad qué puedes hacer y trabajamos para mejorar a partir de las necesidades reales de quienes usan la agenda.
        </p>
        <div className="mt-7 space-y-5">
          <div className="flex items-start gap-3">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/10 text-[#A9D1C7]"><CalendarDays size={17}/></div>
            <div>
              <div className="text-[13px] font-semibold">Empieza con lo que necesitas</div>
              <p className="mt-1 text-[11px] leading-5 text-white/65">Configura servicios y horarios, comparte tu enlace y revisa las solicitudes desde tu agenda.</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/10 text-[#A9D1C7]"><ShieldCheck size={17}/></div>
            <div>
              <div className="text-[13px] font-semibold">Sabe qué estás contratando</div>
              <p className="mt-1 text-[11px] leading-5 text-white/65">Precios, condiciones y funciones explicados con claridad. Sin sorpresas ni promesas que todavía no podemos cumplir.</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/10 text-[#A9D1C7]"><UsersRound size={17}/></div>
            <div>
              <div className="text-[13px] font-semibold">Mejoras que parten de ti</div>
              <p className="mt-1 text-[11px] leading-5 text-white/65">Escuchamos a quienes usan el producto y priorizamos cambios que resuelvan problemas concretos.</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/10 text-[#A9D1C7]"><MessageCircle size={17}/></div>
            <div>
              <div className="text-[13px] font-semibold">Personas detrás de la herramienta</div>
              <p className="mt-1 text-[11px] leading-5 text-white/65">Tienes un canal directo para consultar y recibir orientación cuando lo necesites.</p>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div className="mt-8 rounded-2xl border border-[#D7E5DF] bg-white px-5 py-5 text-center sm:px-8">
      <p className="text-[15px] font-semibold leading-7 tracking-[-.015em] text-[#172B3A] sm:text-[18px]">
        Tu próximo cliente puede reservar con un enlace, sin que tengas que interrumpir lo que estás haciendo para responder otro mensaje.
      </p>
      <p className="mt-2 text-[11px] leading-5 text-[#718087]">
        Empieza hoy a ordenar tus reservas con Free. Contrata Premium cuando necesites más capacidad.
      </p>
    </div>
  </div>
</section>
<section className="mx-auto max-w-[1200px] px-5 py-16 sm:px-6"><div className="grid gap-8 md:grid-cols-2 md:items-center"><div><div className="eyebrow">No esperes a que el desorden crezca</div><h2 className="mt-3 text-[31px] font-semibold tracking-[-.05em]">Da el primer paso: organiza tu agenda desde hoy.</h2><p className="mt-3 text-[13px] leading-6 text-[#718087]">No necesitas cambiar todo de golpe. Añade tus servicios, define tus horarios y comparte tu enlace. Puedes empezar hoy y ajustar tu agenda mientras la utilizas.</p></div><div className="grid gap-3">{[['01','Crea tu espacio','Registra el nombre y la actividad de tu negocio.'],['02','Configura tu agenda','Añade servicios, horarios y disponibilidad.'],['03','Comparte y gestiona','Comparte el enlace en Instagram, Facebook o WhatsApp. Cada solicitud queda registrada con los datos del cliente y el servicio elegido.']].map(([n,t,d])=><div key={n} className="flex gap-4 rounded-2xl border border-[#DDE7E2] bg-white p-4"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#172B3A] text-xs font-bold text-[#A9D1C7]">{n}</span><div><h3 className="text-[13px] font-semibold">{t}</h3><p className="mt-1 text-[11px] leading-5 text-[#718087]">{d}</p></div></div>)}</div></div></section>
 <section id="precio" className="mx-5 rounded-[28px] bg-[#172B3A] px-5 py-12 text-white sm:mx-auto sm:max-w-[1200px] sm:px-10 sm:py-14">
  <div className="mx-auto max-w-3xl text-center">
   <div className="text-[10px] font-bold uppercase tracking-[.18em] text-[#A9D1C7]">Empieza gratis. Crece cuando lo necesites.</div>
   <h2 className="mt-3 text-[31px] font-semibold tracking-[-.04em] sm:text-[38px]">Una agenda útil para empezar. Más capacidad para crecer.</h2>
   <p className="mt-3 text-[13px] leading-6 text-white/65">Todas las cuentas comienzan en Free. Pasa a Premium por $7.990 CLP al mes cuando necesites más capacidad, sin perder tus datos ni tus reservas.</p>
  </div>
  <div className="mt-9 grid gap-4 lg:grid-cols-2">
   <article className="rounded-2xl border border-white/15 bg-white/[.06] p-5 sm:p-7">
    <div className="text-[10px] font-bold uppercase tracking-[.16em] text-[#A9D1C7]">Plan permanente</div>
    <h3 className="mt-2 text-[23px] font-semibold">Free</h3>
    <div className="mt-2 text-[32px] font-semibold">$0 <span className="text-[12px] font-medium text-white/60">/ siempre</span></div>
    <p className="mt-2 text-[12px] leading-6 text-white/65">Organiza tus primeras reservas y mantén tu agenda funcionando sin pagar una mensualidad.</p>
    <ul className="mt-5 space-y-3 text-[12px] text-white/85">
     <li className="flex gap-2"><Check size={15} className="shrink-0 text-[#A9D1C7]"/> Hasta 50 reservas nuevas al mes</li>
     <li className="flex gap-2"><Check size={15} className="shrink-0 text-[#A9D1C7]"/> Hasta 3 servicios activos</li>
     <li className="flex gap-2"><Check size={15} className="shrink-0 text-[#A9D1C7]"/> 1 profesional con su agenda</li>
     <li className="flex gap-2"><Check size={15} className="shrink-0 text-[#A9D1C7]"/> Agenda, horarios, bloqueos y gestión de solicitudes</li>
     <li className="flex gap-2"><Check size={15} className="shrink-0 text-[#A9D1C7]"/> Página pública con marca FM Digital Growth</li>
    </ul>
    <Link href="/registro" className="btn-secondary mt-7 w-full justify-center border-white/25 bg-white text-[#172B3A]">Crear cuenta gratis <ArrowUpRight size={15}/></Link>
   </article>
   <article className="rounded-2xl border border-[#A9D1C7]/60 bg-[#DCEBE6] p-5 text-[#172B3A] sm:p-7">
    <div className="text-[10px] font-bold uppercase tracking-[.16em] text-[#397D78]">Para negocios que crecen</div>
    <h3 className="mt-2 text-[23px] font-semibold">Premium</h3>
    <div className="mt-2 text-[32px] font-semibold">$7.990 <span className="text-[12px] font-medium text-[#718087]">CLP / mes</span></div>
    <p className="mt-2 text-[12px] leading-6 text-[#53666B]">Más capacidad para administrar un equipo y mostrar tu negocio con su propia identidad.</p>
    <ul className="mt-5 space-y-3 text-[12px] text-[#294553]">
     <li className="flex gap-2"><Check size={15} className="shrink-0 text-[#397D78]"/> Reservas y servicios sin límite</li>
     <li className="flex gap-2"><Check size={15} className="shrink-0 text-[#397D78]"/> Varios profesionales con agendas independientes</li>
     <li className="flex gap-2"><Check size={15} className="shrink-0 text-[#397D78]"/> Horarios y bloqueos propios para cada profesional</li>
     <li className="flex gap-2"><Check size={15} className="shrink-0 text-[#397D78]"/> Página pública sin la marca FM Digital Growth</li>
     <li className="flex gap-2"><Check size={15} className="shrink-0 text-[#397D78]"/> Todas las funciones del plan Free</li>
    </ul>
    <Link href="/registro" className="btn-primary mt-7 w-full justify-center">Elegir Premium <ArrowUpRight size={15}/></Link>
   </article>
  </div>
  <p className="mx-auto mt-6 max-w-3xl text-center text-[11px] leading-5 text-white/60">No se cobra al crear tu cuenta. Premium se activa cuando eliges contratarlo y Mercado Pago confirma el pago. Desde entonces, la mensualidad de $7.990 CLP se renueva automáticamente hasta que canceles la suscripción.</p>
 </section>
 <section id="preguntas" className="mx-auto max-w-[900px] px-5 py-16 sm:px-6"><div className="text-center"><div className="eyebrow">Preguntas frecuentes</div><h2 className="mt-3 text-[31px] font-semibold tracking-[-.05em]">Antes de comenzar, aclaremos tus dudas.</h2></div><div className="mt-8 space-y-3">{faqs.map(({q,a})=><details key={q} className="faq-item rounded-2xl border border-[#DDE7E2] bg-white px-5 py-4"><summary className="cursor-pointer list-none pr-5 text-[13px] font-semibold">{q}</summary><p className="mt-3 text-[12px] leading-6 text-[#718087]">{a}</p></details>)}</div></section>
 <footer className="border-t border-[#E2E9E5] bg-white px-6 py-7 text-center text-[10px] text-[#718087]">© 2026 FM Digital · FM Digital Growth · Agenda online simple para tu negocio<div className="mt-3 flex flex-wrap items-center justify-center gap-4"><Link href="/terminos" className="font-semibold hover:text-[#397D78]">Términos</Link><Link href="/privacidad" className="font-semibold hover:text-[#397D78]">Privacidad</Link><Link href="/acuerdo-tratamiento" className="font-semibold hover:text-[#397D78]">Tratamiento de datos</Link><a href={buildWhatsAppContactHref('Hola, tengo una consulta sobre FM Digital Growth.')} target="_blank" rel="noreferrer" aria-label={'WhatsApp ' + WHATSAPP_CONTACT_DISPLAY} className="inline-flex items-center gap-1.5 font-semibold text-[#397D78]"><MessageCircle size={13}/> WhatsApp · {WHATSAPP_CONTACT_DISPLAY}</a><a href={CALL_CONTACT_HREF} className="inline-flex items-center gap-1.5 font-semibold text-[#172B3A]"><Phone size={13}/> Llamar · {CALL_CONTACT_DISPLAY}</a></div></footer><WhatsAppHelp hideOnMobile/></main>
}