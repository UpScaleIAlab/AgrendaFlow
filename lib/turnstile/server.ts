type TurnstileResult = { valid: boolean; required: boolean; reason?: 'not_configured' | 'missing_token' | 'rejected' | 'provider_error' };

/**
 * Verify the one-time Cloudflare Turnstile token on the server before writes.
 * With no site key and no secret configured, the optional challenge is disabled.
 */
export async function verifyTurnstile(token: string | null, request: Request): Promise<TurnstileResult> {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const secret = process.env.TURNSTILE_SECRET_KEY;
  const required = Boolean(siteKey || secret);

  if (!required) return { valid: true, required: false };
  if (!siteKey || !secret) return { valid: false, required: true, reason: 'not_configured' };
  if (!token || token.length > 4096) return { valid: false, required: true, reason: 'missing_token' };

  try {
    const body = new URLSearchParams({ secret, response: token });
    const forwarded = request.headers.get('x-forwarded-for') || '';
    const remoteIp = forwarded.split(',')[0].trim();
    if (remoteIp && remoteIp.length < 64) body.set('remoteip', remoteIp);

    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      cache: 'no-store',
      signal: AbortSignal.timeout(3500),
    });
    if (!response.ok) return { valid: false, required: true, reason: 'provider_error' };

    const result = await response.json() as { success?: boolean; hostname?: string };
    if (!result.success) return { valid: false, required: true, reason: 'rejected' };

    const requestHost = (request.headers.get('x-forwarded-host') || request.headers.get('host') || '').split(',')[0].trim().toLowerCase();
    if (result.hostname && requestHost && result.hostname.toLowerCase() !== requestHost) {
      return { valid: false, required: true, reason: 'rejected' };
    }
    return { valid: true, required: true };
  } catch {
    return { valid: false, required: true, reason: 'provider_error' };
  }
}
