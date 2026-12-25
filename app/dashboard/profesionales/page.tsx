'use client';
import { useState } from 'react';
import { AppShell } from '@/components/app-shell';
import { useAgenda } from '@/components/agenda-provider';
import { BriefcaseBusiness, Plus, Check, Pause, Play, CalendarDays } from 'lucide-react';

export default function ProfessionalsPage(){
 const {data,selectedProfessionalId,selectProfessional,saveProfessional,setProfessionalActive}=useAgenda();
 const [name,setName]=useState('');
 const [error,setError]=useState('');
 const [saving,setSaving]=useState(false);
 const primary=data.professionals.find(p=>p.isDefault&&p.active)||data.professionals.find(p=>p.active);
 const shown=data.plan==='premium'?data.professionals:[...(primary?[primary]:[])];
 const submit=async()=>{
  if(saving)return;
  setSaving(true);setError('');
  try{const result=await saveProfessional(name);if(!result.ok){setError(result.message||'No se pudo agregar el profesional.');return}setName('')}
  finally{setSaving(false)}
 };
 const toggle=async(id:string,active:boolean)=>{
  setError('');
  const result=await setProfessionalActive(id,active);
  if(!result.ok)setError(result.message||'No se pudo actualizar el profesional.');
 };
 return <AppShell>
  <div className="mb-8">
   <div className="eyebrow">Equipo y disponibilidad</div>
   <h1 className="mt-2 text-2xl font-semibold tracking-[-.045em] sm:text-[32px]">Profesionales</h1>
   <p className="mt-2 text-[13px] text-[#718087]">Cada profesional puede tener su propio horario, bloqueos y reservas.</p>
  </div>
  {data.plan==='free'&&<section className="panel mb-5 p-5 sm:p-6">
   <div className="flex items-start gap-3">
    <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#DCEBE6] text-[#397D78]"><BriefcaseBusiness size={20}/></div>
    <div className="min-w-0">
     <div className="text-[14px] font-semibold">Tu plan Free incluye 1 profesional</div>
     <p className="mt-2 text-[12px] leading-6 text-[#718087]">Puedes administrar una agenda con sus horarios, bloqueos y reservas sin límite de tiempo. Premium agrega profesionales con agendas independientes, permite asignar reservas a cada persona y oculta la marca FM Digital Growth de la página pública.</p>
     <p className="mt-3 text-[12px] font-semibold text-[#397D78]">Premium: $7.990 CLP al mes.</p>
    </div>
   </div>
  </section>}
  {data.plan==='premium'&&<section className="panel mb-5 p-5">
   <div className="text-[13px] font-semibold">Agregar profesional</div>
   <p className="mt-1 text-[11px] text-[#718087]">Al crearlo, tendrá una agenda propia y partirá con el horario semanal de la agenda principal. Puedes ajustarlo desde Horarios.</p>
   <div className="mt-4 flex flex-col gap-2 sm:flex-row">
    <input className="field min-w-0 flex-1" value={name} onChange={e=>setName(e.target.value)} maxLength={80} placeholder="Nombre del profesional" />
    <button onClick={()=>void submit()} disabled={saving||name.trim().length<2} className="btn-primary disabled:opacity-50"><Plus size={15}/>{saving?'Agregando...':'Agregar profesional'}</button>
   </div>
   {error&&<p role="alert" className="mt-3 text-[11px] text-[#a45f52]">{error}</p>}
  </section>}
  <section className="panel overflow-hidden">
   <div className="border-b border-[#E2E9E5] px-5 py-4">
    <h2 className="text-[13px] font-semibold">{data.plan==='premium'?'Equipo registrado':'Tu agenda'}</h2>
    <p className="mt-1 text-[10px] text-[#718087]">{data.plan==='premium'?data.professionals.length+' profesionales registrados': 'La agenda principal de tu negocio'}</p>
   </div>
   {shown.length?shown.map(person=>{
    const isSelected=person.id===selectedProfessionalId;
    const count=data.appointments.filter(a=>a.professionalId===person.id).length;
    return <div key={person.id} className="flex flex-wrap items-center gap-3 border-b border-[#E2E9E5] px-4 py-4 last:border-0 sm:px-5">
     <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#DCEBE6] text-[#397D78]"><BriefcaseBusiness size={17}/></div>
     <div className="min-w-[130px] flex-1">
      <div className="flex flex-wrap items-center gap-2 text-[12px] font-semibold">{person.name}{person.isDefault&&<span className="rounded-full bg-[#DCEBE6] px-2 py-1 text-[9px] font-medium text-[#397D78]">Principal</span>}{!person.active&&<span className="rounded-full bg-[#f4e9e5] px-2 py-1 text-[9px] text-[#a45f52]">Inactivo</span>}</div>
      <div className="mt-1 flex items-center gap-1 text-[10px] text-[#718087]"><CalendarDays size={12}/>{count} reservas registradas</div>
     </div>
     {data.plan==='premium'&&person.active&&<button onClick={()=>void selectProfessional(person.id)} disabled={isSelected} className="btn-secondary disabled:opacity-60">{isSelected?<><Check size={13}/>Agenda seleccionada</>:'Abrir agenda'}</button>}
     {data.plan==='premium'&&!person.isDefault&&<button onClick={()=>void toggle(person.id,!person.active)} className="rounded-full p-2 text-[#718087] hover:bg-[#DCEBE6]" title={person.active?'Desactivar profesional':'Activar profesional'}>{person.active?<Pause size={16}/>:<Play size={16}/>}</button>}
    </div>
   }):<div className="px-5 py-10 text-center text-[12px] text-[#718087]">No hay profesionales registrados.</div>}
  </section>
 </AppShell>
}
