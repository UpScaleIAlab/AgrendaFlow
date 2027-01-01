import { AppShell } from '@/components/app-shell';
import { PremiumUpgradeCard } from '@/components/premium-upgrade-card';
import { CreditCard, Sparkles } from 'lucide-react';

export const metadata = {
  title: 'Activar Premium | FM Digital Growth',
};

export default function PremiumPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-4xl">
        <div className="mb-7">
          <div className="eyebrow flex items-center gap-2">
            <Sparkles size={14} />
            Planes y beneficios
          </div>
          <div className="premium-page-title-wrap mt-2">
            <h1 className="text-2xl font-semibold tracking-[-.045em] sm:text-[32px]">
              Activar Premium
            </h1>
            <span className="premium-page-title-line" aria-hidden="true"/>
          </div>
          <p className="mt-2 max-w-2xl text-[13px] leading-6 text-[#718087]">
            Amplía tu agenda cuando tu negocio lo necesite. Elige el plan mensual de $7.990 CLP o el anual promocional de $90.000 CLP. Incluye servicios y profesionales sin límite, varias agendas independientes y página pública sin marca.
          </p>
        </div>
        <PremiumUpgradeCard />
        <section className="panel p-5 sm:p-6">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#172B3A]">
            <CreditCard size={16} className="text-[#397D78}" />
            ¿Qué incluye Premium?
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-[#F7F9F7] p-3">
              <div className="text-[12px] font-semibold text-[#172B3A]">Reservas sin límite</div>
              <p className="mt-1 text-[11px] leading-5 text-[#718087]">Administra las reservas de tu negocio sin el límite mensual del plan Free.</p>
            </div>
            <div className="rounded-xl bg-[#F7F9F7] p-3">
              <div className="text-[12px] font-semibold text-[#172B3A]">Servicios sin límite</div>
              <p className="mt-1 text-[11px] leading-5 text-[#718087]">Publica todos los servicios que necesites.</p>
            </div>
            <div className="rounded-xl bg-[#F7F9F7] p-3">
              <div className="text-[12px] font-semibold text-[#172B3A]">Profesionales y agendas independientes</div>
              <p className="mt-1 text-[11px] leading-5 text-[#718087]">Crea agendas propias para cada integrante de tu equipo.</p>
            </div>
            <div className="rounded-xl bg-[#F7F9F7] p-3">
              <div className="text-[12px] font-semibold text-[#172B3A]">Página pública sin marca</div>
              <p className="mt-1 text-[11px] leading-5 text-[#718087]">Muestra tu negocio sin la marca FM Digital Growth.</p>
            </div>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
