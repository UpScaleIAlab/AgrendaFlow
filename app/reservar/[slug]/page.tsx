'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { localDate, money } from '@/components/agenda-provider';
import { CalendarDays, CheckCircle2, ArrowLeft } from 'lucide-react';
import { BrandLogo } from '@/components/brand-logo';
import { ThemeSwitcher } from '@/components/theme-provider';

type PublicService={id:string;name:string;duration:number;price:number};
type PublicHour={weekday:number;enabled:boolean;opens_at:string;closes_at:string};
type BusySlot={starts_at:string;ends_at:string};
type WeeklyBusySlot={weekdays:number[];starts_at:string;ends_at:string};
type PublicProfessional={id:string;name:string;hours:PublicHour[];busy:BusySlot[];weekly_busy?:WeeklyBusySlot[]};
type PublicBookingData={business:{name:string;phone:string;slug:string;timezone:string;sector:string;require_customer_rut?:boolean;privacy_policy_url?:string|null;logo_url?:string|null;show_branding?:boolean;plan?:'free'|'premium'};services:PublicService[];professionals?:PublicProfessional[];hours:PublicHour[];busy:BusySlot[];weekly_busy?:WeeklyBusySlot[];booking_limit_reached?:boolean;booking_count?:number;booking_limit?:number|null};
const mins=(t:string)=>{const [h,m]=t.split(':').map(Number);return h*60+m};
const fmt=(n:number)=>`${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;

export default function BookingPage(){
 const params=useParams<{slug:string}>();
 const [publicData,setPublicData]=useState<PublicBookingData|null>(null);
 const [loading,setLoading]=useState(true);
 const [serviceId,setServiceId]=useState('');
 const [professionalId,setProfessionalId]=useState('');
 const [date,setDate]=useState(localDate(new Date()));
 const [time,setTime]=useState('');
 const [name,setName]=useState('');
 const [phone,setPhone]=useState('');
 const [rut,setRut]=useState('');
 const [notes,setNotes]=useState('');
 const [privacyConsent,setPrivacyConsent]=useState(false);
 const [sensitiveDataConsent,setSensitiveDataConsent]=useState(false);
 const [error,setError]=useState('');
 const [done,setDone]=useState(false);
 const [submitting,setSubmitting]=useState(false);
 const service=publicData?.services.find(s=>s.id===serviceId);
 const professionals=publicData?.professionals||[];
 const selectedProfessional=professionals.find(p=>p.id===professionalId)||professionals[0];

 const loadAvailability=useCallback(async()=>{
  if(!params.slug)return;
  const supabase=createClient();
  const {data,error}=await supabase.rpc('get_public_booking_data',{p_slug:params.slug});
  if(error){console.error('No se pudo consultar disponibilidad',error);setError('No pudimos consultar la agenda: '+error.message);setPublicData(null);}
  else if(data)setPublicData(data as PublicBookingData);
  else setPublicData(null);
  setLoading(false);
 },[params.slug]);

 useEffect(()=>{
  if(!publicData?.professionals?.length)return;
  if(!professionalId||!publicData.professionals.some(p=>p.id===professionalId))setProfessionalId(publicData.professionals[0].id);
 },[publicData,professionalId]);
 useEffect(()=>{
  const timer=window.setTimeout(()=>{void loadAvailability()},0);
  return()=>window.clearTimeout(timer);
 },[loadAvailability]);
 useEffect(()=>{
  const timer=window.setInterval(()=>void loadAvailability(),10000);
  return()=>window.clearInterval(timer);
 },[loadAvailability]);
 const currentHours=selectedProfessional?.hours||publicData?.hours||[];
 const currentBusy=selectedProfessional?.busy||publicData?.busy||[];
 const currentWeeklyBusy=selectedProfessional?.weekly_busy||publicData?.weekly_busy||[];
 const hours=currentHours.find(h=>h.weekday===new Date(`${date}T12:00:00`).getDay());
 const slots=useMemo(()=>{
  if(!service||!hours?.enabled||!publicData)return[];
  const out:string[]=[];
  const open=mins(hours.opens_at),close=mins(hours.closes_at);
  for(let t=open;t+service.duration<=close;t+=30){
   const startDate=new Date(`${date}T${fmt(t)}:00`);
   const endDate=new Date(startDate.getTime()+service.duration*60000);
   const busy=currentBusy.some(b=>startDate<new Date(b.ends_at)&&endDate>new Date(b.starts_at))||currentWeeklyBusy.some(b=>b.weekdays.includes(startDate.getDay())&&t<b.ends_at.slice(0,5).split(':').map(Number).reduce((h,m)=>h*60+m,0)&&t+service.duration>b.starts_at.slice(0,5).split(':').map(Number).reduce((h,m)=>h*60+m,0));
   const past=startDate<=new Date();
   if(!busy&&!past)out.push(fmt(t));
  }
  return out;
 },[service,hours,publicData,date,currentBusy,currentWeeklyBusy]);

 const submit=async()=>{
  if(!publicData){setError('No se pudo cargar la información del negocio. Actualiza la página e inténtalo nuevamente.');return}
  if(publicData.booking_limit_reached){setError('Este negocio alcanzó el límite mensual del plan Free y no puede recibir más solicitudes por ahora.');return}
  if(!service||!time||!name.trim()||!phone.trim()||(publicData.business.sector==='health'&&publicData.business.require_customer_rut===true&&!rut.trim())||!privacyConsent||(publicData.business.sector==='health'&&!sensitiveDataConsent)){setError('Completa tus datos, selecciona una hora y acepta los avisos de privacidad correspondientes.');return}
  setError('');setSubmitting(true);
  try{
   const startsAt=new Date(`${date}T${time}:00`).toISOString();
   const supabase=createClient();
   const {data:bookingResult,error:bookingError}=await supabase.rpc('create_public_appointment_with_notification_token',{
    p_slug:params.slug,
    p_service_id:service.id,
    p_professional_id:selectedProfessional?.id||professionalId,
    p_starts_at:startsAt,
    p_full_name:name.trim(),
    p_phone:phone.trim(),
    p_rut:publicData.business.sector==='health'&&rut.trim()?rut.trim():null,
    p_notes:publicData.business.sector==='health'?null:(notes.trim()||null),
    p_privacy_consent:privacyConsent,
    p_sensitive_data_consent:publicData.business.sector==='health'?sensitiveDataConsent:false
   });
   const bookingPayload = bookingResult as {appointment_id?:string;notification_token?:string}|null;
   const appointmentId = bookingPayload?.appointment_id;
   const notificationToken = bookingPayload?.notification_token;
   if(bookingError){
    await loadAvailability();
    setError(bookingError.message.toLowerCase().includes('ocupado')?'Alguien acaba de reservar esa hora. Selecciona otra disponible.':bookingError.message);
    setTime('');
    return;
   }
   // The booking is already saved. WhatsApp is an optional best-effort notification:
   // external provider failures must never undo or block the customer's reservation.
   if (appointmentId && notificationToken) {
    // Push is attempted before WhatsApp because a successful WhatsApp delivery may clear the shared one-time token.
    try {
     const pushResponse = await fetch('/api/notifications/push/booking', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ appointmentId, notificationToken }),
      signal: AbortSignal.timeout(15000),
     });
     const pushResult = await pushResponse.json().catch(() => ({}));
     if (!pushResponse.ok || pushResult.sent !== true) {
      // The appointment is already saved; keep this as an observable delivery
      // failure without presenting it as a booking failure to the customer.
      console.warn('El aviso push no llegó a completarse:', {
       status: pushResponse.status,
       reason: pushResult.reason || pushResult.error || 'not_sent',
      });
     }
    } catch (pushError) {
     console.warn('No se pudo confirmar el envío del aviso push. La reserva quedó guardada.', pushError);
    }

    // Retry transient provider/server failures while this booking page remains
    // open. The API and database enforce the retry window and maximum attempts.
    void (async()=>{
     const delays = [0, 65_000, 5 * 60_000];
     for (const delay of delays) {
      if (delay) await new Promise(resolve=>window.setTimeout(resolve,delay));
      try {
       const response = await fetch('/api/notifications/whatsapp/booking', {
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({appointmentId,notificationToken})
       });
       const result = await response.json().catch(()=>({}));
       if (response.status === 202 && result.reason === 'already_claimed_or_not_retryable') {
        console.warn('El aviso WhatsApp está en procesamiento; se comprobará nuevamente más adelante.');
        continue;
       }
       if (response.ok || ![500,502,503,504].includes(response.status)) return;
       console.warn('Aviso WhatsApp pendiente de reintento:', result.reason || response.status);
      } catch (notificationError) {
       console.warn('No se pudo confirmar el aviso WhatsApp; se intentará nuevamente.',notificationError);
      }
     }
    })();
   }
   await loadAvailability();
   setDone(true);
  }catch(e){setError(e instanceof Error?e.message:'No se pudo enviar la reserva.');}
  finally{setSubmitting(false)}
 };

 if(loading)return <main className="grid min-h-screen place-items-center bg-[#F5F7F4] text-sm text-[#718087]">Cargando disponibilidad...</main>;
 if(!publicData)return <main className="grid min-h-screen place-items-center bg-[#F5F7F4] p-6"><div className="panel max-w-md p-8 text-center"><CalendarDays className="mx-auto mb-4 text-[#397D78]" size={28}/><h1 className="text-xl font-semibold">Enlace no disponible</h1><p className="mt-2 text-sm text-[#718087]">{error||'No encontramos este negocio o todavía no tiene disponibilidad configurada.'}</p><Link href="/" className="btn-primary mt-5">Ir al inicio</Link></div></main>;

 return <main className="booking-public relative min-h-screen overflow-hidden bg-[#F5F7F4] px-4 py-8 md:py-14"><div className="booking-stars pointer-events-none absolute inset-0" aria-hidden="true"><span className="shooting-star star-one"/><span className="shooting-star star-two"/><span className="shooting-star star-three"/><span className="shooting-star star-four"/></div><div className="fixed right-3 top-3 z-30 sm:right-5 sm:top-5"><ThemeSwitcher/></div><div className="relative z-10 mx-auto max-w-[520px]">
  <div className="mb-7 text-center">{publicData.business.show_branding!==false&&<BrandLogo compact className="mx-auto mb-5 justify-center" />}<div className="flex items-center justify-center gap-3">{publicData.business.logo_url&&<img src={publicData.business.logo_url} alt={`Logo de ${publicData.business.name}`} className="h-12 w-12 rounded-xl border border-[#E2E9E5] bg-white object-contain p-1 shadow-sm"/>}<div className="text-left sm:text-center"><div className="text-[19px] font-semibold tracking-tight">{publicData.business.name}</div><p className="mt-1 text-[11px] text-[#8d8b82]">Reserva tu hora de forma sencilla</p></div></div></div>
  <section className="panel overflow-hidden">
   <div className="border-b border-[#E2E9E5] px-4 py-5 sm:px-6"><div className="eyebrow">Reservas online</div><h1 className="mt-1 text-[23px] font-semibold tracking-tight">Agenda tu atención</h1><p className="mt-1 text-[11px] text-[#918f86]">Solo mostramos horarios que siguen disponibles.</p></div>
   {publicData.booking_limit_reached&&<div role="alert" className="mx-4 mt-4 rounded-xl bg-[#f8eae7] p-3 text-[11px] leading-5 text-[#9c5147] sm:mx-6">Este negocio alcanzó las 50 reservas del mes incluidas en el plan Free. Por el momento no puede recibir nuevas solicitudes.</div>}{done?<div className="px-4 py-10 text-center sm:px-6 sm:py-12"><div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-[#DCEBE6] text-[#68805e]"><CheckCircle2 size={27}/></div><h2 className="text-[20px] font-semibold">Solicitud recibida</h2><p className="mx-auto mt-2 max-w-xs text-[12px] leading-5 text-[#718087]">Tu solicitud quedó registrada y está pendiente de confirmación. La persona encargada del negocio se pondrá en contacto contigo.</p><div className="mt-5 rounded-xl bg-[#DCEBE6] p-4 text-left text-[12px]"><div className="font-semibold">{service?.name}</div><div className="mt-1 text-[#718087]">{date} · {time} · {service?money(service.price):''}</div>{selectedProfessional&&<div className="mt-2 text-[#718087]">Profesional: {selectedProfessional.name}</div>}<div className="mt-3 text-[#24514E]">Recibirás la confirmación directamente del negocio.</div></div></div>
   :<div className="space-y-5 px-4 py-5 sm:px-6 sm:py-6">
    <label className="block text-[11px] font-semibold text-[#6d6b62]">1. Elige un servicio<select className="field mt-1.5" value={serviceId} onChange={e=>{setServiceId(e.target.value);setTime('')}}><option value="">Seleccionar servicio</option>{publicData.services.map(s=><option key={s.id} value={s.id}>{s.name} · {s.duration} min · {money(s.price)}</option>)}</select></label>{publicData.services.length===0&&<p role="alert" className="rounded-xl bg-[#f8eae7] p-3 text-[11px] text-[#9c5147]">Este negocio todavía no tiene servicios activos. Debe agregar uno desde Servicios.</p>}
    {professionals.length>1&&<label className="block text-[11px] font-semibold text-[#6d6b62]">2. Elige un profesional<select className="field mt-1.5" value={selectedProfessional?.id||''} onChange={e=>{setProfessionalId(e.target.value);setTime('')}}>{professionals.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
    <label className="block text-[11px] font-semibold text-[#6d6b62]">{professionals.length>1?'3.':'2.'} Selecciona una fecha<input type="date" min={localDate(new Date())} className="field mt-1.5" value={date} onChange={e=>{setDate(e.target.value);setTime('')}}/></label>
    <div><div className="mb-2 text-[11px] font-semibold text-[#6d6b62]">{professionals.length>1?'4.':'3.'} Horarios disponibles</div>{!publicData.hours.length?<p className="rounded-xl bg-[#f8eae7] p-3 text-[11px] text-[#9c5147]">Este negocio todavía no configuró sus horarios de atención.</p>:!service?<p className="booking-hint rounded-xl bg-[#DCEBE6] p-3 text-[11px] text-[#99968d]">Primero selecciona un servicio.</p>:!hours?.enabled?<p className="rounded-xl bg-[#DCEBE6] p-3 text-[11px] text-[#99968d]">El negocio no atiende ese día. Prueba otra fecha.</p>:slots.length?<div className="grid grid-cols-3 gap-2 sm:grid-cols-4">{slots.map(s=><button key={s} onClick={()=>setTime(s)} className={`rounded-xl border px-2 py-3 text-[12px] font-semibold transition ${time===s?'border-[#172B3A] bg-[#172B3A] text-white':'booking-slot border-[#E2E9E5] bg-white text-[#55564e] hover:border-[#397D78]'}`}>{s}</button>)}</div>:<p className="rounded-xl bg-[#DCEBE6] p-3 text-[11px] text-[#99968d]">No quedan horas disponibles para esta fecha.</p>}</div>
    <div className="border-t border-[#E2E9E5] pt-5"><div className="mb-3 text-[11px] font-semibold text-[#6d6b62]">{professionals.length>1?'5.':'4.'} Tus datos</div><div className="space-y-3"><input className="field" value={name} onChange={e=>setName(e.target.value)} placeholder="Nombre y apellido"/><input type="tel" inputMode="tel" autoComplete="tel" className="field" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+56912345678" aria-label="Teléfono con código de país"/><p className="text-[10px] leading-5 text-[#718087]">Ingresa tu número con código de país. Ejemplo Chile: +56912345678.</p>{publicData.business.sector==='health'&&publicData.business.require_customer_rut===true&&<label className="block text-[11px] font-semibold text-[#6d6b62]">RUT<input className="field mt-1.5" value={rut} onChange={e=>setRut(e.target.value)} placeholder="12.345.678-9" autoComplete="off" required/></label>}{publicData.business.sector==='health'?<p className="rounded-xl border border-[#E8DCC4] bg-[#FBF7ED] p-3 text-[10px] leading-5 text-[#786B53]">Por privacidad, no ingreses diagnósticos, tratamientos, medicamentos, resultados de exámenes ni antecedentes clínicos. AgendaFlow no es una ficha clínica.</p>:<textarea className="field" rows={2} value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Notas (opcional)"/>}</div></div>
    <div className="space-y-3 rounded-xl border border-[#DDE7E2] bg-[#F7F9F7] p-4 text-[10px] leading-5 text-[#52666B]">
     <label className="flex items-start gap-2.5"><input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-[#397D78]" checked={privacyConsent} onChange={e=>setPrivacyConsent(e.target.checked)}/><span>He leído el aviso y autorizo a <strong>{publicData.business.name}</strong> a tratar mis datos para gestionar esta reserva y contactarme por ella. FM Digital Growth presta la plataforma tecnológica AgendaFlow y procesa los datos por cuenta del negocio.</span></label>
     <p className="pl-6"><Link href="/privacidad" target="_blank" className="font-semibold text-[#397D78] underline">Leer Política de privacidad de FM Digital Growth</Link>{publicData.business.privacy_policy_url&&<> · <a href={publicData.business.privacy_policy_url} target="_blank" rel="noreferrer" className="font-semibold text-[#397D78] underline">Política de privacidad del negocio</a></>}</p>
     {publicData.business.sector==='health'&&<label className="flex items-start gap-2.5"><input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-[#397D78]" checked={sensitiveDataConsent} onChange={e=>setSensitiveDataConsent(e.target.checked)}/><span>Autorizo expresamente a <strong>{publicData.business.name}</strong> a tratar los datos sensibles que puedan derivarse del tipo de atención solicitada, únicamente para gestionar esta reserva y conforme a la información entregada por el establecimiento.</span></label>}
     <p className="text-[9px] text-[#8B9694]">Versión del aviso: 1.0 · 01-01-2027. La autorización se registra con fecha y hora del servidor junto a esta solicitud.</p>
    </div>
    {error&&<p className="text-[11px] text-[#a45f52]">{error}</p>}
    <button disabled={submitting||!!publicData.booking_limit_reached} onClick={submit} className="btn-primary w-full py-3.5 disabled:opacity-60">{submitting?'Guardando...':'Solicitar hora'} <ArrowLeft className="rotate-180" size={14}/></button>
    <button onClick={()=>void loadAvailability()} className="w-full text-center text-[10px] text-[#718087] underline">Actualizar horarios disponibles</button>
    <p className="text-center text-[10px] text-[#a09d94]">Tu reserva quedará pendiente hasta que el negocio la confirme.</p>
   </div>}
  </section>{publicData.business.show_branding!==false&&<p className="mt-5 text-center text-[10px] text-[#a09d94]">FM Digital Growth by FM Digital · Agenda online</p>}
 </div></main>
}
