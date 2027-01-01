import type { MetadataRoute } from 'next';

const siteUrl = 'https://fmdigitalgrowth.cl';

/** Reglas de rastreo: mantener públicas las páginas comerciales e institucionales. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/admin/',
        '/api/',
        '/auth/',
        '/dashboard/',
        '/cuenta/',
        '/cuenta-expirada',
        '/login',
        '/registro',
        '/recuperar-clave',
        '/restablecer-clave',
        '/pago/',
        '/reservas/',
        '/reserva-de-hora/',
        '/reservatuhoraaqui/',
        '/aceptar-condiciones',
      ],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
