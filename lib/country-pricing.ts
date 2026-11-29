export const COUNTRY_PRICING = {
  CL: { code: 'CL', name: 'Chile', flag: '🇨🇱', currency: 'CLP', price: 7990, locale: 'es-CL', timezone: 'America/Santiago', paymentAvailable: true },
  PE: { code: 'PE', name: 'Perú', flag: '🇵🇪', currency: 'PEN', price: 26.9, locale: 'es-PE', timezone: 'America/Lima', paymentAvailable: false },
  MX: { code: 'MX', name: 'México', flag: '🇲🇽', currency: 'MXN', price: 159, locale: 'es-MX', timezone: 'America/Mexico_City', paymentAvailable: false },
  ES: { code: 'ES', name: 'España', flag: '🇪🇸', currency: 'EUR', price: 7.9, locale: 'es-ES', timezone: 'Europe/Madrid', paymentAvailable: false },
} as const;

export type CountryCode = keyof typeof COUNTRY_PRICING;

export function isCountryCode(value: unknown): value is CountryCode {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(COUNTRY_PRICING, value);
}

export function getCountryPricing(value: unknown) {
  const code: CountryCode = isCountryCode(value) ? value : 'CL';
  return COUNTRY_PRICING[code];
}

export function formatSubscriptionPrice(value: unknown) {
  const country = getCountryPricing(value);
  return new Intl.NumberFormat(country.locale, {
    style: 'currency',
    currency: country.currency,
    minimumFractionDigits: country.currency === 'CLP' || country.currency === 'MXN' ? 0 : 2,
    maximumFractionDigits: country.currency === 'CLP' || country.currency === 'MXN' ? 0 : 2,
  }).format(country.price);
}
