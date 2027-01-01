import Link from 'next/link';
import { BrandLogo } from '@/components/brand-logo';

export function LegalDocument({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-[#F5F7F4] px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-4xl">
        <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <Link href="/"><BrandLogo compact /></Link>
          <Link href="/" className="text-xs font-semibold text-[#397D78] hover:underline">Volver a FM Digital Growth</Link>
        </header>
        <article className="panel p-5 sm:p-9">
          <p className="eyebrow">FM Digital Growth · AgendaFlow</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#172B3A] sm:text-4xl">{title}</h1>
          <p className="mt-3 text-xs text-[#718087]">Última actualización: {updated}</p>
          <div className="legal-content mt-8 space-y-7 text-[13px] leading-7 text-[#46595F] [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-[#172B3A] [&_h3]:mb-1 [&_h3]:mt-4 [&_h3]:font-semibold [&_h3]:text-[#294553] [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-6 [&_a]:font-semibold [&_a]:text-[#397D78] [&_a]:underline">
            {children}
          </div>
        </article>
        <footer className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-2 text-[11px] text-[#718087]">
          <Link href="/terminos" className="hover:text-[#397D78]">Términos y condiciones</Link>
          <Link href="/privacidad" className="hover:text-[#397D78]">Privacidad</Link>
          <Link href="/acuerdo-tratamiento" className="hover:text-[#397D78]">Acuerdo de tratamiento</Link>
          <a href="mailto:contacto.fmdigital@gmail.com" className="hover:text-[#397D78]">Contacto</a>
        </footer>
      </div>
    </main>
  );
}
