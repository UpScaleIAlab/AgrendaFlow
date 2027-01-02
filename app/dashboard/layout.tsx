import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { AgendaProvider } from '@/components/agenda-provider';
import { BusinessInitializer } from '@/components/business-initializer';
import { DashboardLoading } from '@/components/dashboard-loading';
import { LEGAL_VERSIONS } from '@/lib/legal-versions';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<DashboardLoading message="Comprobando tu acceso y preparando tu espacio..." />}>
      <ProtectedDashboard>{children}</ProtectedDashboard>
    </Suspense>
  );
}

async function ProtectedDashboard({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();

  // The proxy already refreshes/verifies the session. getClaims verifies the JWT
  // without an additional Auth user lookup for every protected navigation.
  const { data: claimData, error: claimsError } = await supabase.auth.getClaims();
  const userId = typeof claimData?.claims?.sub === 'string' ? claimData.claims.sub : null;
  if (claimsError || !userId) redirect('/login');

  const { data: business, error: businessError } = await supabase
    .from('businesses')
    .select('id,name,slug,phone,logo_url,sector,subscription_status,trial_ends_at,subscription_period_end')
    .eq('owner_id', userId)
    .maybeSingle();

  if (businessError || !business) redirect('/cuenta-expirada');
  if (business.subscription_status === 'expired') redirect('/cuenta-expirada');

  const { data: legalAcceptance, error: legalAcceptanceError } = await supabase
    .from('business_legal_acceptances')
    .select('id')
    .eq('business_id', business.id)
    .eq('terms_version', LEGAL_VERSIONS.terms)
    .eq('privacy_version', LEGAL_VERSIONS.privacy)
    .eq('dpa_version', LEGAL_VERSIONS.dpa)
    .maybeSingle();

  if (legalAcceptanceError || !legalAcceptance) redirect('/aceptar-condiciones');

  return (
    <AgendaProvider initialBusiness={business}>
      <BusinessInitializer business={business} />
      {children}
    </AgendaProvider>
  );
}
