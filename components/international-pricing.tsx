import { COUNTRY_PRICING, formatSubscriptionPrice } from '@/lib/country-pricing';

export function InternationalPricing() {
  return (
    <section aria-labelledby="international-pricing-title" id="precios-internacionales" className="mx-auto max-w-[1200px] px-5 py-12 sm:px-6">
      <div className="max-w-2xl">
        <div className="eyebrow">Precios por país</div>
        <h2 id="international-pricing-title" className="mt-3 text-[30px] font-semibold tracking-[-.05em]">Una agenda. Cuatro mercados.</h2>
        <p className="mt-3 text-[13px] leading-6 text-[#718087]">Precios mensuales para Chile, Perú, México y España. Selecciona tu país al registrarte para ver el importe correspondiente en tu moneda local.</p>
      </div>
      <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Object.values(COUNTRY_PRICING).map((country) => (
          <article key={country.code} className="rounded-2xl border border-[#DDE7E2] bg-white p-5 shadow-sm">
            <div className="text-2xl" aria-hidden="true">{country.flag}</div>
            <h3 className="mt-3 text-sm font-semibold text-[#172B3A]">{country.name}</h3>
            <p className="mt-2 text-[25px] font-semibold tracking-tight text-[#397D78]">{formatSubscriptionPrice(country.code)}<span className="ml-1 text-[11px] font-medium text-[#718087]">/ mes</span></p>
            <p className="mt-2 text-[10px] leading-5 text-[#718087]">15 días de prueba gratuita.</p>
            {!country.paymentAvailable && <p className="mt-2 rounded-lg bg-[#F5F7F4] px-2.5 py-2 text-[10px] leading-4 text-[#718087]">Pago online aún no disponible. Puedes registrarte y probar la agenda; anunciaremos el cobro local cuando esté habilitado.</p>}
          <a href="/registro" className="mt-4 inline-flex text-[11px] font-semibold text-[#397D78] underline underline-offset-2">Crear cuenta en {country.name}</a>
          </article>
        ))}
      </div>
    </section>
  );
}
