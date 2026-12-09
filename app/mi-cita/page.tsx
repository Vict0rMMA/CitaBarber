import type { Metadata } from 'next';
import Link from 'next/link';
import { Brand } from '@/components/Brand';
import { MiCita } from '@/components/MiCita';

export const metadata: Metadata = { title: 'Mi cita · CitaBarber', description: 'Mira si el barbero ya aceptó tu turno' };

export default function MiCitaPage() {
  return (
    <>
      <nav className="nav" aria-label="Principal">
        <Brand />
        <Link href="/" className="nav-link">← Volver</Link>
      </nav>
      <main className="wrap">
        <MiCita />
        <p className="mine-back"><Link href="/#reservar" className="btn lg">Pedir un turno</Link></p>
      </main>
    </>
  );
}
