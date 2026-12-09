import type { Metadata } from 'next';
import Link from 'next/link';
import { Brand } from '@/components/Brand';
import { WhatsAppButton } from '@/components/WhatsAppButton';
import { FAQ } from '@/lib/config';

export const metadata: Metadata = { title: 'Preguntas · CitaBarber', description: 'Lo que casi todos preguntan' };

export default function Preguntas() {
  return (
    <>
      <nav className="nav" aria-label="Principal">
        <Brand />
        <Link href="/" className="nav-link">← Volver</Link>
      </nav>
      <main className="wrap">
        <section className="sec faq-page" aria-labelledby="t-faq">
          <div className="sec-head">
            <h1 id="t-faq" className="mine-title">Lo que casi todos preguntan</h1>
          </div>
          <div className="faq">
            {FAQ.map((f) => (
              <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>
            ))}
          </div>
          <div className="help-box">
            <b>¿No entendiste algo?</b>
            <span className="muted">Escríbele directo a Alejo y te ayuda.</span>
            <WhatsAppButton text="Hola Alejo, tengo una duda sobre cómo pedir mi turno." />
          </div>
          <div className="faq-cta">
            <Link href="/#reservar" className="btn lg">Pedir turno</Link>
            <Link href="/mi-cita" className="btn ghost lg">Mi cita</Link>
          </div>
        </section>
      </main>
    </>
  );
}
