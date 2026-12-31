import { redirect } from 'next/navigation';

// Platform-wide administration is not part of the normal Agenda workflow.
// Permanent testing access is provided by the owner's internal business status.
export default function AdminPage() {
  redirect('/dashboard');
}
