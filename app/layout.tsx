import type { Metadata, Viewport } from 'next';
import { UpdateWatcher } from '@/components/UpdateWatcher';
import './globals.css';

export const metadata: Metadata = { title: 'CitaBarber', description: 'Agenda tu corte en segundos' };
export const viewport: Viewport = { themeColor: '#0f1b2d', width: 'device-width', initialScale: 1, viewportFit: 'cover', colorScheme: 'light dark' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        {children}
        <UpdateWatcher />
      </body>
    </html>
  );
}
