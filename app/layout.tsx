import type { Metadata } from 'next';
import { connection } from 'next/server';
import './globals.css';
import { AgendaProvider } from '@/components/agenda-provider';
import { LanguageProvider } from '@/components/language-provider';
import { ThemeProvider } from '@/components/theme-provider';

const siteUrl = 'https://fmdigitalgrowth.cl';
const siteDescription = 'Organiza las reservas, servicios y horarios de tu negocio desde un solo enlace. Comienza gratis con FM Digital Growth y administra tus solicitudes en una agenda online simple.';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'FM Digital Growth | Agenda online para tu negocio',
    template: '%s | FM Digital Growth',
  },
  description: siteDescription,
  alternates: {
    canonical: '/',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  openGraph: {
    type: 'website',
    locale: 'es_CL',
    url: siteUrl,
    siteName: 'FM Digital Growth',
    title: 'FM Digital Growth | Agenda online para tu negocio',
    description: siteDescription,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'FM Digital Growth | Agenda online para tu negocio',
    description: siteDescription,
  },
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icon.svg', shortcut: '/icon.svg' },
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'FM Digital Growth' },
  other: { 'mobile-web-app-capable': 'yes', 'theme-color': '#172B3A' },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await connection();
  return (
    <html lang="es">
      <body>
        <ThemeProvider>
          <LanguageProvider>
            <AgendaProvider>{children}</AgendaProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
