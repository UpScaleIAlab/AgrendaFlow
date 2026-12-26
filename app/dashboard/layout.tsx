import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { BusinessInitializer } from '@/components/business-initializer';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: business, error: businessError } = await supabase
    .from('businesses')
    .select('id,name,slug,phone,trial_ends_at,subscription_status,subscription_period_end')
    .eq('owner_id', user.id)
    .maybeSingle();

  // Fail closed: an unreadable or missing tenant must never fall through to
  // protected dashboard content. Access state is read from the owner-scoped row;
  // the tenant authorization helper itself is kept outside the exposed API.
  if (businessError || !business) redirect('/cuenta-expirada');
  if (business.subscription_status === 'expired') redirect('/cuenta-expirada');

  return <>{business && <BusinessInitializer business={business} />}{children}</>;
}
