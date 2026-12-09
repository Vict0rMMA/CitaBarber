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
            <svg width="0" height="0" style={{ position: 'absolute' }} focusable="false"><defs>
              <linearGradient id="bm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f6f8fb" /><stop offset=".45" stopColor="#a4adbc" /><stop offset=".7" stopColor="#e9ecf2" /><stop offset="1" stopColor="#7d8696" /></linearGradient>
              <linearGradient id="bd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2a2d36" /><stop offset="1" stopColor="#08090c" /></linearGradient>
            </defs></svg>
            <span className="band-ico side a">
              <svg viewBox="6 0 36 48" width="44" height="58"><g transform="rotate(14 24 24)"><rect x="16" y="2" width="16" height="9" rx="1.5" fill="url(#bm)" /><path d="M18.5 2v6M21.5 2v6M24.5 2v6M27.5 2v6M30 2v6" stroke="#2b2f3a" strokeWidth="1.3" strokeLinecap="round" /><rect x="13" y="10" width="22" height="36" rx="8" fill="url(#bd)" stroke="url(#bm)" strokeWidth="2.2" /><path d="M17 16c0 6 0 14 1 24" stroke="#ffffff22" strokeWidth="2" strokeLinecap="round" fill="none" /><rect x="21.8" y="20" width="4.4" height="13" rx="2.2" fill="#8cb8ff" /><rect x="21.8" y="20" width="4.4" height="13" rx="2.2" fill="none" stroke="#3d7bff" strokeWidth="1" /></g></svg>
            </span>
            <span className="band-medal">
              <svg className="d-scissors" viewBox="0 0 48 48" width="60" height="60"><polygon points="11,4 15,3 27.5,25 22.5,28.5" fill="url(#bm)" /><polygon points="37,4 33,3 20.5,25 25.5,28.5" fill="url(#bm)" /><path d="M23 27l9 8M25 27l-9 8" stroke="url(#bm)" strokeWidth="3" strokeLinecap="round" /><circle cx="33" cy="38.5" r="5.2" fill="none" stroke="url(#bm)" strokeWidth="3" /><circle cx="15" cy="38.5" r="5.2" fill="none" stroke="url(#bm)" strokeWidth="3" /><circle cx="24" cy="26.5" r="1.7" fill="#4a5060" /></svg>
            </span>
            <span className="band-ico side b">
              <svg viewBox="0 0 48 48" width="54" height="54"><g transform="rotate(-35 24 24)"><rect x="5" y="13" width="38" height="9" rx="3" fill="url(#bm)" />{[0,1,2,3,4,5,6,7,8,9].map(i => <rect key={i} x={7 + i * 3.6} y="21" width="2" height="13" rx="1" fill="url(#bm)" />)}</g></svg>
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
