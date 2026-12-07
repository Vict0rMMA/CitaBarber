import Link from 'next/link';
import { Booking } from '@/components/Booking';
import { Brand } from '@/components/Brand';
import { FAQ, GALLERY, money, SERVICES, TESTIMONIALS } from '@/lib/config';

export default function Home() {
  return (
    <>
      <a href="#reservar" className="skip">Ir a reservar</a>
      <nav className="nav" aria-label="Principal">
        <Brand />
        <Link href="/barbero" className="nav-link">Acceso barbero</Link>
      </nav>

      <main className="wrap" id="inicio">
        <header className="hero" id="inicio-hero">
          <p className="eyebrow">Reserva en línea</p>
          <h1>Tu corte, a tu hora.</h1>
          <p className="muted">Elige barbero, día y horario. Sin llamadas ni esperas.</p>
          <a className="btn" href="#reservar">Reservar ahora</a>
          <div className="hero-meta"><span>Sin crear cuenta</span><span>Gratis</span><span>Para 1 o 2 personas</span></div>
        </header>

        <section className="sec" id="servicios" aria-labelledby="t-serv">
          <div className="sec-head">
            <h2 id="t-serv">Servicios</h2>
            <p className="muted">Lo que puedes pedir en la barbería.</p>
          </div>
          <div className="services">
            {SERVICES.map((s) => (
              <article key={s.name} className="service">
                <h3>{s.name}</h3>
                <p className="muted">{s.desc}</p>
                <p className="price">{money(s.price)}</p>
                <p className="dur">{s.min} min</p>
              </article>
            ))}
          </div>
        </section>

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
          <div className="sec-head"><h2 id="t-faq">Preguntas frecuentes</h2></div>
          <div className="faq">
            {FAQ.map((f) => (
              <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>
            ))}
          </div>
        </section>
      </main>

      <footer className="foot muted">© CitaBarber</footer>
    </>
  );
}
