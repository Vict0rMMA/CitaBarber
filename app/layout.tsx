import type { Metadata, Viewport } from 'next';
import { Perf } from '@/components/Perf';
import { UpdateWatcher } from '@/components/UpdateWatcher';
import './globals.css';

export const metadata: Metadata = {
  title: 'CitaBarber',
  description: 'Agenda tu corte en segundos',
  manifest: '/manifest.webmanifest',
  icons: { icon: [{ url: '/favicon.png', sizes: '64x64', type: 'image/png' }, { url: '/icon-192.png', sizes: '192x192', type: 'image/png' }], apple: '/apple-touch-icon.png' },
  appleWebApp: { capable: true, title: 'CitaBarber', statusBarStyle: 'default' },
};
export const viewport: Viewport = { themeColor: [{ media: '(prefers-color-scheme: light)', color: '#f4f7fc' }, { media: '(prefers-color-scheme: dark)', color: '#04060b' }], width: 'device-width', initialScale: 1, viewportFit: 'cover', colorScheme: 'light dark' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        {children}
        <UpdateWatcher />
        <Perf />
      </body>
    </html>
  );
}
