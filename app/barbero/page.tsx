'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Brand } from '@/components/Brand';
import { CancelForm } from '@/components/CancelForm';
import { Notice, type NoticeData } from '@/components/Notice';
import { DayPicker } from '@/components/DayPicker';
import { api } from '@/lib/api';
import { fmt12, todayBogota } from '@/lib/time';
import type { AvailabilityDay, Slot } from '@/lib/types';

const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
type Agenda = { name: string; slots: Slot[] };

export default function BarberPanel() {
  const [auth, setAuth] = useState<boolean | null>(null);
  const [tab, setTab] = useState<'agenda' | 'horario'>('agenda');
  const [date, setDate] = useState(todayBogota);
  const [agenda, setAgenda] = useState<Agenda | null>(null);
  const [notice, setNotice] = useState<NoticeData>(null);
  const setError = (text: string) => setNotice(text ? { ok: false, text } : null);

  const load = useCallback(async () => {
    try {
      setAgenda(await api<Agenda>(`/api/barber/agenda?date=${date}`));
      setAuth(true);
    } catch (e) {
      const err = e as Error & { status?: number };
      if (err.status === 401) setAuth(false);
      else setError(err.message);
    }
  }, [date]);

  useEffect(() => {
    load();
    const t = setInterval(load, 30_000);
    return () => clearInterval(t);
  }, [load]);

  async function cancel(id: string, reason: string) {
    try {
      await api(`/api/appointments/${id}/cancel`, { method: 'POST', body: JSON.stringify({ reason }) });
      setNotice({ ok: true, title: 'Cita cancelada', text: 'Avisamos al cliente y el turno quedó libre.' });
      load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function confirm(id: string) {
    try {
      await api(`/api/appointments/${id}/confirm`, { method: 'POST' });
      setNotice({ ok: true, title: 'Cita confirmada', text: 'El cliente ya la ve como confirmada.' });
      load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (auth === null) return null;
  if (!auth) return <Login onLogin={load} />;

  const booked = agenda?.slots.filter((s) => s.status === 'booked').length ?? 0;
  const pending = agenda?.slots.filter((s) => s.appointment && !s.appointment.confirmed).length ?? 0;

  return (
    <>
    <nav className="nav"><Brand /><span className="muted">Panel del barbero</span></nav>
    <main className="wrap">
      <header className="top">
        <div>
          <p className="eyebrow">Hola,</p>
          <h1>{agenda?.name}</h1>
        </div>
        <button className="btn ghost" onClick={async () => { await api('/api/barber/login', { method: 'DELETE' }); setAuth(false); }}>
          Salir
        </button>
      </header>

      <div className="chips">
        <button className={`chip ${tab === 'agenda' ? 'active' : ''}`} onClick={() => setTab('agenda')}>Agenda</button>
        <button className={`chip ${tab === 'horario' ? 'active' : ''}`} onClick={() => setTab('horario')}>Mi horario</button>
      </div>

      <Notice value={notice} onClose={() => setNotice(null)} />

      {tab === 'agenda' ? (
        <section className="card">
          <DayPicker value={date} onChange={setDate} />
          <p className="muted">{booked} cita(s) este día{pending > 0 && <> · <strong className="gold">{pending} por confirmar</strong></>}</p>
          {!agenda?.slots.length && <p className="muted">No trabajas este día.</p>}
          {agenda?.slots.map((s) => (
            <div key={s.time} className={`row turn ${s.status}`}>
              <strong>{fmt12(s.time)}</strong>
              {s.appointment ? (
                <>
                  <div className="grow">
                    {s.appointment.clientName}
                    <a className="muted" href={`https://wa.me/${s.appointment.clientPhone}`} target="_blank" rel="noreferrer">
                      {' '}+{s.appointment.clientPhone}
                    </a>
                  </div>
                  {new Date(s.startsAt).getTime() > Date.now() && (
                    <div className="actions">
                      {s.appointment.confirmed
                        ? <span className="badge ok">Confirmada</span>
                        : <button className="btn" onClick={() => confirm(s.appointment!.id)}>Aceptar</button>}
                      <CancelForm onConfirm={(r) => cancel(s.appointment!.id, r)} />
                    </div>
                  )}
                </>
              ) : (
                <span className="grow muted">{s.status === 'past' ? '—' : 'Libre'}</span>
              )}
            </div>
          ))}
        </section>
      ) : (
        <ScheduleEditor onSaved={() => { setTab('agenda'); load(); }} />
      )}
    </main>
    </>
  );
}

function Login({ onLogin }: { onLogin: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  return (
    <>
    <nav className="nav"><Brand /><Link href="/" className="nav-link">Ver como cliente</Link></nav>
    <main className="wrap center">
      <form
        className="card auth"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true); setError('');
          try { await api('/api/barber/login', { method: 'POST', body: JSON.stringify({ email, password }) }); onLogin(); }
          catch (err) { setError((err as Error).message); }
          finally { setBusy(false); }
        }}
      >
        <h1>Ingreso barbero</h1>
        <p className="muted">Entra con tu correo para gestionar tus citas: aceptar, cancelar y definir tu horario.</p>
        <input placeholder="Correo" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input placeholder="Contraseña" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="alert err">{error}</p>}
        <button className="btn" disabled={busy}>{busy ? 'Ingresando…' : 'Entrar'}</button>
      </form>
    </main>
    </>
  );
}

function ScheduleEditor({ onSaved }: { onSaved: () => void }) {
  const [slotMinutes, setSlotMinutes] = useState(30);
  const [days, setDays] = useState<Record<number, AvailabilityDay | undefined>>({});
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api<{ slotMinutes: number; days: AvailabilityDay[] }>('/api/barber/availability')
      .then((r) => { setSlotMinutes(r.slotMinutes); setDays(Object.fromEntries(r.days.map((d) => [d.weekday, d]))); setLoaded(true); })
      .catch((e) => setError(e.message));
  }, []);

  const toggle = (w: number) =>
    setDays((d) => ({ ...d, [w]: d[w] ? undefined : { weekday: w, start: '09:00', end: '19:00' } }));
  const edit = (w: number, key: 'start' | 'end', v: string) =>
    setDays((d) => ({ ...d, [w]: { ...d[w]!, [key]: v } }));

  async function save() {
    setError('');
    try {
      await api('/api/barber/availability', {
        method: 'PUT',
        body: JSON.stringify({ slotMinutes, days: Object.values(days).filter(Boolean) }),
      });
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (!loaded) return <p className="muted">{error || 'Cargando…'}</p>;

  return (
    <section className="card">
      <label className="row">
        <span className="grow">Duración del turno</span>
        <select value={slotMinutes} onChange={(e) => setSlotMinutes(Number(e.target.value))}>
          {[15, 20, 30, 45, 60].map((m) => <option key={m} value={m}>{m} min</option>)}
        </select>
      </label>
      {[1, 2, 3, 4, 5, 6, 0].map((w) => (
        <div key={w} className="row">
          <label className="grow check">
            <input type="checkbox" checked={!!days[w]} onChange={() => toggle(w)} /> {WEEKDAYS[w]}
          </label>
          {days[w] && (
            <>
              <input type="time" value={days[w]!.start} onChange={(e) => edit(w, 'start', e.target.value)} />
              <input type="time" value={days[w]!.end} onChange={(e) => edit(w, 'end', e.target.value)} />
            </>
          )}
        </div>
      ))}
      {error && <p className="alert err">{error}</p>}
      <button className="btn" onClick={save}>Guardar horario</button>
    </section>
  );
}
