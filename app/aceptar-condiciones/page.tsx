'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { BrandLogo } from '@/components/brand-logo';
import { LEGAL_VERSIONS } from '@/lib/legal-versions';

export default function AcceptLegalTermsPage() {
  const router = useRouter();
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function prepare() {
      try {
        const supabase = createClient();
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        if (userError || !user) { router.replace('/login'); return; }

        let { data: business, error: businessError } = await supabase
          .from('businesses').select('id').eq('owner_id', user.id).maybeSingle();
        if (businessError) throw businessError;

        if (!business) {
          const businessName = String(user.user_metadata?.business_name || 'Mi negocio').trim() || 'Mi negocio';
          const sector = String(user.user_metadata?.sector || 'independent');
          const slugBase = businessName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'negocio';
          const created = await supabase.from('businesses')
            .upsert({ owner_id: user.id, name: businessName, slug: slugBase, sector }, { onConflict: 'owner_id' })
            .select('id').single();
          if (created.error && created.error.code !== '23505') throw created.error;
          if (created.data) business = created.data;
          if (!business) {
            const retry = await supabase.from('businesses').select('id').eq('owner_id', user.id).single();
            if (retry.error) throw retry.error;
            business = retry.data;
          }
        }

        const accepted = await supabase.from('business_legal_acceptances')
          .select('id').eq('business_id', business.id)
          .eq('terms_version', LEGAL_VERSIONS.terms)
          .eq('privacy_version', LEGAL_VERSIONS.privacy)
          .eq('dpa_version', LEGAL_VERSIONS.dpa)
          .maybeSingle();
        if (accepted.error) throw accepted.error;
        if (accepted.data) { router.replace('/dashboard'); return; }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'No pudimos verificar las condiciones.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void prepare();
    return () => { active = false; };
  }, [router]);

  async function accept() {
    if (!termsAccepted || !privacyAccepted || saving) return;
    setSaving(true);
    setError('');
    try {
      const supabase = createClient();
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) throw new Error('Tu sesión venció. Inicia sesión nuevamente.');

      const { error: acceptError } = await supabase.rpc('accept_business_legal_terms', {
        p_terms_version: LEGAL_VERSIONS.terms,
        p_privacy_version: LEGAL_VERSIONS.privacy,
        p_dpa_version: LEGAL_VERSIONS.dpa,
      });

      if (acceptError) {
        const code = (acceptError as { code?: string }).code;
        if (code === '22023') {
          throw new Error('Los documentos legales cambiaron. Recarga esta página y vuelve a aceptar las condiciones vigentes.');
        }
        if (code === '42501') {
          throw new Error('Tu sesión no está activa. Inicia sesión nuevamente y vuelve a intentarlo.');
        }
        if (code === 'P0002') {
          throw new Error('No encontramos un negocio asociado a tu cuenta. Contacta a soporte para completar tu registro.');
        }
        if (code === '55000') {
          throw new Error('Las condiciones legales no están disponibles temporalmente. Inténtalo más tarde.');
        }
        throw new Error('No pudimos guardar tu aceptación. Revisa tu conexión e inténtalo nuevamente.');
      }

      router.replace('/dashboard');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos guardar tu aceptación.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#F5F7F4] p-4">
      <section className="panel w-full max-w-xl p-6 sm:p-9">
        <BrandLogo compact className="mx-auto mb-6 w-[190px]" />
        <p className="eyebrow text-center">Actualización legal</p>
        <h1 className="mt-2 text-center text-2xl font-semibold tracking-tight text-[#172B3A]">Revisa y acepta las condiciones para continuar</h1>
        <p className="mt-3 text-center text-sm leading-6 text-[#718087]">Para utilizar AgendaFlow, el titular de cada negocio debe aceptar los términos, la política de privacidad y el acuerdo de tratamiento de datos. La aceptación quedará registrada con la fecha y las versiones de los documentos.</p>
        {loading ? <p className="mt-7 text-center text-sm text-[#718087]">Verificando tu cuenta...</p> : (
          <div className="mt-7 space-y-4">
            <label className="flex items-start gap-3 rounded-xl border border-[#DDE7E2] bg-white p-4 text-xs leading-5 text-[#294553]">
              <input type="checkbox" checked={termsAccepted} onChange={e => setTermsAccepted(e.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-[#397D78]" />
              <span>He leído y acepto los <Link href="/terminos" target="_blank" className="font-semibold text-[#397D78] underline">Términos y condiciones</Link> y el <Link href="/acuerdo-tratamiento" target="_blank" className="font-semibold text-[#397D78] underline">Acuerdo de tratamiento de datos</Link>. Declaro que estoy facultado para aceptar este mandato por el negocio asociado a mi cuenta.</span>
            </label>
            <label className="flex items-start gap-3 rounded-xl border border-[#DDE7E2] bg-white p-4 text-xs leading-5 text-[#294553]">
              <input type="checkbox" checked={privacyAccepted} onChange={e => setPrivacyAccepted(e.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-[#397D78]" />
              <span>He leído la <Link href="/privacidad" target="_blank" className="font-semibold text-[#397D78] underline">Política de privacidad</Link> y comprendo el tratamiento de los datos de cuenta y de reservas descrito allí.</span>
            </label>
            {error && <p role="alert" className="rounded-xl bg-[#f8eae7] p-3 text-xs text-[#9c5147]">{error}</p>}
            <button type="button" onClick={() => void accept()} disabled={!termsAccepted || !privacyAccepted || saving} className="btn-primary w-full justify-center disabled:opacity-50">{saving ? 'Guardando aceptación...' : 'Aceptar y continuar'}</button>
            <p className="text-center text-[10px] leading-5 text-[#929b98]">La aceptación es necesaria para continuar usando el área privada de AgendaFlow. Puedes consultar los documentos nuevamente desde los enlaces públicos.</p>
          </div>
        )}
      </section>
    </main>
  );
}
