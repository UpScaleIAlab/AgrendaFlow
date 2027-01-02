'use client';

export function DashboardLoading({ message = 'Preparando tu espacio de trabajo...' }: { message?: string }) {
  return (
    <main className="dashboard-loading grid min-h-[100svh] place-items-center px-5 py-10">
      <section
        className="dashboard-loading-shell w-full max-w-[410px] rounded-[28px] border border-[#E2E9E5] bg-white/90 px-6 py-9 text-center shadow-[0_22px_80px_rgba(23,43,58,0.09)] sm:px-10"
        role="status"
        aria-live="polite"
        aria-busy="true"
      >
        <div className="relative mx-auto grid h-[82px] w-[82px] place-items-center rounded-[25px] border border-[#D7E8DF] bg-[#F5F7F4] shadow-[0_8px_24px_rgba(39,138,97,0.10)]">
          <svg width="58" height="58" viewBox="0 0 64 64" fill="none" aria-hidden="true">
            <rect x="8" y="12" width="48" height="45" rx="11" fill="#FFFFFF" stroke="#174A4B" strokeWidth="3"/>
            <path d="M21 8V18M43 8V18" stroke="#174A4B" strokeWidth="4" strokeLinecap="round"/>
            <path d="M15 27H49" stroke="#DCEBE6" strokeWidth="3" strokeLinecap="round"/>
            <path d="M19 39L27 47L45 29" stroke="#079B55" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          <span className="dashboard-loading-spinner absolute -right-2 -top-2 h-6 w-6 rounded-full border-[3px] border-[#DCEBE6] border-t-[#278A61]" aria-hidden="true"/>
        </div>
        <p className="mt-5 text-[10px] font-bold uppercase tracking-[.22em] text-[#397D78]">FM Digital Growth</p>
        <h1 className="mt-3 text-[19px] font-semibold tracking-tight text-[#172B3A]">{message}</h1>
        <p className="mt-2 text-[12px] leading-5 text-[#718087]">
          Estamos preparando tus servicios, horarios y reservas.
        </p>
        <div className="mx-auto mt-7 h-1.5 w-full max-w-[240px] overflow-hidden rounded-full bg-[#DCEBE6]" aria-hidden="true">
          <span className="dashboard-loading-progress block h-full w-1/3 rounded-full bg-[#278A61]" />
        </div>
        <div className="mt-8 grid grid-cols-3 gap-3" aria-hidden="true">
          {[0, 1, 2].map((item) => (
            <div key={item} className="dashboard-loading-card h-[62px] rounded-2xl border border-[#E2E9E5] bg-[#F8FAF8]" />
          ))}
        </div>
        <div className="mt-3 space-y-2.5" aria-hidden="true">
          {[0, 1].map((item) => (
            <div key={item} className="dashboard-loading-card flex items-center gap-3 rounded-xl border border-[#E2E9E5] bg-[#F8FAF8] px-3 py-3">
              <span className="h-8 w-8 rounded-lg bg-[#E6EFEB]" />
              <span className="h-2 flex-1 rounded-full bg-[#E6EFEB]" />
              <span className="h-2 w-10 rounded-full bg-[#E6EFEB]" />
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
