'use client';
import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Bell,CalendarClock,CheckCheck,X,ArrowUpRight} from 'lucide-react';
import {createClient} from '@/lib/supabase/client';
import {PushNotificationsControl} from '@/components/push-notifications-control';
type AppointmentStatus='pending'|'confirmed'|'completed'|'cancelled';
type Notice={id:string;appointment_id:string;customer_name:string;customer_phone:string;service_name:string;starts_at:string;created_at:string;read_at:string|null;appointment_status:AppointmentStatus|null;professional_id:string|null};
const statusText:Record<AppointmentStatus,string>={pending:'Reserva por confirmar',confirmed:'Reserva confirmada',completed:'Reserva completada',cancelled:'Reserva cancelada'};
const dateTime=(v:string)=>new Intl.DateTimeFormat('es-CL',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'America/Santiago'}).format(new Date(v));
export function NotificationBell({businessId}:{businessId:string}){
 const [items,setItems]=useState<Notice[]>([]);const [incoming,setIncoming]=useState<Notice|null>(null);const [open,setOpen]=useState(false);const [busy,setBusy]=useState(false);const [mounted,setMounted]=useState(false);const bellRef=useRef<HTMLButtonElement>(null);const [panelPosition,setPanelPosition]=useState({top:96,left:12,width:360,maxHeight:480});
 useEffect(()=>setMounted(true),[]);useEffect(()=>{if(!incoming)return;const id=incoming.id;const timer=window.setTimeout(()=>setIncoming(current=>current?.id===id?null:current),10000);return()=>window.clearTimeout(timer)},[incoming]);
 const togglePanel=()=>{if(open){setOpen(false);return;}const rect=bellRef.current?.getBoundingClientRect();const width=Math.min(380,window.innerWidth-24);const left=rect?Math.max(12,Math.min(rect.right-width,window.innerWidth-width-12)):12;const top=rect?Math.max(12,Math.min(rect.bottom+8,window.innerHeight-180)):88;setPanelPosition({top,left,width,maxHeight:Math.max(120,window.innerHeight-top-12)});setOpen(true)};
 const unread=items.filter(n=>!n.read_at).length;
 const refresh=async(id:string)=>{const supabase=createClient();const {data,error}=await supabase.from('appointment_notifications').select('id,appointment_id,customer_name,customer_phone,service_name,starts_at,created_at,read_at').eq('business_id',id).order('created_at',{ascending:false}).limit(30);if(error||!data)return;const appointmentIds=[...new Set(data.map(n=>n.appointment_id).filter(Boolean))];let statusById:Record<string,AppointmentStatus>={};let professionalById:Record<string,string>={};if(appointmentIds.length){const {data:appointments}=await supabase.from('appointments').select('id,status,professional_id').in('id',appointmentIds);statusById=Object.fromEntries((appointments||[]).map(a=>[a.id,a.status as AppointmentStatus]));professionalById=Object.fromEntries((appointments||[]).filter(a=>a.professional_id).map(a=>[a.id,a.professional_id as string]));}setItems(data.map(n=>({...n,appointment_status:statusById[n.appointment_id]||null,professional_id:professionalById[n.appointment_id]||null})) as Notice[])};
 useEffect(()=>{
  if(!businessId)return;
  let alive=true;
  let channel:any;
  let timer:number|undefined;
  const supabase=createClient();
  const syncWhenVisible=()=>{if(document.visibilityState==='visible')void refresh(businessId)};
  const init=async()=>{
   await refresh(businessId);
   if(!alive)return;
   channel=supabase.channel('appointment-notifications-'+businessId)
    .on('postgres_changes',{event:'INSERT',schema:'public',table:'appointment_notifications',filter:'business_id=eq.'+businessId},payload=>{
     const noticeId=String((payload.new as {id?:unknown})?.id||'');
     if(!noticeId||document.visibilityState!=='visible')return;
     void (async()=>{
      const {data:notice,error}=await supabase.from('appointment_notifications').select('id,appointment_id,customer_name,customer_phone,service_name,starts_at,created_at,read_at').eq('id',noticeId).eq('business_id',businessId).maybeSingle();
      if(error||!notice||!alive)return;
      const {data:appointment}=await supabase.from('appointments').select('status,professional_id').eq('id',notice.appointment_id).eq('business_id',businessId).maybeSingle();
      if(!alive)return;
      setOpen(false);
      setIncoming({...notice,appointment_status:appointment?.status||null,professional_id:appointment?.professional_id||null} as Notice);
      void refresh(businessId);
     })();
    })
    .on('postgres_changes',{event:'UPDATE',schema:'public',table:'appointments',filter:'business_id=eq.'+businessId},()=>void refresh(businessId))
    .subscribe();
   timer=window.setInterval(()=>{if(document.visibilityState==='visible')void refresh(businessId)},60000);
   window.addEventListener('focus',syncWhenVisible);
   document.addEventListener('visibilitychange',syncWhenVisible);
  };
  void init();
  return()=>{
   alive=false;
   if(channel)void supabase.removeChannel(channel);
   if(timer)window.clearInterval(timer);
   window.removeEventListener('focus',syncWhenVisible);
   document.removeEventListener('visibilitychange',syncWhenVisible);
  };
 },[businessId]);
 const openNotice=async(n:Notice)=>{setIncoming(null);setOpen(false);const supabase=createClient();if(!n.read_at){const readAt=new Date().toISOString();await supabase.from('appointment_notifications').update({read_at:readAt}).eq('id',n.id).eq('business_id',businessId);setItems(prev=>prev.map(x=>x.id===n.id?{...x,read_at:readAt}:x))}const day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(n.starts_at));const params=new URLSearchParams({date:day,appointment:n.appointment_id});if(n.professional_id)params.set('professional',n.professional_id);window.location.assign('/dashboard?'+params.toString())};
 const markAll=async()=>{if(!unread)return;setBusy(true);const supabase=createClient();const readAt=new Date().toISOString();const ids=items.filter(n=>!n.read_at).map(n=>n.id);if(ids.length){await supabase.from('appointment_notifications').update({read_at:readAt}).eq('business_id',businessId).in('id',ids);setItems(prev=>prev.map(n=>n.read_at?n:{...n,read_at:readAt}))}setBusy(false)};
 return <div className="relative"><button type="button" aria-label={unread?'Notificaciones: '+unread+' sin leer':'Notificaciones'} title="Notificaciones" onClick={togglePanel} ref={bellRef} className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[#E2E9E5] text-[#294553] transition hover:border-[#397D78]"><Bell size={17}/>{unread>0&&<span className="absolute -right-1 -top-1 grid min-h-[17px] min-w-[17px] place-items-center rounded-full bg-[#397D78] px-1 text-[9px] font-bold text-white">{unread>99?'99+':unread}</span>}</button>
 {open&&mounted&&createPortal(<><button aria-label="Cerrar notificaciones" className="fixed inset-0 z-[9998] cursor-default" onClick={()=>setOpen(false)}/><section role="dialog" aria-label="Panel de notificaciones" className="notification-panel fixed z-[9999] overflow-hidden rounded-2xl border border-[#DDE7E2] bg-white shadow-xl" style={{top:panelPosition.top,left:panelPosition.left,width:panelPosition.width,maxHeight:panelPosition.maxHeight}}><header className="flex items-center justify-between gap-2 border-b border-[#E2E9E5] px-4 py-3"><div className="min-w-0"><h2 className="text-sm font-semibold text-[#172B3A]">Notificaciones</h2><p className="text-[10px] text-[#718087]">{unread?unread+" sin revisar":"Estás al día"}</p></div><button onClick={()=>void markAll()} disabled={!unread||busy} className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-[#397D78] disabled:opacity-40"><CheckCheck size={13}/> Leer todas</button></header><div className="notification-list overflow-y-auto overscroll-contain" style={{maxHeight:panelPosition.maxHeight-58}}><PushNotificationsControl/>{items.length?items.map(n=><button key={n.id} onClick={()=>void openNotice(n)} className={"notification-item block min-h-11 w-full border-b border-[#E2E9E5] px-4 py-3 text-left last:border-0 hover:bg-[#F5F7F4] "+(n.read_at?"notification-item-read bg-white":"notification-item-unread bg-[#F0F7F4]")}><div className="flex items-start gap-2"><CalendarClock size={16} className="mt-0.5 shrink-0 text-[#397D78]"/><div className="min-w-0 flex-1"><div className="flex items-center gap-2"><span className="truncate text-[12px] font-semibold text-[#172B3A]">{n.customer_name}</span>{!n.read_at&&<span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#397D78]"/>}</div><p className="mt-0.5 text-[10px] text-[#718087]">{n.customer_phone}</p><p className="mt-1 text-[11px] font-medium text-[#294553]">{n.service_name}</p><p className="mt-1 text-[10px] capitalize text-[#718087]">{dateTime(n.starts_at)}</p><p className="mt-1 text-[9px] font-semibold text-[#397D78]">{n.appointment_status?statusText[n.appointment_status]:"Estado no disponible"} · Ver en agenda →</p></div></div></button>):<div className="px-5 py-8 text-center"><Bell size={22} className="mx-auto mb-2 text-[#A9D1C7]"/><p className="text-xs font-medium text-[#172B3A]">Todavía no hay notificaciones</p><p className="mt-1 text-[10px] text-[#718087]">Aquí aparecerán las nuevas solicitudes de reserva.</p></div>}</div></section></>,document.body)}
 {incoming&&mounted&&createPortal(<aside role="status" aria-live="polite" className="notification-toast fixed z-[9997] rounded-2xl border border-[#DDE7E2] bg-white p-4 shadow-2xl"><div className="flex items-start gap-3"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#DCEBE6] text-[#286B58]"><Bell size={19}/></div><div className="min-w-0 flex-1"><p className="text-[10px] font-bold uppercase tracking-[.12em] text-[#397D78]">Nueva reserva</p><p className="mt-1 break-words text-[14px] font-semibold text-[#172B3A]">{incoming.customer_name}</p><p className="mt-0.5 break-words text-[12px] text-[#53666A]">{incoming.service_name} · {dateTime(incoming.starts_at)}</p><button type="button" onClick={()=>void openNotice(incoming)} className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#172B3A] px-4 py-2.5 text-[12px] font-semibold text-white transition hover:bg-[#24465A]">Abrir agenda <ArrowUpRight size={15}/></button></div><button type="button" aria-label="Cerrar alerta de reserva" onClick={()=>setIncoming(null)} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[#718087] hover:bg-[#F5F7F4]"><X size={17}/></button></div></aside>,document.body)}</div>
}
