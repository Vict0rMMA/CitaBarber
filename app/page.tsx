'use client';
import { useCallback, useEffect, useState } from 'react';
import { CancelForm } from '@/components/CancelForm';
import { DayPicker } from '@/components/DayPicker';
import { SlotGrid } from '@/components/SlotGrid';
import { api } from '@/lib/api';
import { fmt12, fmtDateTime, todayBogota } from '@/lib/time';
import type { Barber, Slot } from '@/lib/types';
import { cleanText, normalizePhone } from '@/lib/validate';

type Client = { name: string; phone: string };
type Booking = { id: string; token: string; startsAt: string; barberName: string };
type Msg = { ok: boolean; text: string } | null;

const store = {
  get: <T,>(k: string, fb: T): T => {
    try { return JSON.parse(localStorage.getItem(k) ?? '') as T; } catch { return fb; }
  },
  set: (k: string, v: unknown) => localStorage.setItem(k, JSON.stringify(v)),
};

export default function Home() {
  const [client, setClient] = useState<Client | null>(null);
  const [ready, setReady] = useState(false);
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [barberId, setBarberId] = useState('');
  const [date, setDate] = useState(todayBogota);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(false);
  const [picked, setPicked] = useState<Slot | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setClient(store.get<Client | null>('cliente', null));
    setBookings(store.get<Booking[]>('citas', []).filter((b) => new Date(b.startsAt).getTime() > Date.now()));
    setReady(true);
    api<Barber[]>('/api/barbers')
      .then((b) => { setBarbers(b); if (b[0]) setBarberId(b[0].id); })
      .catch((e) => setMsg({ ok: false, text: e.message }));
  }, []);

  const saveBookings = (list: Booking[]) => { setBookings(list); store.set('citas', list); };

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
    const t = setInterval(loadSlots, 30_000); // refresca turnos ocupados
    return () => clearInterval(t);
  }, [loadSlots]);

  async function book() {
    if (!client || !picked) return;
    setBusy(true); setMsg(null);
    try {
      const b = await api<Booking>('/api/appointments', {
        method: 'POST',
        body: JSON.stringify({ ...client, barberId, date, time: picked.time }),
      });
      saveBookings([...bookings, b]);
      setMsg({ ok: true, text: `Cita confirmada con ${b.barberName}: ${fmtDateTime(b.startsAt)}` });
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
      setMsg({ ok: true, text: 'Cita cancelada' });
      loadSlots();
    } catch (e) {
      const err = e as Error & { status?: number };
      if (err.status === 404) saveBookings(bookings.filter((x) => x.id !== b.id));
      setMsg({ ok: false, text: err.message });
    }
  }

  if (!ready) return null;
  if (!client) return <ClientForm onSubmit={(c) => { store.set('cliente', c); setClient(c); }} />;

  return (
    <main className="wrap">
      <header className="top">
        <div>
          <p className="muted">Hola,</p>
          <h1>{client.name}</h1>
        </div>
        <button className="btn ghost" onClick={() => { localStorage.removeItem('cliente'); setClient(null); }}>Cambiar</button>
      </header>

      {msg && <p className={`alert ${msg.ok ? 'ok' : 'err'}`}>{msg.text}</p>}

      {bookings.length > 0 && (
        <section className="card">
          <h2>Mis citas</h2>
          {bookings.map((b) => (
            <div key={b.id} className="row">
              <div><strong>{fmtDateTime(b.startsAt)}</strong><p className="muted">{b.barberName}</p></div>
              <CancelForm onConfirm={(r) => cancel(b, r)} />
            </div>
          ))}
        </section>
      )}

      <section className="card">
        <h2>Agendar</h2>
        {barbers.length > 1 && (
          <div className="chips">
            {barbers.map((b) => (
              <button key={b.id} className={`chip ${b.id === barberId ? 'active' : ''}`} onClick={() => setBarberId(b.id)}>
                {b.name}
              </button>
            ))}
          </div>
        )}
        <DayPicker value={date} onChange={setDate} />
        <SlotGrid slots={slots} loading={loading} selected={picked?.time} onPick={setPicked} />
      </section>

      {picked && (
        <div className="sheet">
          <span>Reservar <strong>{fmt12(picked.time)}</strong></span>
          <button className="btn" disabled={busy} onClick={book}>{busy ? 'Agendando…' : 'Confirmar'}</button>
        </div>
      )}
    </main>
  );
}

function ClientForm({ onSubmit }: { onSubmit: (c: Client) => void }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');

  return (
    <main className="wrap center">
      <form
        className="card auth"
        onSubmit={(e) => {
          e.preventDefault();
          const n = cleanText(name, 2, 60);
          const p = normalizePhone(phone);
          if (!n) return setError('Escribe tu nombre');
          if (!p) return setError('Celular inválido (10 dígitos, empieza por 3)');
          onSubmit({ name: n, phone: p });
        }}
      >
        <h1>Agenda tu corte</h1>
        <input placeholder="Nombre" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
        <input placeholder="Celular" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" />
        {error && <p className="alert err">{error}</p>}
        <button className="btn">Continuar</button>
      </form>
    </main>
  );
}
