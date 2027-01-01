import type { MetadataRoute } from 'next';

const siteUrl = 'https://fmdigitalgrowth.cl';

/**
 * Sitemap público de FM Digital Growth.
 * Solo incluye páginas institucionales y comerciales indexables.
 * Las rutas de cuenta, administración y reservas dinámicas se excluyen.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const pages: Array<{ path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'] }> = [
    { path: '', priority: 1, changeFrequency: 'weekly' },
    { path: '/demo', priority: 0.8, changeFrequency: 'monthly' },
    { path: '/terminos', priority: 0.3, changeFrequency: 'yearly' },
    { path: '/privacidad', priority: 0.3, changeFrequency: 'yearly' },
    { path: '/acuerdo-tratamiento', priority: 0.3, changeFrequency: 'yearly' },
  ];

  return pages.map(({ path, priority, changeFrequency }) => ({
    url: `${siteUrl}${path}`,
    changeFrequency,
    priority,
  }));
}
