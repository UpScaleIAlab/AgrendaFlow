import type { Metadata } from 'next';
import { connection } from 'next/server';
import './globals.css';
import { AgendaProvider } from '@/components/agenda-provider';
import { LanguageProvider } from '@/components/language-provider';
import { ThemeProvider } from '@/components/theme-provider';
import { AnalyticsConsent } from '@/components/analytics-consent';
import { ErrorMonitor } from '@/components/error-monitor';
export const metadata: Metadata = {
  title: 'FM Digital Growth | Tu agenda online, simple y efectiva',
  description: 'Deja de coordinar cada reserva mensaje por mensaje. Organiza servicios, horarios y solicitudes desde un solo enlace con FM Digital Growth. Comienza gratis con el plan Free.',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icon.svg', shortcut: '/icon.svg', apple: '/apple-touch-icon.png' },
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'FM Digital Growth' },
  other: { 'mobile-web-app-capable': 'yes', 'theme-color': '#172B3A' },
};
export default async function RootLayout({children}:{children:React.ReactNode}){await connection();return <html lang="es"><body><ThemeProvider><LanguageProvider><AgendaProvider>{children}</AgendaProvider></LanguageProvider></ThemeProvider><AnalyticsConsent/><ErrorMonitor/></body></html>}
