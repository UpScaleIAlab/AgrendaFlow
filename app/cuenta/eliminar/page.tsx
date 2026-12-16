'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, ArrowLeft, LoaderCircle, ShieldCheck, Trash2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { BrandLogo } from '@/components/brand-logo';

export default function DeleteAccountPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function loadUser() {
      const { data: { user }, error: authError } = await createClient().auth.getUser();
      if (!active) return;
      if (authError || !user?.email) {
        router.replace('/login');
        return;
      }
      setEmail(user.email);
      setLoading(false);
    }
    void loadUser();
    return () => { active = false; };
  }, [router]);

  async function deleteAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');

    if (confirmation !== 'ELIMINAR') {
      setError('Escribe ELIMINAR para confirmar la acción.');
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      const { error: reauthError } = await supabase.auth.signInWithPassword({ email, password });
      if (reauthError) throw new Error('La contraseña no es correcta. No se eliminó ningún dato.');

      const response = await fetch('/api/account/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmation }),
      });
      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(result.error || 'No pudimos completar la eliminación de tu cuenta.');
      }

      await supabase.auth.signOut().catch(() => undefined);
      window.location.assign('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos completar la eliminación de tu cuenta.');
      setBusy(false);
    }
  }

  if (loading) {
    return <main className="grid min-h-screen place-items-center bg-[#F5F7F4] p-5"><div className="panel flex items-center gap-3 p-6 text-sm text-[#718087]"><LoaderCircle className="animate-spin" size={18}/> Verificando tu cuenta...</div></main>;
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#F5F7F4] p-4 sm:p-6">
      <section className="panel w-full max-w-xl p-5 sm:p-8">
        <BrandLogo compact className="mx-auto mb-7 w-[190px]"/>
        <Link href="/dashboard/configuracion" className="mb-6 inline-flex items-center gap-2 text-xs font-semibold text-[#397D78]">
          <ArrowLeft size={14}/> Volver a configuración
        </Link>

        <div className="flex items-start gap-3">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#f8eae7] text-[#a45f52]">
            <AlertTriangle size={21}/>
          </div>
          <div>
            <p className="eyebrow">Acción irreversible</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#172B3A]">Eliminar mi cuenta y mis datos</h1>
          </div>
        </div>

        <p className="mt-4 text-sm leading-6 text-[#718087]">
          Se eliminarán tu usuario y los datos asociados al negocio: servicios, horarios, clientes, reservas, notificaciones, referidos y archivos como el logo. Esta acción no se puede deshacer.
        </p>

        <div className="danger-zone mt-5 rounded-xl border border-[#ead5d0] bg-[#fdf5f3] p-4 text-xs leading-5 text-[#8f5148]">
          <div className="flex items-center gap-2 font-semibold"><ShieldCheck size={15}/> Protección antes de eliminar</div>
          <p className="mt-1">Si existe una suscripción de Mercado Pago vinculada, primero intentaremos cancelarla. Si no se puede verificar la cancelación, detendremos la eliminación para evitar que sigan generándose cobros.</p>
        </div>

        <form onSubmit={deleteAccount} className="mt-6 space-y-4">
          <label className="block text-[11px] font-semibold text-[#294553]">
            Cuenta que se eliminará
            <input readOnly className="field mt-1.5 opacity-80" value={email}/>
          </label>
          <label className="block text-[11px] font-semibold text-[#294553]">
            Confirma tu contraseña actual
            <input required type="password" autoComplete="current-password" className="field mt-1.5" value={password} onChange={event => setPassword(event.target.value)}/>
          </label>
          <label className="block text-[11px] font-semibold text-[#294553]">
            Escribe ELIMINAR para confirmar
            <input required autoComplete="off" className="field mt-1.5" value={confirmation} onChange={event => setConfirmation(event.target.value.toUpperCase())} placeholder="ELIMINAR"/>
          </label>

          {error && <p role="alert" className="rounded-xl bg-[#f8eae7] p-3 text-xs text-[#9c5147]">{error}</p>}

          <button type="submit" disabled={busy || confirmation !== 'ELIMINAR' || password.length === 0} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#9c5147] px-5 py-3 text-xs font-semibold text-white transition hover:bg-[#854238] disabled:cursor-not-allowed disabled:opacity-50">
            {busy ? <LoaderCircle className="animate-spin" size={15}/> : <Trash2 size={15}/>}
            {busy ? 'Procesando eliminación...' : 'Eliminar permanentemente mi cuenta'}
          </button>
        </form>
      </section>
    </main>
  );
}
