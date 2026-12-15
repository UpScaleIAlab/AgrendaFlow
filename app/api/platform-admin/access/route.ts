import { NextResponse } from 'next/server';
import { getPlatformAdminContext } from '@/lib/platform-admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const context = await getPlatformAdminContext();
    return NextResponse.json({ isPlatformAdmin: Boolean(context) });
  } catch (error) {
    console.error('Platform admin access check failed:', error);
    return NextResponse.json({ isPlatformAdmin: false }, { status: 500 });
  }
}
