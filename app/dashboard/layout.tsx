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

  // These checks are independent once the verified user ID is known.
  // Running them together removes one serial Supabase round trip on PWA launch.
  const [businessResult, legalAcceptanceResult] = await Promise.all([
    supabase
      .from('businesses')
      .select('id,name,slug,phone,logo_url,sector,subscription_status,trial_ends_at,subscription_period_end')
      .eq('owner_id', userId)
      .maybeSingle(),
    supabase
      .from('business_legal_acceptances')
      .select('id,business_id')
      .eq('owner_id', userId)
      .eq('terms_version', LEGAL_VERSIONS.terms)
      .eq('privacy_version', LEGAL_VERSIONS.privacy)
      .eq('dpa_version', LEGAL_VERSIONS.dpa)
      .maybeSingle(),
  ]);

  const { data: business, error: businessError } = businessResult;
  const { data: legalAcceptance, error: legalAcceptanceError } = legalAcceptanceResult;

  if (businessError || !business) redirect('/cuenta-expirada');
  if (business.subscription_status === 'expired') redirect('/cuenta-expirada');

  if (legalAcceptanceError || !legalAcceptance || legalAcceptance.business_id !== business.id) {
    redirect('/aceptar-condiciones');
  }

  return (
    <AgendaProvider initialBusiness={business}>
      <BusinessInitializer business={business} />
      {children}
    </AgendaProvider>
  );
}
