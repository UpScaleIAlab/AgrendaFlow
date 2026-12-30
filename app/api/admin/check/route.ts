import { NextResponse } from 'next/server';
import { getPlatformAdminMembership } from '@/lib/admin';

export const runtime = 'nodejs';

export async function GET() {
  const membership = await getPlatformAdminMembership();
  return NextResponse.json(
    { isAdmin: membership.isAdmin },
    { status: membership.error && !membership.user ? 401 : 200 }
  );
}
