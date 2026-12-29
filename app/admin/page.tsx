import { redirect } from 'next/navigation';
import { getPlatformAdminContext } from '@/lib/admin';
import { AdminPanel } from '@/components/admin-panel';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const context = await getPlatformAdminContext();
  if (!context.user || !context.admin) redirect('/dashboard');
  return <AdminPanel />;
}
