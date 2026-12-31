export type FmdgAnalyticsEvent =
  | 'sign_up'
  | 'login'
  | 'booking_requested'
  | 'premium_payment_link_opened'
  | 'premium_proof_submitted'
  | 'password_reset_requested';

type SafeParameters = {
  plan_period?: 'monthly' | 'annual';
  method?: 'email' | 'public_link';
};

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
  }
}

const CONSENT_KEY = 'fmdg:privacy-consent:v1';

function readConsent(): { analytics: boolean; marketing: boolean } | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CONSENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<{ analytics: boolean; marketing: boolean }>;
    return { analytics: parsed.analytics === true, marketing: parsed.marketing === true };
  } catch {
    return null;
  }
}

/**
 * Only generic commercial events and an explicit parameter allowlist are sent.
 * Never send names, email addresses, phone numbers, RUTs, notes, booking IDs or service IDs.
 */
export function trackFmdgEvent(name: FmdgAnalyticsEvent, parameters: SafeParameters = {}) {
  const consent = readConsent();
  const safe: Record<string, string> = {};
  if (parameters.plan_period === 'monthly' || parameters.plan_period === 'annual') safe.plan_period = parameters.plan_period;
  if (parameters.method === 'email' || parameters.method === 'public_link') safe.method = parameters.method;

  if (consent?.analytics && window.gtag) window.gtag('event', name, safe);

  if (consent?.marketing && window.fbq) {
    const pixelEvent =
      name === 'sign_up' ? 'CompleteRegistration' :
      name === 'booking_requested' ? 'Lead' :
      name === 'premium_payment_link_opened' ? 'InitiateCheckout' :
      null;
    if (pixelEvent) window.fbq('track', pixelEvent, safe);
  }
}
