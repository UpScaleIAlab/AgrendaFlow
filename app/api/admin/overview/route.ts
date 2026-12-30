import { NextResponse } from 'next/server';
import { getPlatformAdminContext } from '@/lib/admin';

export const runtime = 'nodejs';

export async function GET() {
  const context = await getPlatformAdminContext();
  if (!context.user || !context.admin) {
    return NextResponse.json({ error: context.error || 'No autorizado.' }, { status: 403 });
  }

  try {
    const admin = context.admin;
    const [businessResult, requestResult, referralResult, auditResult, settingsResult] = await Promise.all([
      admin
        .from('businesses')
        .select('id,owner_id,name,slug,sector,subscription_status,subscription_period_end,subscription_price,created_at')
        .order('created_at', { ascending: false }),
      admin
        .from('manual_payment_requests')
        .select('id,business_id,owner_id,amount_clp,plan_period,currency_code,status,proof_bucket,proof_path,payment_reference,customer_note,admin_note,created_at,reviewed_at,approved_period_start,approved_period_end,businesses(name,slug,owner_id,subscription_status)')
        .order('created_at', { ascending: false })
        .limit(100),
      admin
        .from('business_referrals')
        .select('id,referrer_business_id,referred_business_id,referral_code,status,created_at,qualified_at')
        .order('created_at', { ascending: false })
        .limit(100),
      admin
        .from('platform_admin_audit_log')
        .select('id,actor_user_id,business_id,action,previous_status,new_status,created_at')
        .order('created_at', { ascending: false })
        .limit(50),
      admin
        .from('platform_settings')
        .select('mercadopago_subscription_url,mercadopago_annual_subscription_url,updated_at,updated_by')
        .eq('id', 1)
        .maybeSingle(),
    ]);

    const errors = [businessResult.error, requestResult.error, referralResult.error, auditResult.error, settingsResult.error].filter(Boolean);
    if (errors.length) {
      console.error('Admin overview query failed:', errors);
      return NextResponse.json({ error: 'No pudimos cargar los datos administrativos.' }, { status: 500 });
    }

    const users = new Map<string, { email: string | null; created_at: string | null }>();
    let page = 1;
    while (true) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) throw error;
      for (const authUser of data.users) {
        users.set(authUser.id, { email: authUser.email || null, created_at: authUser.created_at || null });
      }
      if (data.users.length < 1000) break;
      page += 1;
    }

    const businesses = (businessResult.data || []).map((business: any) => ({
      ...business,
      email: users.get(business.owner_id)?.email || null,
      owner_created_at: users.get(business.owner_id)?.created_at || null,
    }));

    const paymentRequests = await Promise.all((requestResult.data || []).map(async (item: any) => {
      const { data: signed, error } = await admin.storage
        .from(item.proof_bucket)
        .createSignedUrl(item.proof_path, 10 * 60);
      return {
        ...item,
        proof_url: error ? null : signed?.signedUrl || null,
        business: Array.isArray(item.businesses) ? item.businesses[0] || null : item.businesses || null,
        owner_email: users.get(item.owner_id)?.email || null,
      };
    }));

    const referrals = (referralResult.data || []).map((referral: any) => ({
      ...referral,
      referrer: businesses.find((business: any) => business.id === referral.referrer_business_id)?.name || 'Negocio',
      referred: businesses.find((business: any) => business.id === referral.referred_business_id)?.name || 'Negocio',
    }));

    const pending = paymentRequests.filter((item: any) => item.status === 'pending').length;
    const now = Date.now();
    const premium = businesses.filter((business: any) =>
      business.subscription_status === 'internal' ||
      (business.subscription_status === 'active' && business.subscription_period_end &&
       new Date(business.subscription_period_end).getTime() > now)
    ).length;

    return NextResponse.json({
      stats: {
        businesses: businesses.length,
        free: businesses.filter((business: any) => business.subscription_status === 'free').length,
        premium,
        suspended: businesses.filter((business: any) => business.subscription_status === 'expired').length,
        pendingPayments: pending,
      },
      businesses,
      requests: paymentRequests,
      referrals,
      audit: auditResult.data || [],
      settings: settingsResult.data || { mercadopago_subscription_url: null, mercadopago_annual_subscription_url: null },
    });
  } catch (error) {
    console.error('Admin overview failed:', error);
    return NextResponse.json({ error: 'No pudimos cargar la administración.' }, { status: 500 });
  }
}
