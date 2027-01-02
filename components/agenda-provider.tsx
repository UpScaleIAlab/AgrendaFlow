'use client';
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { initialData } from '@/lib/initial-data';
import { createClient } from '@/lib/supabase/client';
import type { AgendaData, Appointment, Professional, Service, WorkingDay, BlockedTime } from '@/lib/types';

type ContextValue = { data: AgendaData; businessId:string|null; setLogoUrl:(url:string|null)=>void; ready: boolean; loadError:string|null; selectedProfessionalId:string; selectProfessional:(id:string)=>Promise<{ok:boolean;message?:string}>; saveProfessional:(name:string)=>Promise<{ok:boolean;message?:string}>; setProfessionalActive:(id:string,active:boolean)=>Promise<{ok:boolean;message?:string}>; addAppointment:(a:Omit<Appointment,'id'>)=>Promise<{ok:boolean;message?:string}>; addWeeklyBlocked:(b:{weekdays:number[];start:string;end:string;reason:string})=>Promise<{ok:boolean;message?:string}>; updateAppointment:(id:string, patch:Partial<Appointment>)=>Promise<{ok:boolean;message?:string}>; deleteAppointment:(id:string)=>Promise<{ok:boolean;message?:string}>; saveService:(s:Service)=>Promise<{ok:boolean;message?:string}>; deleteService:(id:string)=>Promise<{ok:boolean;message?:string}>; saveHours:(h:WorkingDay[])=>Promise<{ok:boolean;message?:string}>; addBlocked:(b:Omit<BlockedTime,'id'>)=>Promise<{ok:boolean;message?:string}>; updateBlocked:(id:string,b:Omit<BlockedTime,'id'>)=>Promise<{ok:boolean;message?:string}>; removeBlocked:(id:string)=>Promise<{ok:boolean;message?:string}>; updateBusiness:(patch:Partial<Pick<AgendaData,'businessName'|'phone'|'slug'>>)=>Promise<{ok:boolean;message?:string}> };
const Ctx = createContext<ContextValue | null>(null);

type ServiceRow={id:string;name:string;duration_minutes:number;price_clp:number;active:boolean;created_at?:string};
type HoursRow={professional_id:string;weekday:number;enabled:boolean;opens_at:string;closes_at:string};
type AppointmentRow={id:string;starts_at:string;ends_at:string;service_id:string|null;professional_id:string;created_at:string;notes:string|null;status:Appointment['status'];customers:{full_name:string;phone:string;rut:string|null}|{full_name:string;phone:string;rut:string|null}[]|null};
type BlockedRow={id:string;starts_at:string;ends_at:string;reason:string};
type WeeklyBlockedRow={id:string;weekdays:number[];starts_at:string;ends_at:string;reason:string};
const dayNames=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
const toIso=(date:string,time:string)=>new Date(`${date}T${time}:00`).toISOString();
function notifyTutorialParent(reason:'service'|'hours'|'blocking'){
 if(typeof window!=='undefined'&&window.parent!==window){window.parent.postMessage({type:'fmdg-agenda-updated',reason},window.location.origin)}
}
const fromIso=(value:string)=>{const d=new Date(value);return {date:`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`,time:`${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`}};
type InitialBusiness = { id:string; name:string; slug:string; phone:string|null; logo_url:string|null; sector:string|null; subscription_status:string|null; subscription_period_end:string|null; };

export function AgendaProvider({children,initialBusiness}:{children:React.ReactNode;initialBusiness:InitialBusiness}) {
 const initialBusinessRef=useRef(initialBusiness);
 const initialStatus=String(initialBusiness.subscription_status||'free');
 const initialPaidEnd=initialBusiness.subscription_period_end?new Date(initialBusiness.subscription_period_end).getTime():0;
 const initialPlan:AgendaData['plan']=initialStatus==='expired'?'blocked':initialStatus==='internal'||((initialStatus==='active'||initialStatus==='cancelled')&&initialPaidEnd>Date.now())?'premium':'free';
 const [data,setData]=useState<AgendaData>({businessName:initialBusiness.name,slug:initialBusiness.slug,phone:initialBusiness.phone||'',logoUrl:initialBusiness.logo_url||null,sector:initialBusiness.sector||'independent',plan:initialPlan,bookingCount:0,professionals:[],selectedProfessionalId:'',services:[],hours:[],appointments:[],blocked:[]});
 const [selectedProfessionalId,setSelectedProfessionalId]=useState('');
 const [ready,setReady]=useState(false);
 const [loadError,setLoadError]=useState<string|null>(null);
 const [businessId,setBusinessId]=useState<string|null>(null);

 useEffect(()=>{
  let active=true;
  const business=initialBusinessRef.current;
  setBusinessId(business.id);
  const load=async()=>{
   try{
    if(active)setLoadError(null);
    const supabase=createClient();
    const status=String(business.subscription_status||'free');
    const paidEnd=business.subscription_period_end?new Date(business.subscription_period_end).getTime():0;
    const plan:AgendaData['plan']=status==='expired'?'blocked':status==='internal'||((status==='active'||status==='cancelled')&&paidEnd>Date.now())?'premium':'free';

    // Fetch all calendar essentials in one round trip. Hours are filtered
    // locally after the default professional is selected, avoiding a second
    // sequential Supabase request during cold app startup.
    const [professionalResult,serviceResult,hoursResult,appointmentResult]=await Promise.all([
     supabase.from('professionals').select('id,name,active,is_default,created_at').eq('business_id',business.id).order('created_at'),
     supabase.from('services').select('id,name,duration_minutes,price_clp,active,created_at').eq('business_id',business.id).order('created_at'),
     supabase.from('working_hours').select('professional_id,weekday,enabled,opens_at,closes_at').eq('business_id',business.id).order('weekday'),
     supabase.from('appointments').select('id,starts_at,ends_at,service_id,professional_id,created_at,notes,status,customers(full_name,phone,rut)').eq('business_id',business.id).order('starts_at')
    ]);
    if(professionalResult.error)throw new Error(`Error al cargar profesionales (${professionalResult.error.code||'Supabase'}): ${professionalResult.error.message}`);
    if(serviceResult.error)throw new Error(`Error al cargar servicios (${serviceResult.error.code||'Supabase'}): ${serviceResult.error.message}`);
    if(hoursResult.error)throw new Error(`Error al cargar horarios (${hoursResult.error.code||'Supabase'}): ${hoursResult.error.message}`);
    if(appointmentResult.error)throw new Error(`Error al cargar reservas (${appointmentResult.error.code||'Supabase'}): ${appointmentResult.error.message}`);

    const professionals:Professional[]=((professionalResult.data||[]) as any[]).map(p=>({id:p.id,name:p.name,active:p.active,isDefault:p.is_default,createdAt:p.created_at}));
    const currentProfessional=professionals.find(p=>p.isDefault&&p.active)||professionals.find(p=>p.active);
    if(!currentProfessional)throw new Error('El negocio no tiene un profesional activo. Contacta a soporte.');
    const currentProfessionalId=currentProfessional.id;

    // The first screen only needs the calendar data. Blocking rules are
    // loaded just after the agenda is visible, without holding up app startup.
    let hourRows:HoursRow[]|null=((hoursResult.data||[]) as HoursRow[]).filter(row=>row.professional_id===currentProfessionalId);

    if(!hourRows?.length){
     const seed=initialData.hours.map(h=>({business_id:business.id,professional_id:currentProfessionalId,weekday:dayNames.indexOf(h.day.toLowerCase()),opens_at:h.open,closes_at:h.close,enabled:h.enabled}));
     const inserted=await supabase.from('working_hours').upsert(seed,{onConflict:'business_id,professional_id,weekday'});
     if(inserted.error)throw new Error(`No se pudieron inicializar los horarios (${inserted.error.code||'Supabase'}): ${inserted.error.message}`);
     const retry=await supabase.from('working_hours').select('professional_id,weekday,enabled,opens_at,closes_at').eq('business_id',business.id).eq('professional_id',currentProfessionalId).order('weekday');
     if(retry.error)throw new Error(`No se pudieron recuperar los horarios (${retry.error.code||'Supabase'}): ${retry.error.message}`);
     hourRows=retry.data;
    }

    const orderedServices=((serviceResult.data||[]) as ServiceRow[]).slice().sort((a,b)=>String(a.created_at||'').localeCompare(String(b.created_at||'')));
    const freeActiveServiceIds=new Set(orderedServices.filter(service=>service.active).slice(0,3).map(service=>service.id));
    const services:Service[]=orderedServices.map(service=>({id:service.id,name:service.name,duration:service.duration_minutes,price:service.price_clp,active:service.active,allowed:plan==='premium'||!service.active||freeActiveServiceIds.has(service.id)}));
    const hours:WorkingDay[]=((hourRows||[]) as HoursRow[]).map(hour=>({day:['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'][hour.weekday],enabled:hour.enabled,open:String(hour.opens_at).slice(0,5),close:String(hour.closes_at).slice(0,5)}));
    const appointmentRows=appointmentResult.data||[];
    const appointments:Appointment[]=appointmentRows.map(appointment=>{
     const slot=fromIso(appointment.starts_at);
     const customer=Array.isArray(appointment.customers)?appointment.customers[0]:appointment.customers;
     return{id:appointment.id,date:slot.date,time:slot.time,durationMinutes:Math.max(5,Math.round((new Date(appointment.ends_at).getTime()-new Date(appointment.starts_at).getTime())/60000)),customer:customer?.full_name||'Cliente',phone:customer?.phone||'',customerRut:customer?.rut||'',serviceId:appointment.service_id||'',professionalId:appointment.professional_id,notes:business.sector==='health'?'':(appointment.notes||''),status:appointment.status};
    });
    if(active){
     const monthStart=new Date();monthStart.setDate(1);monthStart.setHours(0,0,0,0);
     const bookingCount=appointmentRows.filter(appointment=>new Date(appointment.created_at).getTime()>=monthStart.getTime()).length;
     setSelectedProfessionalId(currentProfessionalId);
     setData({businessName:business.name,slug:business.slug,phone:business.phone||'',logoUrl:business.logo_url||null,sector:business.sector||'independent',plan,bookingCount,professionals,selectedProfessionalId:currentProfessionalId,services,hours,appointments,blocked:[]});
     setReady(true);
    }

    // Blocked-time rules are not needed to render the first agenda view.
    // Fetch them in the background so Horarios can use them once available.
    if(active){
     void (async()=>{
      try{
       const [blockedResult,weeklyResult]=await Promise.all([
        supabase.from('blocked_times').select('id,starts_at,ends_at,reason').eq('business_id',business.id).eq('professional_id',currentProfessionalId).order('starts_at'),
        supabase.from('weekly_blocked_times').select('id,weekdays,starts_at,ends_at,reason').eq('business_id',business.id).eq('professional_id',currentProfessionalId)
       ]);
       if(blockedResult.error)throw new Error(`Bloqueos: ${blockedResult.error.message}`);
       if(weeklyResult.error)throw new Error(`Bloqueos semanales: ${weeklyResult.error.message}`);
       if(!active)return;
       const blocked:BlockedTime[]=((blockedResult.data||[]) as BlockedRow[]).map(item=>{
        const start=fromIso(item.starts_at),end=fromIso(item.ends_at);
        return{id:item.id,date:start.date,start:start.time,end:end.time,reason:item.reason};
       }).concat(((weeklyResult.data||[]) as WeeklyBlockedRow[]).map(item=>({id:`weekly-${item.id}`,date:'',start:String(item.starts_at).slice(0,5),end:String(item.ends_at).slice(0,5),reason:item.reason,weekdays:item.weekdays,recurring:true})));
       setData(current=>({...current,blocked}));
      }catch(error){
       console.warn('No se pudieron cargar los bloqueos en segundo plano.',error);
      }
     })();
    }
   }catch(error){
    console.error('AgendaFlow: no se pudo cargar la agenda desde Supabase',error);
    if(active){setLoadError(error instanceof Error?error.message:'Error desconocido al cargar datos.');setReady(true)}
   }
  };

  const authClient=createClient();
  const {data:{subscription}}=authClient.auth.onAuthStateChange((event,session)=>{
   if(event==='SIGNED_IN'&&session?.user){setReady(false);window.setTimeout(()=>{void load()},0)}
   if(event==='SIGNED_OUT'){
    setBusinessId(null);
    setSelectedProfessionalId('');
    setData({businessName:'Mi negocio',slug:'',phone:'',logoUrl:null,sector:'independent',plan:'free',bookingCount:0,professionals:[],selectedProfessionalId:'',services:[],hours:[],appointments:[],blocked:[]});
    setLoadError(null);
    setReady(true);
   }
  });
  const refreshFromEmbeddedTutorial=()=>{if(active){setReady(false);void load()}};
  window.addEventListener('fmdg:refresh-agenda',refreshFromEmbeddedTutorial);
  void load();
  return()=>{active=false;subscription.unsubscribe();window.removeEventListener('fmdg:refresh-agenda',refreshFromEmbeddedTutorial)};
 },[]);

 useEffect(()=>{
  if(!businessId||!ready)return;
  let active=true;
  const supabase=createClient();
  const refreshAppointments=async()=>{
   const {data:rows,error}=await supabase.from('appointments').select('id,starts_at,ends_at,service_id,professional_id,created_at,notes,status,customers(full_name,phone,rut)').eq('business_id',businessId).order('starts_at');
   if(error){console.error('No se pudieron actualizar las reservas',error);return}
   if(!active)return;
   const appointments:Appointment[]=((rows||[]) as AppointmentRow[]).map((a:AppointmentRow)=>{const d=new Date(a.starts_at);const customer=Array.isArray(a.customers)?a.customers[0]:a.customers;return{id:a.id,date:String(d.getFullYear())+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'),time:String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'),durationMinutes:Math.max(5,Math.round((new Date(a.ends_at).getTime()-new Date(a.starts_at).getTime())/60000)),customer:customer?.full_name||'Cliente',phone:customer?.phone||'',customerRut:customer?.rut||'',serviceId:a.service_id||'',professionalId:a.professional_id,notes:data.sector==='health'?'':(a.notes||''),status:a.status}});
   setData(d=>({...d,appointments}));
  };
  const channel=supabase.channel('agenda-appointments-'+businessId).on('postgres_changes',{event:'*',schema:'public',table:'appointments',filter:'business_id=eq.'+businessId},()=>void refreshAppointments()).subscribe();
  const timer=window.setInterval(()=>{if(document.visibilityState==='visible')void refreshAppointments()},60000);
  const refreshWhenVisible=()=>{if(document.visibilityState==='visible')void refreshAppointments()};
  window.addEventListener('focus',refreshAppointments);
  document.addEventListener('visibilitychange',refreshWhenVisible);
  return()=>{active=false;window.clearInterval(timer);window.removeEventListener('focus',refreshAppointments);document.removeEventListener('visibilitychange',refreshWhenVisible);void supabase.removeChannel(channel)};
 },[businessId,ready]);

 const value=useMemo<ContextValue>(()=>({
  data,ready,loadError,selectedProfessionalId,businessId,
  setLogoUrl:(url)=>setData(current=>({...current,logoUrl:url})),
  selectProfessional:async(id)=>{
   const pro=data.professionals.find(p=>p.id===id&&p.active);
   if(!pro)return {ok:false,message:'Selecciona un profesional activo.'};
   if(data.plan==='free'&&id!==(data.professionals.find(p=>p.active)?.id||''))return {ok:false,message:'El plan Free incluye 1 agenda. Activa Premium para utilizar otras.'};
   if(!businessId)return {ok:false,message:'La agenda todavía se está cargando.'};
   const supabase=createClient();
   const [{data:hrs,error:he},{data:blocks,error:be},{data:weeks,error:we}]=await Promise.all([
    supabase.from('working_hours').select('*').eq('business_id',businessId).eq('professional_id',id).order('weekday'),
    supabase.from('blocked_times').select('*').eq('business_id',businessId).eq('professional_id',id).order('starts_at'),
    supabase.from('weekly_blocked_times').select('*').eq('business_id',businessId).eq('professional_id',id)
   ]);
   if(he||be||we)return {ok:false,message:he?.message||be?.message||we?.message||'No se pudo cargar la agenda.'};
   const hours:WorkingDay[]=(hrs||[]).map((h:any)=>({day:['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'][h.weekday],enabled:h.enabled,open:String(h.opens_at).slice(0,5),close:String(h.closes_at).slice(0,5)}));
   const blocked:BlockedTime[]=(blocks||[]).map((b:any)=>{const start=fromIso(b.starts_at),end=fromIso(b.ends_at);return{id:b.id,date:start.date,start:start.time,end:end.time,reason:b.reason}}).concat((weeks||[]).map((b:any)=>({id:`weekly-${b.id}`,date:'',start:String(b.starts_at).slice(0,5),end:String(b.ends_at).slice(0,5),reason:b.reason,weekdays:b.weekdays,recurring:true})));
   setSelectedProfessionalId(id);setData(d=>({...d,hours,blocked,selectedProfessionalId:id}));return {ok:true};
  },
  saveProfessional:async(name)=>{
   if(data.plan!=='premium')return {ok:false,message:'Los profesionales adicionales requieren Premium.'};
   if(!businessId)return {ok:false,message:'La agenda todavía se está cargando.'};
   const clean=name.trim();if(clean.length<2||clean.length>80)return {ok:false,message:'El nombre debe tener entre 2 y 80 caracteres.'};
   const supabase=createClient();
   const {data:row,error}=await supabase.from('professionals').insert({business_id:businessId,name:clean,active:true,is_default:false}).select('id,name,active,is_default,created_at').single();
   if(error||!row)return {ok:false,message:error?.message||'No se pudo crear el profesional.'};
   const primary=data.professionals.find(p=>p.isDefault)?.id||data.professionals[0]?.id;
   const {data:baseHours}=primary?await supabase.from('working_hours').select('weekday,opens_at,closes_at,enabled').eq('business_id',businessId).eq('professional_id',primary):{data:null};
   const initialHours=baseHours?.length?baseHours:initialData.hours.map(h=>({weekday:dayNames.indexOf(h.day.toLowerCase()),opens_at:h.open,closes_at:h.close,enabled:h.enabled}));
   const {error:copyError}=await supabase.from('working_hours').insert(initialHours.map(h=>({business_id:businessId,professional_id:row.id,weekday:h.weekday,opens_at:h.opens_at,closes_at:h.closes_at,enabled:h.enabled})));
   if(copyError){await supabase.from('professionals').update({active:false}).eq('id',row.id);return {ok:false,message:'El profesional se creó, pero no pudimos copiar el horario inicial. Inténtalo nuevamente.'};}
   setData(d=>({...d,professionals:[...d.professionals,{id:row.id,name:row.name,active:row.active,isDefault:row.is_default,createdAt:row.created_at}]}));return {ok:true};
  },
  setProfessionalActive:async(id,active)=>{
   if(data.plan!=='premium')return {ok:false,message:'La gestión de varios profesionales requiere Premium.'};
   if(!businessId)return {ok:false,message:'La agenda todavía se está cargando.'};
   const person=data.professionals.find(p=>p.id===id);if(!person)return {ok:false,message:'No encontramos ese profesional.'};
   if(person.isDefault&&!active)return {ok:false,message:'La agenda principal no se puede desactivar.'};
   if(id===selectedProfessionalId&&!active)return {ok:false,message:'Cambia primero a otra agenda y luego desactiva este profesional.'};
   const {error}=await createClient().from('professionals').update({active}).eq('id',id).eq('business_id',businessId);
   if(error)return {ok:false,message:error.message};
   setData(d=>({...d,professionals:d.professionals.map(p=>p.id===id?{...p,active}:p)}));return {ok:true};
  },
  addAppointment:async(a)=>{
   const service=data.services.find(s=>s.id===a.serviceId&&s.active&&s.allowed!==false);
   const professionalId=a.professionalId||selectedProfessionalId;
   if(!data.professionals.some(p=>p.id===professionalId&&p.active))return {ok:false,message:'Selecciona un profesional activo.'};
   if(!service)return {ok:false,message:'Selecciona un servicio activo.'};
   if(!a.customer.trim()||!a.phone.trim())return {ok:false,message:'Completa nombre y teléfono.'};
   const start=new Date(`${a.date}T${a.time}:00`).getTime();
   if(!Number.isFinite(start)||start<=Date.now())return {ok:false,message:'La reserva debe ser en una fecha y hora futura.'};
   const end=start+service.duration*60000;
   const weekday=dayNames[new Date(`${a.date}T12:00:00`).getDay()];
   const day=data.hours.find(h=>h.day.toLowerCase()===weekday);
   if(!day?.enabled||a.time<day.open||new Date(end).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',hour12:false})>day.close)return {ok:false,message:'La reserva queda fuera del horario de atención.'};
   const overlaps=data.appointments.some(x=>{
    if(x.status==='cancelled')return false;
    const xs=new Date(`${x.date}T${x.time}:00`).getTime();
    const xd=data.services.find(s=>s.id===x.serviceId)?.duration||30;
    return x.professionalId===professionalId&&start<xs+xd*60000&&end>xs;
   });
   if(overlaps)return {ok:false,message:'Ya existe una reserva que ocupa ese horario. Elige otra hora.'};
   const blockedWeekday=new Date(`${a.date}T12:00:00`).getDay();const blocked=data.blocked.find(b=>(b.recurring?b.weekdays?.some(day=>Number(day)===blockedWeekday):b.date===a.date)&&a.time<b.end&&new Date(`${a.date}T${a.time}:00`).getTime()+service.duration*60000>new Date(`${a.date}T${b.start}:00`).getTime());
   if(blocked)return {ok:false,message:`Ese horario está bloqueado${blocked.reason?.trim()?` por: ${blocked.reason.trim()}`:'.'}`};
   if(!businessId)return {ok:false,message:'La agenda todavía se está cargando. Intenta nuevamente.'};
   const supabase=createClient();
   const {data:customer,error:customerError}=await supabase.from('customers').upsert({business_id:businessId,full_name:a.customer.trim(),phone:a.phone.trim(),...(a.customerRut?.trim()?{rut:a.customerRut.trim()}: {})},{onConflict:'business_id,phone'}).select('id').single();
   if(customerError||!customer)return {ok:false,message:customerError?.message||'No se pudo guardar el cliente.'};
   const startsAt=new Date(`${a.date}T${a.time}:00`).toISOString();
   const endsAt=new Date(new Date(startsAt).getTime()+service.duration*60000).toISOString();
   const {data:created,error}=await supabase.from('appointments').insert({business_id:businessId,professional_id:professionalId,customer_id:customer.id,service_id:a.serviceId,starts_at:startsAt,ends_at:endsAt,status:a.status,notes:data.sector==='health'?null:(a.notes||null)}).select('*,customers(full_name,phone,rut)').single();
   if(error)return {ok:false,message:error.message.includes('Horario ocupado')?'Ese horario acaba de ser reservado. Elige otro.':error.message};
   const d=fromIso(created.starts_at);
   setData(prev=>({...prev,bookingCount:prev.bookingCount+1,appointments:[...prev.appointments,{...a,professionalId,id:created.id,date:d.date,time:d.time,durationMinutes:service.duration,customer:created.customers?.full_name||a.customer,phone:created.customers?.phone||a.phone,customerRut:created.customers?.rut||a.customerRut||''}]}));
   return {ok:true};
  },
  updateAppointment:async(id,patch)=>{
   const current=data.appointments.find(a=>a.id===id);
   if(!current)return {ok:false,message:'No encontramos esa reserva.'};
   const next={...current,...patch,professionalId:current.professionalId||selectedProfessionalId};
   if(next.status!=='cancelled'){
    const service=next.serviceId?data.services.find(s=>s.id===next.serviceId):undefined;
    const timeChanged=next.date!==current.date||next.time!==current.time;
    if(next.serviceId&&!service)return {ok:false,message:'El servicio seleccionado ya no está disponible.'};
    if(timeChanged&&!service&&!current.durationMinutes)return {ok:false,message:'Selecciona un servicio activo para cambiar la fecha u hora de esta reserva.'};
    const duration=service?.duration||current.durationMinutes||30;
    const start=new Date(`${next.date}T${next.time}:00`).getTime(),end=start+duration*60000;
    if(!Number.isFinite(start)||start<=Date.now())return {ok:false,message:'La reserva debe quedar en una fecha y hora futura.'};
    const weekday=dayNames[new Date(`${next.date}T12:00:00`).getDay()],day=data.hours.find(h=>h.day.toLowerCase()===weekday);
    const endTime=new Date(end).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',hour12:false});
    if(!day?.enabled||next.time<day.open||endTime>day.close)return {ok:false,message:'La reserva queda fuera del horario de atención.'};
    const blockedWeekday=new Date(`${next.date}T12:00:00`).getDay();const blocked=data.blocked.find(b=>(b.recurring?b.weekdays?.some(day=>Number(day)===blockedWeekday):b.date===next.date)&&next.time<b.end&&end>new Date(`${next.date}T${b.start}:00`).getTime());
    if(blocked)return {ok:false,message:`Ese horario está bloqueado${blocked.reason?.trim()?` por: ${blocked.reason.trim()}`:'.'}`};
    const conflict=data.appointments.some(x=>{
     if(x.id===id||x.status==='cancelled')return false;
     const xs=new Date(`${x.date}T${x.time}:00`).getTime(),xd=data.services.find(s=>s.id===x.serviceId)?.duration||x.durationMinutes||30;
     return x.professionalId===next.professionalId&&start<xs+xd*60000&&end>xs;
    });
    if(conflict)return {ok:false,message:'Ese horario ya está ocupado por otra reserva.'};
   }
   if(!businessId)return {ok:false,message:'La agenda todavía se está cargando.'};
   const supabase=createClient();
   const {data:customer,error:customerError}=await supabase.from('customers').upsert({business_id:businessId,full_name:next.customer.trim(),phone:next.phone.trim(),...(next.customerRut?.trim()?{rut:next.customerRut.trim()}: {})},{onConflict:'business_id,phone'}).select('id').single();
   if(customerError||!customer)return {ok:false,message:customerError?.message||'No se pudo guardar el cliente.'};
   const service=next.serviceId?data.services.find(s=>s.id===next.serviceId):undefined;
   const duration=service?.duration||current.durationMinutes||30;
   const startsAt=new Date(`${next.date}T${next.time}:00`).toISOString();
   const {error}=await supabase.from('appointments').update({customer_id:customer.id,service_id:next.serviceId||null,professional_id:next.professionalId,starts_at:startsAt,ends_at:new Date(new Date(startsAt).getTime()+duration*60000).toISOString(),status:next.status,notes:data.sector==='health'?null:(next.notes||null)}).eq('id',id).eq('business_id',businessId);
   if(error)return {ok:false,message:error.message};
   setData(d=>({...d,appointments:d.appointments.map(a=>a.id===id?{...next,durationMinutes:duration}:a)}));
   return {ok:true};
  },
  deleteAppointment:async(id)=>{
   if(businessId&&!id.startsWith('local-')){
    const {error}=await createClient().from('appointments').delete().eq('id',id).eq('business_id',businessId);
    if(error)return {ok:false,message:error.message};
   }
   setData(d=>({...d,appointments:d.appointments.filter(a=>a.id!==id)}));
   return {ok:true};
  },
  saveService:async(s)=>{
   if(s.active&&data.plan==='free'&&!data.services.some(x=>x.id===s.id&&x.active)&&data.services.filter(x=>x.active&&x.allowed!==false).length>=3)return {ok:false,message:'El plan Free permite hasta 3 servicios activos. Desactiva uno o activa Premium.'};
   if(!businessId)return {ok:false,message:'La agenda todavía se está cargando.'};
   if(!s.name.trim())return {ok:false,message:'El nombre del servicio es obligatorio.'};
   if(!Number.isFinite(s.duration)||s.duration<5||!Number.isFinite(s.price)||s.price<0)return {ok:false,message:'Revisa duración y precio.'};
   const supabase=createClient();
   const payload={business_id:businessId,name:s.name.trim(),duration_minutes:s.duration,price_clp:s.price,active:s.active};
   const isPersistedId=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s.id);
   const query=isPersistedId
    ?await supabase.from('services').update(payload).eq('id',s.id).eq('business_id',businessId).select('*').single()
    :await supabase.from('services').insert(payload).select('*').single();
   if(query.error||!query.data)return {ok:false,message:query.error?.message||'No se pudo guardar el servicio.'};
   const row=query.data,saved={id:row.id,name:row.name,duration:row.duration_minutes,price:row.price_clp,active:row.active};
   setData(d=>{const next=d.services.some(x=>x.id===s.id)?d.services.map(x=>x.id===s.id?saved:x):[...d.services,saved];const freeIds=new Set(next.filter(x=>x.active).slice(0,3).map(x=>x.id));return {...d,services:next.map(x=>({...x,allowed:data.plan==='premium'||!x.active||freeIds.has(x.id)}))}});
   notifyTutorialParent('service');
   return {ok:true};
  },
  deleteService:async(id)=>{
   if(!businessId)return {ok:false,message:'La agenda todavía se está cargando.'};
   const supabase=createClient();
   // Preserve service details for historical bookings; archive used services.
   const {count,error:appointmentsError}=await supabase.from('appointments').select('id',{count:'exact',head:true}).eq('business_id',businessId).eq('service_id',id);
   if(appointmentsError)return {ok:false,message:appointmentsError.message};
   if((count||0)>0){
    const {data:updated,error}=await supabase.from('services').update({active:false}).eq('id',id).eq('business_id',businessId).select('id').maybeSingle();
    if(error)return {ok:false,message:error.message};
    if(!updated)return {ok:false,message:'No se encontró el servicio en este negocio.'};
    setData(d=>{const next=d.services.map(s=>s.id===id?{...s,active:false}:s);const freeIds=new Set(next.filter(x=>x.active).slice(0,3).map(x=>x.id));return {...d,services:next.map(x=>({...x,allowed:data.plan==='premium'||!x.active||freeIds.has(x.id)}))}});
    return {ok:true};
   }
   const {data:deleted,error}=await supabase.from('services').delete().eq('id',id).eq('business_id',businessId).select('id').maybeSingle();
   if(error)return {ok:false,message:error.message};
   if(!deleted)return {ok:false,message:'No se encontró el servicio en este negocio.'};
   setData(d=>{const next=d.services.filter(s=>s.id!==id);const freeIds=new Set(next.filter(x=>x.active).slice(0,3).map(x=>x.id));return {...d,services:next.map(x=>({...x,allowed:data.plan==='premium'||!x.active||freeIds.has(x.id)}))}});
   return {ok:true};
  },
  saveHours:async(h)=>{
   if(!businessId)return {ok:false,message:'La agenda todavía se está cargando.'};
   if(h.some(day=>day.enabled&&(!day.open||!day.close||day.open>=day.close)))return {ok:false,message:'En cada día activo, la hora de cierre debe ser posterior a la apertura.'};
   const rows=h.map(day=>({business_id:businessId,professional_id:selectedProfessionalId,weekday:dayNames.indexOf(day.day.toLowerCase()),opens_at:day.open,closes_at:day.close,enabled:day.enabled}));
   const {error}=await createClient().from('working_hours').upsert(rows,{onConflict:'business_id,professional_id,weekday'});
   if(error)return {ok:false,message:error.message};
   setData(d=>({...d,hours:h}));
   notifyTutorialParent('hours');
   return {ok:true};
  },
  addWeeklyBlocked:async(b)=>{
   if(!businessId)return {ok:false,message:'La agenda todavía se está cargando.'};
   if(!b.weekdays.length||b.weekdays.some(d=>!Number.isInteger(d)||d<0||d>6)||b.start>=b.end)return {ok:false,message:'Selecciona al menos un día y revisa el rango del bloqueo.'};
   const overlaps=data.appointments.some(a=>a.professionalId===selectedProfessionalId&&a.status!=='cancelled'&&b.weekdays.includes(new Date(`${a.date}T12:00:00`).getDay())&&(()=>{const as=new Date(`${a.date}T${a.time}:00`).getTime(),duration=data.services.find(s=>s.id===a.serviceId)?.duration||30;return new Date(`${a.date}T${b.start}:00`).getTime()<as+duration*60000&&new Date(`${a.date}T${b.end}:00`).getTime()>as})());
   if(overlaps)return {ok:false,message:'El bloqueo semanal coincide con una reserva existente. Revisa los días seleccionados.'};
   const {data:row,error}=await createClient().from('weekly_blocked_times').insert({business_id:businessId,professional_id:selectedProfessionalId,weekdays:b.weekdays,starts_at:b.start,ends_at:b.end,reason:b.reason}).select('*').single();
   if(error||!row)return {ok:false,message:error?.message||'No se pudo guardar el bloqueo semanal.'};
   setData(d=>({...d,blocked:[...d.blocked,{id:`weekly-${row.id}`,date:'',start:String(row.starts_at).slice(0,5),end:String(row.ends_at).slice(0,5),reason:row.reason,weekdays:row.weekdays,recurring:true}]}));
   notifyTutorialParent('blocking');
   return {ok:true};
  },
  addBlocked:async(b)=>{
   if(!businessId)return {ok:false,message:'La agenda todavía se está cargando.'};
   if(!b.date||b.start>=b.end)return {ok:false,message:'Revisa la fecha y el rango del bloqueo.'};
   const start=new Date(`${b.date}T${b.start}:00`).getTime(),end=new Date(`${b.date}T${b.end}:00`).getTime();
   if(data.appointments.some(a=>a.professionalId===selectedProfessionalId&&a.status!=='cancelled'&&a.date===b.date&&(()=>{
    const as=new Date(`${a.date}T${a.time}:00`).getTime(),duration=data.services.find(s=>s.id===a.serviceId)?.duration||30;
    return start<as+duration*60000&&end>as;
   })()))return {ok:false,message:'Ese bloqueo coincide con una reserva existente.'};
   const {data:row,error}=await createClient().from('blocked_times').insert({business_id:businessId,professional_id:selectedProfessionalId,starts_at:toIso(b.date,b.start),ends_at:toIso(b.date,b.end),reason:b.reason}).select('*').single();
   if(error||!row)return {ok:false,message:error?.message||'No se pudo guardar el bloqueo.'};
   const a=fromIso(row.starts_at),z=fromIso(row.ends_at);
   setData(d=>({...d,blocked:[...d.blocked,{id:row.id,date:a.date,start:a.time,end:z.time,reason:row.reason}]}));
   return {ok:true};
  },
  updateBlocked:async(id,b)=>{
   if(!businessId)return {ok:false,message:'La agenda todavía se está cargando.'};
   if(!b.start||!b.end||b.start>=b.end)return {ok:false,message:'Revisa el horario del bloqueo.'};
   const supabase=createClient();
   if(id.startsWith('weekly-')){
    const weekdays=b.weekdays||[];
    if(!weekdays.length||weekdays.some(day=>!Number.isInteger(day)||day<0||day>6))return {ok:false,message:'Selecciona al menos un día para el bloqueo semanal.'};
    const overlaps=data.appointments.some(a=>a.professionalId===selectedProfessionalId&&a.status!=='cancelled'&&weekdays.includes(new Date(`${a.date}T12:00:00`).getDay())&&(()=>{const as=new Date(`${a.date}T${a.time}:00`).getTime(),duration=a.durationMinutes||data.services.find(s=>s.id===a.serviceId)?.duration||30;return new Date(`${a.date}T${b.start}:00`).getTime()<as+duration*60000&&new Date(`${a.date}T${b.end}:00`).getTime()>as})());
    if(overlaps)return {ok:false,message:'El nuevo bloqueo coincide con una reserva existente.'};
    const targetId=id.slice(7);
    const {error}=await supabase.from('weekly_blocked_times').update({professional_id:selectedProfessionalId,weekdays,starts_at:b.start,ends_at:b.end,reason:b.reason}).eq('id',targetId).eq('business_id',businessId);
    if(error)return {ok:false,message:error.message};
    setData(d=>({...d,blocked:d.blocked.map(item=>item.id===id?{...b,id,recurring:true,date:'',weekdays}:item)}));
    return {ok:true};
   }
   if(!b.date)return {ok:false,message:'Selecciona una fecha para el bloqueo.'};
   const start=new Date(`${b.date}T${b.start}:00`).getTime(),end=new Date(`${b.date}T${b.end}:00`).getTime();
   const conflict=data.appointments.some(a=>a.professionalId===selectedProfessionalId&&a.status!=='cancelled'&&a.date===b.date&&(()=>{const as=new Date(`${a.date}T${a.time}:00`).getTime(),duration=a.durationMinutes||data.services.find(s=>s.id===a.serviceId)?.duration||30;return start<as+duration*60000&&end>as})());
   if(conflict)return {ok:false,message:'El nuevo bloqueo coincide con una reserva existente.'};
   const {error}=await supabase.from('blocked_times').update({professional_id:selectedProfessionalId,starts_at:toIso(b.date,b.start),ends_at:toIso(b.date,b.end),reason:b.reason}).eq('id',id).eq('business_id',businessId);
   if(error)return {ok:false,message:error.message};
   setData(d=>({...d,blocked:d.blocked.map(item=>item.id===id?{...b,id,recurring:false}:item)}));
   return {ok:true};
  },
  removeBlocked:async(id)=>{
   if(!businessId)return {ok:false,message:'La agenda todavía se está cargando.'};
   const weekly=id.startsWith('weekly-');const targetId=weekly?id.slice(7):id;const {error}=await createClient().from(weekly?'weekly_blocked_times':'blocked_times').delete().eq('id',targetId).eq('business_id',businessId);
   if(error)return {ok:false,message:error.message};
   setData(d=>({...d,blocked:d.blocked.filter(b=>b.id!==id)}));
   return {ok:true};
  },
  updateBusiness:async(p)=>{
   if(!businessId)return {ok:false,message:'La agenda todavía se está cargando.'};
   const payload={name:String(p.businessName??data.businessName).trim(),phone:String(p.phone??data.phone)};
   if(!payload.name)return {ok:false,message:'El nombre del negocio es obligatorio.'};
   const {data:updated,error}=await createClient().from('businesses').update(payload).eq('id',businessId).select('name,phone').single();
   if(error||!updated)return {ok:false,message:error?.message||'No se pudieron confirmar los datos del negocio.'};
   setData(d=>({...d,businessName:updated.name,phone:updated.phone??''}));
   return {ok:true};
  }
 }),[data,ready,loadError,businessId,selectedProfessionalId]);
 return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
export function useAgenda(){const c=useContext(Ctx);if(!c)throw new Error('useAgenda debe usarse dentro de AgendaProvider');return c;}
export const money=(n:number)=>new Intl.NumberFormat('es-CL',{style:'currency',currency:'CLP',maximumFractionDigits:0}).format(n);
export const localDate=(d:Date)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
