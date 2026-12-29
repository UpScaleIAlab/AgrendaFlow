import { NextResponse } from 'next/server';
import { getPlatformAdminContext } from '@/lib/admin';

export const runtime = 'nodejs';

export async function GET() {
  const context = await getPlatformAdminContext();
  return NextResponse.json({ isAdmin: Boolean(context.user && context.admin) });
}
