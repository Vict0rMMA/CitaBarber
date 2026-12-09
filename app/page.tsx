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
          <div className="band" aria-hidden>
            <span className="band-rule l" />
            <span className="band-ico side a">
              <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="2" width="6" height="4" rx="1" /><path d="M8 6h8l-1 14a3 3 0 0 1-6 0L8 6Z" /><path d="M10.5 10h3M10.5 13h3" /></svg>
            </span>
            <span className="band-medal">
              <svg className="d-scissors" viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><circle cx="6" cy="6" r="3" /><circle cx="6" cy="18" r="3" /><path d="M20 4 8.12 15.88M14.47 14.48 20 20M8.12 8.12 12 12" /></svg>
            </span>
            <span className="band-ico side b">
              <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="8" width="18" height="6" rx="2" /><path d="M6 14v4M9 14v4M12 14v4M15 14v4M18 14v4" /></svg>
            </span>
            <span className="band-rule r" />
          </div>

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
