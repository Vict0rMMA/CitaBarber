'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CancelForm } from '@/components/CancelForm';
import { DayPicker } from '@/components/DayPicker';
import { Notice, type NoticeData } from '@/components/Notice';
import { SlotGrid } from '@/components/SlotGrid';
import { Success, type Booked } from '@/components/Success';
import { api } from '@/lib/api';
import { useLive } from '@/lib/useLive';
import { addDays, fmt12, fmtLong, localDate, todayBogota } from '@/lib/time';
import type { Barber, Slot } from '@/lib/types';
import { cleanText, normalizePhone } from '@/lib/validate';

type Client = { name: string; phone: string };

const store = {
  get: <T,>(k: string, fb: T): T => {
    try { return JSON.parse(localStorage.getItem(k) ?? '') as T; } catch { return fb; }
  },
  set: (k: string, v: unknown) => localStorage.setItem(k, JSON.stringify(v)),
};

const nextDay = (d: string) => new Date(new Date(`${d}T12:00:00Z`).getTime() + 86_400_000).toISOString().slice(0, 10);

export function Booking({ initialBarbers = [] }: { initialBarbers?: Barber[] }) {
  const [client, setClient] = useState<Client>({ name: '', phone: '' });
  const [barbers, setBarbers] = useState<Barber[]>(initialBarbers);
  const [loadedBarbers, setLoadedBarbers] = useState(initialBarbers.length > 0);
  const [barberId, setBarberId] = useState(initialBarbers[0]?.id ?? '');
  const [date, setDate] = useState(todayBogota);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [closed, setClosed] = useState<'off' | 'rest' | null>(null);
  const [guestTime, setGuestTime] = useState('');
  const [loading, setLoading] = useState(false);
  const [picked, setPicked] = useState<Slot | null>(null);
  const [mode, setMode] = useState<'me' | 'both' | 'other'>('me');
  const [guest, setGuest] = useState('');
  const [bookings, setBookings] = useState<Booked[]>([]);
  const [done, setDone] = useState<Booked[] | null>(null);
  const [msg, setMsg] = useState<NoticeData>(null);
  const [busy, setBusy] = useState(false);
  const [heroOut, setHeroOut] = useState(false);

  const saveBookings = (list: Booked[]) => { setBookings(list); store.set('citas', list); };

  useEffect(() => {
    const saved = store.get<Client>('cliente', { name: '', phone: '' });
    setClient({ ...saved, phone: saved.phone.replace(/^57(?=3\d{9}$)/, '') });
    const dayStart = localDate(todayBogota(), '00:00').getTime();
    const mine = store.get<Booked[]>('citas', []).filter((b) => new Date(b.startsAt).getTime() >= dayStart); // se borra cuando pasa el día
    setBookings(mine);
    // trae el estado actual (pendiente / confirmada / cancelada por el barbero)
    Promise.all(
      mine.map((b) =>
        api<{ status: string; confirmed: boolean; reason: string | null; by: string | null }>(`/api/appointments/${b.id}/status?token=${b.token}`)
          .then((s) => (s.status === 'booked' ? { ...b, confirmed: s.confirmed } : s.status === 'cancelled' && s.by === 'barber' ? { ...b, cancelled: true, reason: s.reason ?? '' } : null))
          .catch(() => b),
      ),
    ).then((list) => saveBookings(list.filter(Boolean) as Booked[]));
    if (initialBarbers.length === 0) {
      api<Barber[]>('/api/barbers')
        .then((b) => { setBarbers(b); if (b[0]) setBarberId(b[0].id); })
        .catch((e) => setMsg({ ok: false, text: e.message }))
        .finally(() => setLoadedBarbers(true));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const el = document.getElementById('inicio-hero');
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setHeroOut(!e.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const pickedRef = useRef<Slot | null>(null);
  pickedRef.current = picked;
  // Mis citas: el estado (pendiente / confirmada / cancelada) se refresca solo
  const bookingsRef = useRef<Booked[]>([]);
  bookingsRef.current = bookings;
  const refreshStatus = useCallback(async () => {
    const dayStart = localDate(todayBogota(), '00:00').getTime();
    const mine = bookingsRef.current.filter((b) => new Date(b.startsAt).getTime() >= dayStart);
    if (!mine.length) { if (bookingsRef.current.length) saveBookings([]); return; }
    const list = await Promise.all(
      mine.map((b) =>
        b.cancelled
          ? Promise.resolve(b)
          : api<{ status: string; confirmed: boolean; reason: string | null; by: string | null }>(`/api/appointments/${b.id}/status?token=${b.token}`)
              .then((x) => (x.status === 'booked' ? { ...b, confirmed: x.confirmed } : x.status === 'cancelled' && x.by === 'barber' ? { ...b, cancelled: true, reason: x.reason ?? '' } : null))
              .catch(() => b),
      ),
    );
    const next = list.filter(Boolean) as Booked[];
    const justCancelled = next.find((n) => n.cancelled && !mine.find((m) => m.id === n.id)?.cancelled);
    if (justCancelled) setMsg({ ok: false, title: 'Tu cita fue cancelada', text: `${justCancelled.barberName} canceló tu cita del ${fmtLong(justCancelled.startsAt)}.${justCancelled.reason ? ` Motivo: ${justCancelled.reason}.` : ''} Puedes pedir otro turno.` });
    if (JSON.stringify(next) !== JSON.stringify(mine)) saveBookings(next);
  }, []);
  useLive(refreshStatus, 15_000);

  // Consultar con el celular (por si cerró la app, cambió de navegador o borró los datos)
  const [lookPhone, setLookPhone] = useState('');
  const [found, setFound] = useState<{ startsAt: string; confirmed: boolean; cancelled?: boolean; reason?: string; barberName: string }[] | null>(null);
  const [looking, setLooking] = useState(false);
  const [lookKey, setLookKey] = useState(0);
  const lkRef = useRef<HTMLDivElement>(null);
  async function lookup() {
    if (!lookPhone.trim()) { setFound(null); return setMsg({ ok: false, title: 'Escribe tu celular', text: 'Pon el número con el que pediste el turno y toca “Ver mi cita”.' }); }
    const phone = normalizePhone(lookPhone);
    if (!phone) return setMsg({ ok: false, title: 'Revisa tu celular', text: 'Escríbelo con 10 dígitos, empezando por 3. Ejemplo: 3001234567.' });
    setLooking(true);
    try {
      setFound((await api<{ citas: { startsAt: string; confirmed: boolean; cancelled?: boolean; reason?: string; barberName: string }[] }>('/api/appointments/lookup', { method: 'POST', body: JSON.stringify({ phone }) })).citas);
      setLookKey((k) => k + 1);
      setTimeout(() => lkRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
    }
    catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
    finally { setLooking(false); }
  }

  // Caché en memoria: al volver a un día ya visto se muestra al instante y se actualiza detrás
  const cache = useRef(new Map<string, { slots: Slot[]; closed: 'off' | 'rest' | null }>());
  const loadSlots = useCallback(async (quiet = false) => {
    if (!barberId) return;
    const key = `${barberId}|${date}`;
    const hit = cache.current.get(key);
    if (!quiet) {
      if (hit) { setSlots(hit.slots); setClosed(hit.closed); }
      else setLoading(true);
    }
    try {
      const day = await api<{ slots: Slot[]; closed: 'off' | 'rest' | null }>(`/api/slots?barberId=${barberId}&date=${date}`);
      const fresh = day.slots;
      cache.current.set(key, { slots: fresh, closed: day.closed });
      setClosed(day.closed);
      setSlots((prev) => (JSON.stringify(prev) === JSON.stringify(fresh) ? prev : fresh));
      const p = pickedRef.current;
      if (quiet && p && fresh.find((s) => s.time === p.time)?.status !== 'free') {
        setPicked(null);
        setMsg({ ok: false, title: 'Ese turno se acaba de ocupar', text: 'Alguien lo tomó hace un momento. Elige otra hora, la lista ya está actualizada.' });
      }
      if (!quiet) {
        // Adelanta los dos días siguientes para que al tocarlos ya estén listos
        for (const n of [1, 2]) {
          const d = addDays(date, n), k = `${barberId}|${d}`;
          if (!cache.current.has(k)) api<{ slots: Slot[]; closed: 'off' | 'rest' | null }>(`/api/slots?barberId=${barberId}&date=${d}`).then((r) => cache.current.set(k, r)).catch(() => {});
        }
      }
    }
    catch (e) { if (!quiet) setMsg({ ok: false, text: (e as Error).message }); }
    finally { if (!quiet) setLoading(false); }
  }, [barberId, date]);

  useEffect(() => {
    setPicked(null);
    loadSlots();
  }, [loadSlots]);
  // Se actualiza solo: cada 8 s mientras estás en la página y al volver a ella
  useLive(() => loadSlots(true), 8_000);

  // "Yo y otra persona": la otra persona puede ir a otra hora. Por defecto, el turno siguiente.
  const otherFree = picked ? slots.filter((s) => s.status === 'free' && s.time !== picked.time) : [];
  useEffect(() => {
    if (mode !== 'both' || !picked) return;
    if (otherFree.some((s) => s.time === guestTime)) return;
    const i = slots.findIndex((s) => s.time === picked.time);
    const next = slots[i + 1]?.status === 'free' ? slots[i + 1] : otherFree[0];
    setGuestTime(next?.time ?? '');
  }, [mode, picked, slots]); // eslint-disable-line react-hooks/exhaustive-deps

  async function book() {
    if (!picked) return;
    const name = cleanText(client.name, 2, 60);
    const phone = normalizePhone(client.phone);
    const guestName = mode !== 'me' ? cleanText(guest, 2, 60) : null;
    if (!name) return setMsg({ ok: false, title: 'Falta tu nombre', text: 'Escribe tu nombre o apodo para que el barbero sepa quién eres.' });
    if (!phone) return setMsg({ ok: false, title: 'Revisa tu celular', text: 'Escríbelo con 10 dígitos, empezando por 3. Ejemplo: 3001234567.' });
    if (mode === 'both' && !guestTime) return setMsg({ ok: false, title: 'Falta la hora de la otra persona', text: 'No quedan otros turnos libres ese día. Prueba con otro día o “Solo yo”.' });
    if (mode !== 'me' && !guestName) return setMsg({ ok: false, title: 'Falta el nombre de la otra persona', text: 'Puede ser un apodo, solo para que Alejo sepa quién viene.' });
    setBusy(true); setMsg(null);
    try {
      const res = await api<{ bookings: Booked[] }>('/api/appointments', {
        method: 'POST',
        body: JSON.stringify({ name, phone, barberId, date, time: picked.time, mode, ...(mode !== 'me' ? { guestName } : {}), ...(mode === 'both' ? { guestTime } : {}) }),
      });
      store.set('cliente', { name, phone: phone.slice(2) }); // se guarda sin el 57
      saveBookings([...bookings, ...res.bookings]);
      navigator.storage?.persist?.().catch(() => {}); // pide al navegador no borrar estos datos
      setDone(res.bookings);
      setMode('me'); setGuest('');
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
      <section className="sec" id="reservar" aria-labelledby="t-res">
        <div className="sec-head">
          <h2 id="t-res">Pide tu turno</h2>
          <p className="muted">Escoge barbero, día y hora. Son cuatro pasos.</p>
        </div>
        <Notice value={msg} onClose={() => setMsg(null)} />

        <div className="book">
          <div className="layout">
            <div className="col">
              <section className="stepbox">
                <h3><span className="step">1</span> Barbero</h3>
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

              <section className="stepbox">
                <h3><span className="step">2</span> Día</h3>
                <DayPicker value={date} onChange={setDate} />
              </section>

              <section className="stepbox">
                <h3><span className="step">3</span> Hora</h3>
                <div className="chips" role="group" aria-label="¿Para quién es la cita?">
                  <button className={`chip ${mode === 'me' ? 'active' : ''}`} aria-pressed={mode === 'me'} onClick={() => setMode('me')}>Solo yo</button>
                  <button className={`chip ${mode === 'both' ? 'active' : ''}`} aria-pressed={mode === 'both'} onClick={() => setMode('both')}>Yo y otra persona</button>
                  <button className={`chip ${mode === 'other' ? 'active' : ''}`} aria-pressed={mode === 'other'} onClick={() => setMode('other')}>Solo otra persona</button>
                </div>
                {mode === 'both' && <p className="muted">Elige tu hora aquí; la hora de la otra persona la escoges abajo (pueden ir a horas distintas).</p>}
                {mode === 'other' && <p className="muted">Pides el turno para otra persona: puedes hacerlo aunque ya tengas tu propia cita ese día.</p>}
                {mode === 'both' && <p className="muted">Cuenta como tu cita del día; solo puedes tener una para ti por día.</p>}
                {!loading && slots.length === 0 && closed
                  ? (
                    <div className={`closed-day ${closed}`} role="status">
                      <span className="closed-ico" aria-hidden>
                        <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" /></svg>
                      </span>
                      <div>
                        <strong>{closed === 'off' ? `${barbers.find((b) => b.id === barberId)?.name ?? 'El barbero'} no trabaja este día` : `${barbers.find((b) => b.id === barberId)?.name ?? 'El barbero'} descansa este día`}</strong>
                        <p className="muted">{closed === 'off' ? 'Tuvo que reservarse este día. Elige otro día en el calendario.' : 'No atiende este día de la semana. Elige otro día en el calendario.'}</p>
                        <button className="btn" style={{ marginTop: 8, minHeight: 40 }} onClick={() => setDate(nextDay(date))}>Ver el día siguiente</button>
                      </div>
                    </div>
                  )
                  : <SlotGrid slots={slots} loading={loading} selected={picked?.time} onPick={setPicked} />}
              </section>
            </div>

            <aside className="col aside" id="datos">
              {picked ? (
                <section className="ticket" aria-labelledby="t-datos">
                  <p className="eyebrow">Tu turno</p>
                  <h3 id="t-datos">{fmt12(picked.time)}</h3>
                  <p className="ticket-sub">{fmtLong(picked.startsAt)}</p>
                  <div className="ticket-cut" aria-hidden />
                  <label className="field">{mode === 'other' ? 'Tu nombre o apodo (quien reserva)' : 'Tu nombre o apodo'}
                    <input value={client.name} onChange={(e) => setClient({ ...client, name: e.target.value })} autoComplete="name" />
                  </label>
                  <label className="field">Tu celular
                    <input placeholder="3001234567" value={client.phone} onChange={(e) => setClient({ ...client, phone: e.target.value })} inputMode="tel" autoComplete="tel" />
                  </label>
                  {mode !== 'me' && (
                    <label className="field">{mode === 'other' ? 'Nombre o apodo de quien se corta' : 'Nombre o apodo de la otra persona'}
                      <input value={guest} onChange={(e) => setGuest(e.target.value)} placeholder="Ej. Juanito" />
                    </label>
                  )}
                  {mode === 'both' && (
                    <div className="field" role="group" aria-label="Hora de la otra persona">
                      ¿A qué hora va la otra persona?
                      {otherFree.length ? (
                        <div className="mini-slots">
                          {otherFree.map((s) => (
                            <button key={s.time} type="button" className={`mini ${guestTime === s.time ? 'on' : ''}`} aria-pressed={guestTime === s.time} onClick={() => setGuestTime(s.time)}>
                              {fmt12(s.time)}
                            </button>
                          ))}
                        </div>
                      ) : <span className="muted">No quedan más horas libres este día.</span>}
                    </div>
                  )}
                  <button className="btn block lg" disabled={busy} onClick={book}>
                    {busy ? 'Agendando…' : 'Reservar'}
                  </button>
                </section>
              ) : (
                <p className="ticket-empty muted">Elige una hora y aquí aparece tu turno para reservar.</p>
              )}

              <section className="card" id="mis-citas" aria-labelledby="t-mis">
                <h3 id="t-mis">{bookings.length > 0 ? 'Mis citas' : '¿Ya pediste tu turno?'}</h3>
                {bookings.map((b) => (
                  <div key={b.id} className="row">
                    <div className="grow">
                      <strong style={b.cancelled ? { textDecoration: 'line-through', opacity: .7 } : undefined}>{fmtLong(b.startsAt)}</strong>
                      <p className="muted">{b.barberName}{b.person && bookings.some((x) => x !== b && Math.abs(new Date(x.startsAt).getTime() - new Date(b.startsAt).getTime()) <= 60 * 60_000 && x.person !== b.person) ? ` · para ${b.person}` : ''}</p>
                      {b.cancelled ? (
                        <>
                          <span className="badge bad">Cancelada por el barbero</span>
                          {b.reason && <p className="muted" style={{ marginTop: 6 }}>Motivo: {b.reason}</p>}
                        </>
                      ) : (
                        <span className={`badge ${b.confirmed ? 'ok' : 'wait'}`}>{b.confirmed ? 'Confirmada' : 'Pendiente de confirmar'}</span>
                      )}
                    </div>
                    {b.cancelled ? (
                      <div className="actions">
                        <button className="btn" onClick={() => go('reservar')}>Pedir otro turno</button>
                        <button className="btn ghost" onClick={() => saveBookings(bookings.filter((x) => x.id !== b.id))}>Quitar</button>
                      </div>
                    ) : (
                      <CancelForm onConfirm={(r) => cancel(b, r)} />
                    )}
                  </div>
                ))}
                {bookings.some((b) => !b.confirmed && !b.cancelled) && <p className="hint">Esta página se actualiza sola: cuando el barbero confirme, aquí aparece “Confirmada”.</p>}
                <div className="lookup">
                  <p className="muted">{bookings.length > 0 ? '¿Pediste desde otro celular o navegador?' : 'Escribe tu celular y mira si ya te confirmaron.'}</p>
                  <div className="lookup-row">
                    <input type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="3001234567" aria-label="Tu celular" value={lookPhone} onChange={(e) => setLookPhone(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && lookup()} />
                    <button className="btn" disabled={looking} onClick={lookup}>{looking ? 'Buscando…' : 'Ver mi cita'}</button>
                  </div>
                  {found && (
                    <div className="lk" ref={lkRef} aria-live="polite">
                      {found.length === 0 ? (
                        <div className="lk-card none" key={`n${lookKey}`}>
                          <span className="lk-ico"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg></span>
                          <div><strong>No encontré citas</strong><p className="muted">No hay citas próximas con ese celular. Revisa que sea el mismo con el que pediste el turno.</p></div>
                        </div>
                      ) : (
                        found.map((c) => (
                          <div key={`${lookKey}${c.startsAt}`} className={`lk-card ${c.cancelled ? 'bad' : c.confirmed ? 'ok' : 'wait'}`}>
                            <span className="lk-ico">
                              {c.cancelled ? (
                                <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path className="lk-check" d="M6 6l12 12M18 6 6 18" /></svg>
                              ) : c.confirmed ? (
                                <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path className="lk-check" d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                              ) : (
                                <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path className="lk-hand" d="M12 12V7" /></svg>
                              )}
                            </span>
                            <div>
                              <strong>{c.cancelled ? 'Cita cancelada' : c.confirmed ? '¡Cita confirmada!' : 'Esperando confirmación'}</strong>
                              <p className="lk-when"><b>{fmtLong(c.startsAt).split(' · ')[1]}</b><span>{fmtLong(c.startsAt).split(' · ')[0]}</span></p>
                              <p className="muted">{c.cancelled ? `${c.barberName} tuvo que cancelarla${c.reason ? `: ${c.reason}` : ''}. Pide otro turno cuando quieras.` : c.confirmed ? `${c.barberName} ya la aceptó. ¡Te esperamos!` : `${c.barberName} aún no la confirma. Esta página se actualiza sola.`}</p>
                              {c.cancelled && <button className="btn" style={{ marginTop: 8, minHeight: 40 }} onClick={() => go('reservar')}>Pedir otro turno</button>}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </section>
            </aside>
          </div>
        </div>
      </section>

      <div className={`sticky-cta ${heroOut ? 'show' : ''}`} aria-hidden={!heroOut}>
        <button className="btn lg" tabIndex={heroOut ? 0 : -1} onClick={() => go(picked ? 'datos' : 'reservar')}>
          {picked ? `Reservar ${fmt12(picked.time)}` : 'Reservar cita'}
        </button>
      </div>

      {done && <Success bookings={done} onClose={() => setDone(null)} />}
    </>
  );
}
