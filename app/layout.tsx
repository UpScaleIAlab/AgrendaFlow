import type { Metadata } from 'next';
import './globals.css';
import { AgendaProvider } from '@/components/agenda-provider';
import { LanguageProvider } from '@/components/language-provider';
import { ThemeProvider } from '@/components/theme-provider';
export const metadata: Metadata = { title:'FM Digital Growth | Tu agenda online, simple y efectiva', description:'Deja de coordinar cada reserva mensaje por mensaje. Organiza servicios, horarios y solicitudes desde un solo enlace con FM Digital Growth. Prueba 15 días con tu negocio real.', icons:{icon:'/icon.svg',shortcut:'/icon.svg'} };
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="es"><body><ThemeProvider><LanguageProvider><AgendaProvider>{children}</AgendaProvider></LanguageProvider></ThemeProvider></body></html>}
