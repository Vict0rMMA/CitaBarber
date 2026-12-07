import Link from 'next/link';
import { Booking } from '@/components/Booking';
import { Brand } from '@/components/Brand';
import { NextSlots } from '@/components/NextSlots';
import { FAQ, GALLERY, TESTIMONIALS } from '@/lib/config';

export default function Home() {
  return (
    <>
      <a href="#reservar" className="skip">Ir a reservar</a>
      <nav className="nav" aria-label="Principal">
        <Brand />
        <div className="nav-links">
          <a href="#reservar" className="nav-text">Pedir turno</a>
          <a href="#faq" className="nav-text">Preguntas</a>
          <Link href="/barbero" className="nav-link">Acceso barbero</Link>
        </div>
      </nav>

      <main id="inicio">
        <div className="wrap">
          <header className="hero2" id="inicio-hero">
            <div className="hero-copy">
              <h1>
                Corte y barba
                <br />
                con <mark>Alejo.</mark>
              </h1>
              <p className="lead">Pide tu turno desde el celular y llega directo a la silla. Él te confirma y listo, sin llamadas ni mensajes.</p>
              <div className="cta-row">
                <a className="btn lg" href="#reservar">Pedir turno</a>
              </div>
              <NextSlots />
              <ol className="steps-inline">
                <li>Eliges día y hora</li>
                <li>Dejas tu nombre y celular</li>
                <li>Alejo confirma</li>
              </ol>
            </div>

            <div className="art" aria-hidden>
              <div className="pole2" />
              <svg className="stamp" viewBox="0 0 150 150">
                <circle cx="75" cy="75" r="72" />
                <defs><path id="ring" d="M75 75 m-52 0 a52 52 0 1 1 104 0 a52 52 0 1 1 -104 0" /></defs>
                <text><textPath href="#ring">Sin llamadas · Sin cuentas · Gratis · </textPath></text>
              </svg>
            </div>
          </header>
        </div>

        <div className="wrap">
          <Booking />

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

          <section className="sec" id="faq" aria-labelledby="t-faq">
            <div className="sec-head"><h2 id="t-faq">Lo que casi todos preguntan</h2></div>
            <div className="faq">
              {FAQ.map((f) => (
                <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>
              ))}
            </div>
          </section>
        </div>
      </main>

      <footer className="foot muted">
        <span>CitaBarber · Agenda de Alejo</span>
        <a href="#reservar">Pedir turno ↑</a>
      </footer>
    </>
  );
}
