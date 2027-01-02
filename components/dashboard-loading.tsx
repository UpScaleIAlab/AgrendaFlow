'use client';
import { BrandLogo } from '@/components/brand-logo';

export function DashboardLoading({ message = 'Preparando tu espacio de trabajo...' }: { message?: string }) {
  return (
    <main className="dashboard-loading grid min-h-[100svh] place-items-center bg-[#F5F7F4] px-5 py-12">
      <section className="w-full max-w-[520px] text-center" aria-live="polite" aria-busy="true">
        <BrandLogo className="mx-auto w-[210px] max-w-[75vw]" />
        <div className="mx-auto mt-9 h-1.5 w-full max-w-[240px] overflow-hidden rounded-full bg-[#DCEBE6]">
          <span className="dashboard-loading-progress block h-full w-1/3 rounded-full bg-[#278A61]" />
        </div>
        <h1 className="mt-6 text-base font-semibold tracking-tight text-[#172B3A]">{message}</h1>
        <p className="mt-2 text-sm text-[#718087]">Estamos sincronizando tus servicios, horarios y reservas.</p>
        <div className="mt-9 grid grid-cols-3 gap-3" aria-hidden="true">
          {[0, 1, 2].map((item) => (
            <div key={item} className="dashboard-loading-card h-[76px] animate-pulse rounded-2xl border border-[#E2E9E5] bg-white" />
          ))}
        </div>
        <div className="mt-4 space-y-3" aria-hidden="true">
          {[0, 1, 2].map((item) => (
            <div key={item} className="dashboard-loading-card flex items-center gap-3 rounded-xl border border-[#E2E9E5] bg-white px-4 py-4">
              <span className="h-9 w-9 animate-pulse rounded-xl bg-[#E6EFEB]" />
              <span className="h-2.5 flex-1 animate-pulse rounded-full bg-[#E6EFEB]" />
              <span className="h-2.5 w-12 animate-pulse rounded-full bg-[#E6EFEB]" />
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
