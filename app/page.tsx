'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Brand } from '@/components/Brand';
import { CancelForm } from '@/components/CancelForm';
import { DayPicker } from '@/components/DayPicker';
import { Notice, type NoticeData } from '@/components/Notice';
import { SlotGrid } from '@/components/SlotGrid';
import { Success, type Booked } from '@/components/Success';
import { api } from '@/lib/api';
import { FAQ, GALLERY, money, SERVICES, TESTIMONIALS } from '@/lib/config';
import { fmt12, fmtLong, todayBogota } from '@/lib/time';
import type { Barber, Slot } from '@/lib/types';
import { cleanText, normalizePhone } from '@/lib/validate';

type Client = { name: string; phone: string };

const store = {
  get: <T,>(k: string, fb: T): T => {
    try { return JSON.parse(localStorage.getItem(k) ?? '') as T; } catch { return fb; }
  },
  set: (k: string, v: unknown) => localStorage.setItem(k, JSON.stringify(v)),
};

export default function Home() {
  const [client, setClient] = useState<Client>({ name: '', phone: '' });
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [loadedBarbers, setLoadedBarbers] = useState(false);
  const [barberId, setBarberId] = useState('');
  const [date, setDate] = useState(todayBogota);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(false);
  const [picked, setPicked] = useState<Slot | null>(null);
  const [two, setTwo] = useState(false);
  const [guest, setGuest] = useState('');
  const [bookings, setBookings] = useState<Booked[]>([]);
  const [done, setDone] = useState<Booked[] | null>(null);
  const [msg, setMsg] = useState<NoticeData>(null);
  const [busy, setBusy] = useState(false);
  const [heroOut, setHeroOut] = useState(false);
  const hero = useRef<HTMLElement>(null);

  const saveBookings = (list: Booked[]) => { setBookings(list); store.set('citas', list); };

  useEffect(() => {
    const saved = store.get<Client>('cliente', { name: '', phone: '' });
    setClient({ ...saved, phone: saved.phone.replace(/^57(?=3\d{9}$)/, '') });
    const mine = store.get<Booked[]>('citas', []).filter((b) => new Date(b.startsAt).getTime() > Date.now());
    setBookings(mine);
    // trae el estado actual (pendiente / confirmada / cancelada por el barbero)
    Promise.all(
      mine.map((b) =>
        api<{ status: string; confirmed: boolean }>(`/api/appointments/${b.id}/status?token=${b.token}`)
          .then((s) => (s.status === 'booked' ? { ...b, confirmed: s.confirmed } : null))
          .catch(() => b),
      ),
    ).then((list) => saveBookings(list.filter(Boolean) as Booked[]));
    api<Barber[]>('/api/barbers')
      .then((b) => { setBarbers(b); if (b[0]) setBarberId(b[0].id); })
      .catch((e) => setMsg({ ok: false, text: e.message }))
      .finally(() => setLoadedBarbers(true));
  }, []);

  useEffect(() => {
    if (!hero.current) return;
    const io = new IntersectionObserver(([e]) => setHeroOut(!e.isIntersecting), { threshold: 0 });
    io.observe(hero.current);
    return () => io.disconnect();
  }, []);

  const loadSlots = useCallback(async () => {
    if (!barberId) return;
    setLoading(true);
    try { setSlots(await api<Slot[]>(`/api/slots?barberId=${barberId}&date=${date}`)); }
    catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
    finally { setLoading(false); }
  }, [barberId, date]);

  useEffect(() => {
    setPicked(null);
    loadSlots();
    const t = setInterval(loadSlots, 30_000);
    return () => clearInterval(t);
  }, [loadSlots]);

  // Para 2 personas hacen falta dos turnos seguidos libres
  const stepMs = slots.length > 1 ? Math.min(...slots.slice(1).map((s, i) => new Date(s.startsAt).getTime() - new Date(slots[i].startsAt).getTime())) : 0;
  const lacksPair = (s: Slot, i: number) => {
    const n = slots[i + 1];
    return !(n && n.status === 'free' && new Date(n.startsAt).getTime() - new Date(s.startsAt).getTime() === stepMs);
  };
  useEffect(() => { if (two && picked && lacksPair(picked, slots.findIndex((s) => s.time === picked.time))) setPicked(null); }, [two]); // eslint-disable-line react-hooks/exhaustive-deps

  async function book() {
    if (!picked) return;
    const name = cleanText(client.name, 2, 60);
    const phone = normalizePhone(client.phone);
    const guestName = two ? cleanText(guest, 2, 60) : null;
    if (!name) return setMsg({ ok: false, title: 'Falta tu nombre', text: 'Escribe tu nombre o apodo para que el barbero sepa quién eres.' });
    if (!phone) return setMsg({ ok: false, title: 'Revisa tu celular', text: 'Escríbelo con 10 dígitos, empezando por 3. Ejemplo: 3001234567.' });
    if (two && !guestName) return setMsg({ ok: false, title: 'Falta el nombre de la otra persona', text: 'Puede ser un apodo, solo para que Alejo sepa quién viene.' });
    setBusy(true); setMsg(null);
    try {
      const res = await api<{ bookings: Booked[] }>('/api/appointments', {
        method: 'POST',
        body: JSON.stringify({ name, phone, barberId, date, time: picked.time, ...(two ? { guestName } : {}) }),
      });
      store.set('cliente', { name, phone: phone.slice(2) }); // se guarda sin el 57
      saveBookings([...bookings, ...res.bookings]);
      setDone(res.bookings);
      setTwo(false); setGuest('');
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false); setPicked(null); loadSlots();
    }
  }

  async function cancel(b: Booked, reason: string) {
    try {
      await api(`/api/appointments/${b.id}/cancel`, { method: 'POST', body: JSON.stringify({ token: b.token, reason }) });
      saveBookings(bookings.filter((x) => x.id !== b.id));
      setMsg({ ok: true, title: 'Cita cancelada', text: 'El turno quedó libre otra vez.' });
      loadSlots();
    } catch (e) {
      const err = e as Error & { status?: number };
      if (err.status === 404) saveBookings(bookings.filter((x) => x.id !== b.id));
      setMsg({ ok: false, text: err.message });
    }
  }

  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <>
      <a href="#reservar" className="skip">Ir a reservar</a>
      <nav className="nav" aria-label="Principal">
        <Brand />
        <Link href="/barbero" className="nav-link">Acceso barbero</Link>
      </nav>

      <main className="wrap" id="inicio">
        <header className="hero" ref={hero}>
          <p className="eyebrow">Reserva en línea</p>
          <h1>Tu corte, a tu hora.</h1>
          <p className="muted">Elige barbero, día y horario. Sin llamadas ni esperas.</p>
          <button className="btn" onClick={() => go('reservar')}>Reservar ahora</button>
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

        <section className="sec" id="reservar" aria-labelledby="t-res">
          <div className="sec-head">
            <h2 id="t-res">Reserva tu cita</h2>
            <p className="muted">Cuatro pasos y listo.</p>
          </div>
          <Notice value={msg} onClose={() => setMsg(null)} />

          <div className="layout">
            <div className="col">
              <section className="card">
                <h2><span className="step">1</span> Barbero</h2>
                {!loadedBarbers ? (
                  <div className="chips" role="status" aria-label="Cargando barberos"><div className="skel" style={{ width: 110, height: 44, borderRadius: 999 }} /></div>
                ) : barbers.length === 0 ? (
                  <p className="muted">Por ahora no hay barberos disponibles. Vuelve a intentar en un rato.</p>
                ) : (
                  <div className="chips">
                    {barbers.map((b) => (
                      <button key={b.id} className={`chip ${b.id === barberId ? 'active' : ''}`} aria-pressed={b.id === barberId} onClick={() => setBarberId(b.id)}>
                        {b.name}
                      </button>
                    ))}
                  </div>
                )}
              </section>

              <section className="card">
                <h2><span className="step">2</span> Día</h2>
                <DayPicker value={date} onChange={setDate} />
              </section>

              <section className="card">
                <h2><span className="step">3</span> Hora</h2>
                <div className="chips" role="group" aria-label="¿Para cuántas personas?">
                  <button className={`chip ${!two ? 'active' : ''}`} aria-pressed={!two} onClick={() => setTwo(false)}>Solo yo</button>
                  <button className={`chip ${two ? 'active' : ''}`} aria-pressed={two} onClick={() => setTwo(true)}>Yo y otra persona</button>
                </div>
                {two && <p className="muted">Se reservan dos turnos seguidos. Solo puedes elegir horas que tengan el siguiente turno libre.</p>}
                <SlotGrid slots={slots} loading={loading} selected={picked?.time} onPick={setPicked} unavailable={two ? lacksPair : undefined} />
              </section>
            </div>

            <aside className="col aside" id="datos">
              {picked ? (
                <section className="card" aria-labelledby="t-datos">
                  <h2 id="t-datos"><span className="step">4</span> Tus datos</h2>
                  <p className="muted">{fmtLong(picked.startsAt)}{two ? ' · 2 turnos seguidos' : ''}</p>
                  <label className="field">Tu nombre o apodo
                    <input value={client.name} onChange={(e) => setClient({ ...client, name: e.target.value })} autoComplete="name" />
                  </label>
                  <label className="field">Tu celular
                    <input placeholder="3001234567" value={client.phone} onChange={(e) => setClient({ ...client, phone: e.target.value })} inputMode="tel" autoComplete="tel" />
                  </label>
                  {two && (
                    <label className="field">Nombre o apodo de la otra persona
                      <input value={guest} onChange={(e) => setGuest(e.target.value)} placeholder="Ej. Juanito" />
                    </label>
                  )}
                  <button className="btn block" disabled={busy} onClick={book}>
                    {busy ? 'Agendando…' : `Reservar ${fmt12(picked.time)}`}
                  </button>
                </section>
              ) : (
                <p className="card muted">Elige una hora para continuar con tu reserva.</p>
              )}

              {bookings.length > 0 && (
                <section className="card" aria-labelledby="t-mis">
                  <h2 id="t-mis">Mis citas</h2>
                  {bookings.map((b) => (
                    <div key={b.id} className="row">
                      <div className="grow">
                        <strong>{fmtLong(b.startsAt)}</strong>
                        <p className="muted">{b.barberName}{b.person && bookings.some((x) => x !== b && x.startsAt && Math.abs(new Date(x.startsAt).getTime() - new Date(b.startsAt).getTime()) <= 60 * 60_000 && x.person !== b.person) ? ` · para ${b.person}` : ''}</p>
                        <span className={`badge ${b.confirmed ? 'ok' : 'wait'}`}>{b.confirmed ? 'Confirmada' : 'Pendiente de confirmar'}</span>
                      </div>
                      <CancelForm onConfirm={(r) => cancel(b, r)} />
                    </div>
                  ))}
                </section>
              )}
            </aside>
          </div>
        </section>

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

      <div className={`sticky-cta ${heroOut ? 'show' : ''}`} aria-hidden={!heroOut}>
        <button className="btn" tabIndex={heroOut ? 0 : -1} onClick={() => go(picked ? 'datos' : 'reservar')}>
          {picked ? `Reservar ${fmt12(picked.time)}` : 'Reservar cita'}
        </button>
      </div>

      {done && <Success bookings={done} onClose={() => setDone(null)} />}
    </>
  );
}
