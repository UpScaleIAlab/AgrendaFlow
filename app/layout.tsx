import type { Metadata } from 'next';
import { connection } from 'next/server';
import './globals.css';
import { LanguageProvider } from '@/components/language-provider';
import { ThemeProvider } from '@/components/theme-provider';
import { PwaServiceWorker } from '@/components/pwa-service-worker';
export const metadata: Metadata = {
  title: 'FM Digital Growth | Tu agenda online, simple y efectiva',
  description: 'Deja de coordinar cada reserva mensaje por mensaje. Organiza servicios, horarios y solicitudes desde un solo enlace con FM Digital Growth. Comienza gratis con el plan Free.',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icon.svg', shortcut: '/icon.svg' },
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'FM Digital Growth' },
  other: { 'mobile-web-app-capable': 'yes', 'theme-color': '#172B3A' },
};
export default async function RootLayout({children}:{children:React.ReactNode}){await connection();return <html lang="es"><body><PwaServiceWorker /><ThemeProvider><LanguageProvider>{children}</LanguageProvider></ThemeProvider></body></html>}
