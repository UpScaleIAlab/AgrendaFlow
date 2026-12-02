import type { Metadata } from 'next';
import './globals.css';
import { AgendaProvider } from '@/components/agenda-provider';
import { LanguageProvider } from '@/components/language-provider';
import { ThemeProvider } from '@/components/theme-provider';
export const metadata: Metadata = { title:'FM Digital Growth | Tu agenda online, simple y efectiva', description:'FM Digital Growth, un producto de FM Digital: organiza tus servicios, horarios y reservas con una agenda online simple. Prueba gratis durante 15 días; luego $7.990 CLP al mes si decides continuar.', icons:{icon:'/icon.svg',shortcut:'/icon.svg'} };
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="es"><body><ThemeProvider><LanguageProvider><AgendaProvider>{children}</AgendaProvider></LanguageProvider></ThemeProvider></body></html>}
