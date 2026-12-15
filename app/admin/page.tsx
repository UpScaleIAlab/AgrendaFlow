import { redirect } from 'next/navigation';
import { getPlatformAdminContext } from '@/lib/platform-admin';
import { PlatformAdminDashboard } from '@/components/platform-admin-dashboard';

export const dynamic = 'force-dynamic';

export default async function PlatformAdminPage() {
  const context = await getPlatformAdminContext();

  if (!context) {
    redirect('/dashboard');
  }

  return <PlatformAdminDashboard adminEmail={context.user.email || 'Administrador'} />;
}
