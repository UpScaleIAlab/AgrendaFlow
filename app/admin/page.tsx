import { redirect } from 'next/navigation';
import { getPlatformAdminContext } from '@/lib/admin';
import { AdminPanel } from '@/components/admin-panel';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const context = await getPlatformAdminContext();
  if (!context.user) redirect('/dashboard');

  if (!context.admin) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#F4F7F4] p-5">
        <section className="panel w-full max-w-xl p-6">
          <h1 className="text-xl font-semibold text-[#172B3A]">Acceso administrativo reconocido</h1>
          <p className="mt-2 text-sm leading-6 text-[#718087]">
            Tu cuenta tiene permisos de administración, pero el servidor todavía no tiene disponible la clave privada necesaria para consultar y gestionar los negocios.
          </p>
          <p className="mt-3 rounded-xl bg-[#FBF7ED] p-3 text-xs text-[#80653D]">
            {context.error || 'Revisa la configuración de Vercel Preview.'}
          </p>
          <a href="/dashboard" className="btn-secondary mt-4 inline-flex">Volver al dashboard</a>
        </section>
      </main>
    );
  }

  return <AdminPanel />;
}
