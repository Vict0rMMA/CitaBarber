import type { Metadata } from 'next';
import Link from 'next/link';
import { Brand } from '@/components/Brand';
import { MiCita } from '@/components/MiCita';
import { WhatsAppButton } from '@/components/WhatsAppButton';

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
        <div className="help-box">
          <b>¿Algo no cuadra con tu cita?</b>
          <WhatsAppButton text="Hola Alejo, tengo una duda con mi cita." />
        </div>
      </main>
    </>
  );
}
