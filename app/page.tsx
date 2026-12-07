'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Brand } from '@/components/Brand';
import { CancelForm } from '@/components/CancelForm';
import { Notice, type NoticeData } from '@/components/Notice';
import { DayPicker } from '@/components/DayPicker';
import { SlotGrid } from '@/components/SlotGrid';
import { api } from '@/lib/api';
import { fmt12, fmtLong, todayBogota } from '@/lib/time';
import type { Barber, Slot } from '@/lib/types';
import { cleanText, normalizePhone } from '@/lib/validate';

type Client = { name: string; phone: string };
type Booking = { id: string; token: string; startsAt: string; barberName: string; confirmed?: boolean };
type Msg = NoticeData;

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
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);

  const saveBookings = (list: Booking[]) => { setBookings(list); store.set('citas', list); };

  useEffect(() => {
    const saved = store.get<Client>('cliente', { name: '', phone: '' });
    setClient({ ...saved, phone: saved.phone.replace(/^57(?=3\d{9}$)/, '') });
    const mine = store.get<Booking[]>('citas', []).filter((b) => new Date(b.startsAt).getTime() > Date.now());
    setBookings(mine);
    // trae el estado actual (pendiente / confirmada / cancelada por el barbero)
    Promise.all(
      mine.map((b) =>
        api<{ status: string; confirmed: boolean }>(`/api/appointments/${b.id}/status?token=${b.token}`)
          .then((s) => (s.status === 'booked' ? { ...b, confirmed: s.confirmed } : null))
          .catch(() => b),
      ),
    ).then((list) => saveBookings(list.filter(Boolean) as Booking[]));
    api<Barber[]>('/api/barbers')
      .then((b) => { setBarbers(b); if (b[0]) setBarberId(b[0].id); })
      .catch((e) => setMsg({ ok: false, text: e.message }))
      .finally(() => setLoadedBarbers(true));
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

  async function book() {
    if (!picked) return;
    const name = cleanText(client.name, 2, 60);
    const phone = normalizePhone(client.phone);
    if (!name) return setMsg({ ok: false, title: 'Falta tu nombre', text: 'Escribe tu nombre para que el barbero sepa quién eres.' });
    if (!phone) return setMsg({ ok: false, title: 'Revisa tu celular', text: 'Escríbelo con 10 dígitos, empezando por 3. Ejemplo: 3001234567.' });
    setBusy(true); setMsg(null);
    try {
      const b = await api<Booking>('/api/appointments', {
        method: 'POST',
        body: JSON.stringify({ name, phone, barberId, date, time: picked.time }),
      });
      store.set('cliente', { name, phone: phone.slice(2) }); // se guarda sin el 57
      saveBookings([...bookings, b]);
      setMsg({ ok: true, text: `Cita solicitada con ${b.barberName} para ${fmtLong(b.startsAt)}. Queda pendiente hasta que el barbero la acepte.` });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false); setPicked(null); loadSlots();
    }
  }

  async function cancel(b: Booking, reason: string) {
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

  return (
    <>
      <nav className="nav">
        <Brand />
        <Link href="/barbero" className="nav-link">Acceso barbero</Link>
      </nav>

      <main className="wrap">
        <section className="hero">
          <p className="eyebrow">Reserva en línea</p>
          <h1>Tu corte, a tu hora.</h1>
          <p className="muted">Elige barbero, día y horario. Sin llamadas ni esperas.</p>
          <div className="hero-cta">
            <a href="#reservar" className="btn">Reservar ahora</a>
            <span className="hero-note">Gratis · Confirmación del barbero</span>
          </div>
        </section>

        <section className="features reveal" aria-label="Ventajas">
          {[
            ['⚡', 'Rápido', 'Reserva en menos de un minuto desde tu celular.'],
            ['🕒', 'Horarios reales', 'Ves solo turnos libres, actualizados al instante.'],
            ['🔔', 'Avisos claros', 'Te confirmamos cuando el barbero acepta tu cita.'],
          ].map(([icon, title, text]) => (
            <article key={title} className="feature">
              <span className="feature-icon" aria-hidden>{icon}</span>
              <strong>{title}</strong>
              <p className="muted">{text}</p>
            </article>
          ))}
        </section>

        <section className="how reveal" aria-label="Cómo funciona">
          <h2 className="section-title">Así de simple</h2>
          <ol>
            <li><b>1</b> Elige barbero, día y hora</li>
            <li><b>2</b> Deja tu nombre y celular</li>
            <li><b>3</b> Recibe la confirmación</li>
          </ol>
        </section>

        <Notice value={msg} onClose={() => setMsg(null)} />

        <div className="layout" id="reservar">
          <div className="col">
        <section className="card">
          <h2><span className="step">1</span> Barbero</h2>
          {!loadedBarbers ? <p className="muted">Cargando…</p> : barbers.length === 0 ? <p className="muted">Por ahora no hay barberos disponibles. Vuelve a intentar en un rato.</p> : (
            <div className="chips">
              {barbers.map((b) => (
                <button key={b.id} className={`chip ${b.id === barberId ? 'active' : ''}`} onClick={() => setBarberId(b.id)}>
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
          <SlotGrid slots={slots} loading={loading} selected={picked?.time} onPick={setPicked} />
        </section>

          </div>
          <aside className="col aside">
        {picked ? (
          <section className="card">
            <h2><span className="step">4</span> Tus datos</h2>
            <input placeholder="Nombre" value={client.name} onChange={(e) => setClient({ ...client, name: e.target.value })} autoComplete="name" />
            <input placeholder="Celular (10 dígitos)" value={client.phone} onChange={(e) => setClient({ ...client, phone: e.target.value })} inputMode="tel" autoComplete="tel" />
            <button className="btn block" disabled={busy} onClick={book}>
              {busy ? 'Agendando…' : `Reservar ${fmt12(picked.time)}`}
            </button>
          </section>
        ) : (
          <p className="card muted">Elige una hora para continuar con tu reserva.</p>
        )}
        {bookings.length > 0 && (
          <section className="card">
            <h2>Mis citas</h2>
            {bookings.map((b) => (
              <div key={b.id} className="row">
                <div className="grow">
                  <strong>{fmtLong(b.startsAt)}</strong>
                  <p className="muted">{b.barberName}</p>
                  <span className={`badge ${b.confirmed ? 'ok' : 'wait'}`}>{b.confirmed ? 'Confirmada' : 'Pendiente de confirmar'}</span>
                </div>
                <CancelForm onConfirm={(r) => cancel(b, r)} />
              </div>
            ))}
          </section>
        )}

          </aside>
        </div>
      </main>
      <footer className="foot muted">© {new Date().getFullYear()} CitaBarber · Agenda tu corte en segundos</footer>
    </>
  );
}
