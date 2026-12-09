'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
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
  const [done, setDone] = useState<Booked[] | null>(null);
  const [msg, setMsg] = useState<NoticeData>(null);
  const [busy, setBusy] = useState(false);
  const [heroOut, setHeroOut] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const wizRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = store.get<Client>('cliente', { name: '', phone: '' });
    setClient({ ...saved, phone: saved.phone.replace(/^57(?=3\d{9}$)/, '') });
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
  // Caché en memoria: al volver a un día ya visto se muestra al instante y se actualiza detrás
  const cache = useRef(new Map<string, { slots: Slot[]; closed: 'off' | 'rest' | null }>());
  const keyRef = useRef('');
  const loadSlots = useCallback(async (quiet = false, fresh = false) => {
    if (!barberId) return;
    const key = `${barberId}|${date}`;
    keyRef.current = key;
    const hit = cache.current.get(key);
    if (!quiet) {
      if (hit) { setSlots(hit.slots); setClosed(hit.closed); }
      else setLoading(true);
    }
    try {
      const day = await api<{ slots: Slot[]; closed: 'off' | 'rest' | null }>(`/api/slots?barberId=${barberId}&date=${date}${fresh ? '&fresh=1' : ''}`);
      const next = day.slots;
      cache.current.set(key, { slots: next, closed: day.closed });
      if (keyRef.current !== key) return; // respuesta de otro día/barbero que llegó tarde: se ignora
      setClosed(day.closed);
      setSlots((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
      const p = pickedRef.current;
      const now = p ? next.find((x) => x.time === p.time) : undefined;
      if (quiet && p && now?.status === 'booked') {
        setPicked(null);
        setMsg({ ok: false, title: 'Ese turno se acaba de ocupar', text: 'Alguien lo tomó hace un momento. Elige otra hora, la lista ya está actualizada.' });
      } else if (quiet && p && now?.status === 'past') {
        setPicked(null);
        setMsg({ ok: false, title: 'Esa hora ya pasó', text: 'Elige otra hora disponible.' });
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
      store.set('citas', [...store.get<Booked[]>('citas', []), ...res.bookings]);
      navigator.storage?.persist?.().catch(() => {}); // pide al navegador no borrar estos datos
      setDone(res.bookings);
      setMode('me'); setGuest('');
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false); setPicked(null); loadSlots(false, true);
    }
  }

  useEffect(() => { if (step === 4 && !picked) setStep(3); }, [step, picked]);
  const goStep = (n: 1 | 2 | 3 | 4) => {
    setStep(n);
    requestAnimationFrame(() => { const el = wizRef.current; if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  };
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <>
      <section className="sec" id="reservar" aria-labelledby="t-res">
        <div className="sec-head">
          <h2 id="t-res">Pide tu turno</h2>
          <p className="muted">Cuatro pasos rápidos: barbero, día, hora y tus datos.</p>
        </div>
        <Notice value={msg} onClose={() => setMsg(null)} />

        <div className="wiz" ref={wizRef}>
          <ol className="wiz-steps" aria-label="Pasos">
            {(['Barbero', 'Día', 'Hora', 'Datos'] as const).map((t, i) => {
              const n = (i + 1) as 1 | 2 | 3 | 4;
              const reach = n === 1 || (n === 2 && !!barberId) || (n === 3 && !!barberId) || (n === 4 && !!picked);
              return (
                <li key={t} className={step === n ? 'cur' : n < step ? 'done' : ''}>
                  <button type="button" disabled={!reach || n === step} onClick={() => goStep(n)} aria-current={step === n ? 'step' : undefined}>
                    <span className="wiz-n">{n < step ? '✓' : n}</span><span className="wiz-t">{t}</span>
                  </button>
                </li>
              );
            })}
          </ol>
          {step > 1 && (
            <div className="wiz-sum">
              <button type="button" onClick={() => goStep(1)}><small>Barbero</small><b>{barbers.find((x) => x.id === barberId)?.name ?? ''}</b><i>Cambiar</i></button>
              {step > 2 && <button type="button" onClick={() => goStep(2)}><small>Día</small><b>{new Date(`${date}T12:00:00Z`).toLocaleDateString('es-CO', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '')}</b><i>Cambiar</i></button>}
              {step > 3 && picked && <button type="button" onClick={() => goStep(3)}><small>Hora</small><b>{fmt12(picked.time)}</b><i>Cambiar</i></button>}
            </div>
          )}
          <div className="wiz-body" key={step}>
            {step === 1 && (
              <section className="stepbox">
                <h3 className="wiz-h">¿Con quién te cortas?</h3>
                {!loadedBarbers ? (
                  <div className="chips" role="status" aria-label="Cargando barberos"><div className="skel" style={{ width: 110, height: 44, borderRadius: 999 }} /></div>
                ) : barbers.length === 0 ? (
                  <p className="muted">Por ahora no hay barberos disponibles. Vuelve a intentar en un rato.</p>
                ) : (
                  <div className="bcards">
                    {barbers.map((b) => (
                      <button key={b.id} className={`bcard ${b.id === barberId ? 'on' : ''}`} aria-pressed={b.id === barberId} onClick={() => { setBarberId(b.id); goStep(2); }}>
                        <span className="bavatar" aria-hidden>{b.name.trim().charAt(0).toUpperCase()}</span>
                        <b>{b.name}</b>
                        <small>Barbero</small>
                        <span className="bgo" aria-hidden>→</span>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            )}
            {step === 2 && (
              <section className="stepbox">
                <h3 className="wiz-h">¿Qué día vienes?</h3>
                <DayPicker value={date} onChange={(d) => { setDate(d); goStep(3); }} />
              </section>
            )}
            {step === 3 && (
              <section className="stepbox">
                <h3 className="wiz-h">¿A qué hora?</h3>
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
                  : <SlotGrid slots={slots} loading={loading} selected={picked?.time} onPick={(sl) => { setPicked(sl); goStep(4); }} />}
              </section>
            )}
            {step === 4 && picked && (
            <aside className="aside" id="datos">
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
              ) : null}
            </aside>
            )}
          </div>
        </div>
      </section>

      <div className={`sticky-cta ${heroOut ? 'show' : ''}`} aria-hidden={!heroOut}>
        <button className="btn lg" tabIndex={heroOut ? 0 : -1} onClick={() => (picked ? goStep(4) : go('reservar'))}>
          {picked ? `Reservar ${fmt12(picked.time)}` : 'Reservar cita'}
        </button>
      </div>

      {done && <Success bookings={done} onClose={() => setDone(null)} />}
    </>
  );
}
