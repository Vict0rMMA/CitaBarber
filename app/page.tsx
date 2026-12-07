import Link from 'next/link';
import { Booking } from '@/components/Booking';
import { Brand } from '@/components/Brand';
import { FAQ, GALLERY, SERVICES, TESTIMONIALS } from '@/lib/config';

const TICKER = ['Cortes', 'Barba', 'Perfilado', 'Niños', 'Turno para 2', 'Sin crear cuenta', 'Reserva gratis'];

const HOW = [
  { n: '01', t: 'Elige tu hora', d: 'Escoge el día y un turno libre. Lo que ves disponible es real y se actualiza solo.' },
  { n: '02', t: 'Déjanos tus datos', d: 'Solo tu nombre (o apodo) y tu celular. Sin cuentas ni contraseñas.' },
  { n: '03', t: 'Alejo te confirma', d: 'Tu cita queda pendiente hasta que la acepta. Verás el estado en “Mis citas”.' },
];

export default function Home() {
  return (
    <>
      <a href="#reservar" className="skip">Ir a reservar</a>
      <nav className="nav" aria-label="Principal">
        <Brand />
        <div className="nav-links">
          <a href="#como" className="nav-text">Cómo funciona</a>
          <a href="#servicios" className="nav-text">Servicios</a>
          <Link href="/barbero" className="nav-link">Acceso barbero</Link>
        </div>
      </nav>

      <main id="inicio">
        <div className="wrap">
          <header className="hero2" id="inicio-hero">
            <div className="hero-copy">
              <p className="tag"><i aria-hidden /> Reservas abiertas</p>
              <h1>
                Tu corte,
                <br />
                <em>
                  a tu hora.
                  <svg viewBox="0 0 300 14" preserveAspectRatio="none" aria-hidden><path d="M3 9 C 60 2, 120 13, 180 6 S 270 4, 297 8" fill="none" strokeWidth="5" strokeLinecap="round" /></svg>
                </em>
              </h1>
              <p className="lead">Elige barbero, día y horario en menos de un minuto. Sin llamadas, sin esperas y sin crear cuenta.</p>
              <div className="cta-row">
                <a className="btn lg" href="#reservar">Reservar ahora</a>
                <a className="btn lg ghost" href="#como">Cómo funciona</a>
              </div>
              <ul className="trust">
                <li>Gratis</li>
                <li>Para 1 o 2 personas</li>
                <li>Confirmación del barbero</li>
              </ul>
            </div>

            <div className="art" aria-hidden>
              <span className="blob a" />
              <span className="blob b" />
              <div className="pole-wrap">
                <span className="cap" />
                <div className="pole" />
                <span className="cap" />
              </div>
              <span className="float f1">✂ Corte clásico</span>
              <span className="float f2">Turno para 2 personas</span>
            </div>
          </header>
        </div>

        <div className="marquee" aria-hidden>
          <div className="track">
            {[0, 1].map((k) => (
              <div key={k} className="group">
                {TICKER.map((t) => <span key={`${k}-${t}`}>{t}</span>)}
              </div>
            ))}
          </div>
        </div>

        <div className="wrap">
          <section className="sec" id="como" aria-labelledby="t-como">
            <div className="sec-head center-head">
              <p className="eyebrow">Fácil</p>
              <h2 id="t-como">Así de simple</h2>
            </div>
            <ol className="how">
              {HOW.map((h) => (
                <li key={h.n}>
                  <span className="num" aria-hidden>{h.n}</span>
                  <h3>{h.t}</h3>
                  <p className="muted">{h.d}</p>
                </li>
              ))}
            </ol>
          </section>

          <section className="sec" id="servicios" aria-labelledby="t-serv">
            <div className="sec-head center-head">
              <p className="eyebrow">Lo que hacemos</p>
              <h2 id="t-serv">Servicios</h2>
            </div>
            <ul className="svc-list">
              {SERVICES.map((s) => (
                <li key={s.name} className="svc">
                  <div>
                    <h3>{s.name}</h3>
                    <p className="muted">{s.desc}</p>
                  </div>
                  <span className="dur">{s.min} min</span>
                </li>
              ))}
            </ul>
          </section>

          <Booking />

          {GALLERY.length > 0 && (
            <section className="sec" aria-labelledby="t-gal">
              <div className="sec-head center-head"><h2 id="t-gal">Cortes</h2></div>
              <div className="gallery">{GALLERY.map((g) => <img key={g.src} src={g.src} alt={g.alt} loading="lazy" width={300} height={300} />)}</div>
            </section>
          )}

          {TESTIMONIALS.length > 0 && (
            <section className="sec" aria-labelledby="t-rev">
              <div className="sec-head center-head"><h2 id="t-rev">Lo que dicen los clientes</h2></div>
              <div className="quotes">
                {TESTIMONIALS.map((t) => (
                  <figure key={t.name} className="quote"><blockquote>“{t.text}”</blockquote><figcaption className="muted">{t.name}</figcaption></figure>
                ))}
              </div>
            </section>
          )}

          <section className="sec" id="faq" aria-labelledby="t-faq">
            <div className="sec-head center-head">
              <p className="eyebrow">Dudas</p>
              <h2 id="t-faq">Preguntas frecuentes</h2>
            </div>
            <div className="faq">
              {FAQ.map((f) => (
                <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>
              ))}
            </div>
          </section>

          <section className="band" aria-labelledby="t-band">
            <h2 id="t-band">¿Listo para tu corte?</h2>
            <p>Reserva en menos de un minuto.</p>
            <a className="btn lg" href="#reservar">Reservar ahora</a>
          </section>
        </div>
      </main>

      <footer className="foot muted">© CitaBarber · Reservas para tu barbería</footer>
    </>
  );
}
