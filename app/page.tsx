import Link from 'next/link';
import { Booking } from '@/components/Booking';
import { HeroBg } from '@/components/HeroBg';
import { HeroArt } from '@/components/HeroArt';
import { Brand } from '@/components/Brand';
import { NextSlots } from '@/components/NextSlots';
import { BARBER_WHATSAPP, GALLERY, TESTIMONIALS } from '@/lib/config';
import { getPublicInit } from '@/lib/public';

export const revalidate = 30; // la portada se sirve desde caché y se renueva cada 30 s

export default async function Home() {
  const init = await getPublicInit();
  return (
    <>
      <nav className="nav" aria-label="Principal">
        <Brand />
        <div className="nav-links">
          <a href="#reservar" className="nav-text">Pedir turno</a>
          <Link href="/mi-cita" className="nav-text">Mi cita</Link>
          <Link href="/preguntas" className="nav-text">Preguntas</Link>
          <Link href="/barbero" className="nav-link">Acceso barbero</Link>
        </div>
      </nav>

      <main id="inicio">
        <div className="wrap">
          <header className="hero2" id="inicio-hero">
            <HeroBg />
            <div className="hero-copy">
              <h1>
                Tu corte,
                <br />
                <mark>a tu hora.</mark>
              </h1>
              <p className="lead">Pide tu turno desde el celular y llega directo a la silla. El barbero te confirma y listo, sin llamadas ni mensajes.</p>
              <div className="cta-row">
                <a className="btn lg" href="#reservar">Pedir turno</a>
                <Link className="btn ghost lg" href="/mi-cita">
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="12" r="9" /><path d="m8 12.5 3 3 5-6" /></svg>
                  ¿Ya me aceptó?
                </Link>
                <Link className="btn ghost lg" href="/preguntas">Preguntas</Link>
              </div>
              <NextSlots data={init.nextFree} />
              <ol className="steps-inline">
                <li>Eliges día y hora</li>
                <li>Dejas tu nombre y celular</li>
                <li>El barbero confirma</li>
              </ol>
            </div>

            <div className="art" aria-hidden>
              <div className="pole-wrap"><div className="pole-cap" /><div className="pole2"><i /></div><div className="pole-cap" /></div>
              <HeroArt />
            </div>
          </header>
        </div>

        <div className="wrap">
          <Booking initialBarbers={init.barbers} />

          {GALLERY.length > 0 && (
            <section className="sec" aria-labelledby="t-gal">
              <div className="sec-head"><h2 id="t-gal">Cortes</h2></div>
              <div className="gallery">{GALLERY.map((g) => <img key={g.src} src={g.src} alt={g.alt} loading="lazy" width={300} height={300} />)}</div>
            </section>
          )}

          {TESTIMONIALS.length > 0 && (
            <section className="sec" aria-labelledby="t-rev">
              <div className="sec-head"><h2 id="t-rev">Lo que dicen los clientes</h2></div>
              <div className="quotes">
                {TESTIMONIALS.map((t) => (
                  <figure key={t.name} className="quote"><blockquote>“{t.text}”</blockquote><figcaption className="muted">{t.name}</figcaption></figure>
                ))}
              </div>
            </section>
          )}

        </div>
      </main>

      <footer className="foot muted">
        <span>CitaBarber · Agenda de Alejo</span>
        <span className="foot-links">
          <Link href="/mi-cita">Mi cita</Link>
          <Link href="/preguntas">Preguntas</Link>
          <a href={`https://wa.me/${BARBER_WHATSAPP}?text=${encodeURIComponent('Hola Alejo, necesito ayuda con mi turno.')}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
          <a href="#reservar">Pedir turno ↑</a>
        </span>
      </footer>
    </>
  );
}
