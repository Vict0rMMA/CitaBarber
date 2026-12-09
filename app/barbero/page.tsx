'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Brand, Logo } from '@/components/Brand';
import { CancelForm } from '@/components/CancelForm';
import { DayPicker } from '@/components/DayPicker';
import { Notice, type NoticeData } from '@/components/Notice';
import { SwipeRow } from '@/components/SwipeRow';
import { api } from '@/lib/api';
import { useLive } from '@/lib/useLive';
import { addDays, fmt12, fmtLong, todayBogota } from '@/lib/time';
import type { AvailabilityDay, DayOverride, Slot } from '@/lib/types';

const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
type Agenda = { name: string; slots: Slot[] };
type Pend = { id: string; clientName: string; clientPhone: string; bookedBy?: string; startsAt: string };
type Aviso = { key: string; name: string; phone: string; startsAt: string; reason: string; who?: string };

const localDay = (iso: string) => new Date(new Date(iso).getTime() - 5 * 3600_000).toISOString().slice(0, 10);
const greetOf = (a: { clientName: string; bookedBy?: string }) => a.bookedBy ?? a.clientName;
const wa = (phone: string, text: string) => `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
const cancelText = (barber: string, v: Aviso) =>
  `Hola ${v.name}, soy ${barber}. Tuve que cancelar ${v.who ? `la cita de ${v.who}` : 'tu cita'} del ${fmtLong(v.startsAt)}. Motivo: ${v.reason}. Disculpa el inconveniente 🙏 Puedes pedir otro turno cuando quieras en ${typeof window !== 'undefined' ? window.location.origin : ''}`;
const avisoOf = (a: NonNullable<Slot['appointment']>, startsAt: string, reason: string): Aviso => {
  const name = greetOf(a);
  return { key: a.id, name, phone: a.clientPhone, startsAt, reason, who: a.clientName !== name ? a.clientName : undefined };
};

export default function BarberPanel() {
  const [auth, setAuth] = useState<boolean | null>(null);
  const [tab, setTab] = useState<'agenda' | 'horario'>('agenda');
  const [date, setDate] = useState(todayBogota);
  const [agenda, setAgenda] = useState<Agenda | null>(null);
  const [notice, setNotice] = useState<NoticeData>(null);
  const [asking, setAsking] = useState<string | null>(null); // cita a la que se le pide el motivo (gesto de cancelar)
  const [avisoFor, setAvisoFor] = useState<string | null>(null); // cita a la que el barbero le manda un aviso (retraso / venir antes)
  const setError = (text: string) => setNotice(text ? { ok: false, text } : null);
  // Clientes a quienes hay que avisar por WhatsApp de una cancelación (se guarda aunque recargues)
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const [sheetOpen, setSheetOpen] = useState(true);
  useEffect(() => { try { setAvisos(JSON.parse(localStorage.getItem('avisos') ?? '[]')); } catch { /* vacío */ } }, []);
  const addAvisos = (list: Aviso[]) => { setSheetOpen(true); setAvisos((cur) => {
    const next = [...cur.filter((c) => !list.some((l) => l.key === c.key)), ...list];
    localStorage.setItem('avisos', JSON.stringify(next));
    return next;
  }); };
  const dropAviso = (key: string) => setAvisos((cur) => { const next = cur.filter((c) => c.key !== key); localStorage.setItem('avisos', JSON.stringify(next)); return next; });

  const [pend, setPend] = useState<Pend[]>([]);
  const load = useCallback(async () => {
    try {
      const [ag, pd] = await Promise.all([
        api<Agenda>(`/api/barber/agenda?date=${date}`),
        api<{ pending: Pend[] }>('/api/barber/pending').catch(() => null),
      ]);
      setAgenda(ag);
      if (pd) setPend(pd.pending);
      setAuth(true);
    } catch (e) {
      const err = e as Error & { status?: number };
      if (err.status === 401) setAuth(false);
      else setError(err.message);
    }
  }, [date]);

  useEffect(() => {
    load();
  }, [load]);
  // La agenda se actualiza sola (cada 8 s y al volver a la pestaña), sin recargar
  useLive(load, 8_000);

  async function cancel(id: string, reason: string) {
    const hit = agenda?.slots.find((x) => x.appointment?.id === id);
    try {
      await api(`/api/appointments/${id}/cancel`, { method: 'POST', body: JSON.stringify({ reason }) });
      setAsking(null);
      if (hit?.appointment) addAvisos([avisoOf(hit.appointment, hit.startsAt, reason)]);
      setNotice({ ok: true, title: 'Cita cancelada', text: 'El turno quedó libre. Avísale al cliente por WhatsApp con el botón de abajo.' });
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

  async function sendNotice(id: string, kind: 'late' | 'early' | 'clear', minutes?: number) {
    try {
      await api(`/api/appointments/${id}/notice`, { method: 'POST', body: JSON.stringify({ kind, minutes }) });
      setNotice({ ok: true, title: kind === 'clear' ? 'Aviso quitado' : 'Aviso enviado', text: kind === 'clear' ? 'El cliente ya no ve el aviso.' : 'El cliente lo ve en “Mi cita” de inmediato.' });
      setAvisoFor(null);
      load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function cancelDay(reason: string) {
    const list = (agenda?.slots ?? []).filter((x) => x.appointment && new Date(x.startsAt).getTime() > Date.now()).map((x) => avisoOf(x.appointment!, x.startsAt, reason));
    try {
      const r = await api<{ cancelled: number }>('/api/barber/cancel-day', { method: 'POST', body: JSON.stringify({ date, reason }) });
      if (r.cancelled) addAvisos(list);
      setNotice({
        ok: true,
        title: 'Día cancelado',
        text: r.cancelled ? `Cancelamos ${r.cancelled} cita(s). Avísale a cada cliente por WhatsApp con los botones de abajo.` : 'No había citas para cancelar ese día.',
      });
      load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (auth === null) return <Shell><div className="wrap"><div className="skel" style={{ height: 120 }} /></div></Shell>;
  if (!auth) return <Login onLogin={load} />;

  const slots = agenda?.slots ?? [];
  const booked = slots.filter((s) => s.status === 'booked').length;
  const pending = slots.filter((s) => s.appointment && !s.appointment.confirmed).length;
  const free = slots.filter((s) => s.status === 'free').length;
  const now = Date.now();

  return (
    <Shell right={
      <span className="panel-tag">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 3 4 6v6c0 4.5 3.2 7.8 8 9 4.8-1.2 8-4.5 8-9V6l-8-3Z" /><path d="m9 12 2.2 2.2L15.5 10" /></svg>
        Panel del barbero
      </span>
    }>
      <main className="wrap">
        <header className="top">
          <div>
            <p className="eyebrow">Hola,</p>
            <h1>{agenda?.name ?? '…'}</h1>
          </div>
          <button className="btn ghost" onClick={async () => { await api('/api/barber/login', { method: 'DELETE' }); setAuth(false); }}>
            Salir
          </button>
        </header>

        <div className="chips" role="tablist" aria-label="Secciones">
          <button role="tab" aria-selected={tab === 'agenda'} className={`chip ${tab === 'agenda' ? 'active' : ''}`} onClick={() => setTab('agenda')}>Agenda</button>
          <button role="tab" aria-selected={tab === 'horario'} className={`chip ${tab === 'horario' ? 'active' : ''}`} onClick={() => setTab('horario')}>Mi horario</button>
        </div>

        <Notice value={notice} onClose={() => setNotice(null)} />
        <PushToggle />

        {avisos.length > 0 && (sheetOpen ? (
          <aside className="sheet" role="dialog" aria-labelledby="t-av">
            <div className="sheet-head">
              <div>
                <h3 id="t-av">Avísales por WhatsApp</h3>
                <p className="muted">Se canceló {avisos.length === 1 ? 'esta cita' : `${avisos.length} citas`}. Toca el botón: WhatsApp abre con el mensaje ya escrito, solo dale enviar.</p>
              </div>
              <button className="sheet-x" aria-label="Ocultar" onClick={() => setSheetOpen(false)}>×</button>
            </div>
            <div className="sheet-list">
              {avisos.map((v) => (
                <div key={v.key} className="sheet-item">
                  <span className="avatar" aria-hidden>{v.name.trim().charAt(0).toUpperCase()}</span>
                  <div className="grow">
                    <strong>{v.name}</strong>
                    <span className="muted">{fmtLong(v.startsAt)}</span>
                  </div>
                  <div className="sheet-actions">
                    <a className="btn wa" target="_blank" rel="noreferrer" href={wa(v.phone, cancelText(agenda?.name ?? 'el barbero', v))}>WhatsApp</a>
                    <button className="btn ghost" onClick={() => dropAviso(v.key)}>Listo</button>
                  </div>
                </div>
              ))}
            </div>
          </aside>
        ) : (
          <button className="sheet-pill" onClick={() => setSheetOpen(true)}>Avisar por WhatsApp ({avisos.length})</button>
        ))}

        {tab === 'agenda' ? (
          <>
            <section className="card">
              <DayPicker value={date} onChange={setDate} />
            </section>

            {pend.length > 0 && (
              <section className="card pend" aria-label="Citas por confirmar">
                <h3 className="pend-title"><span className="pend-bell" aria-hidden>●</span>Por confirmar <span className="pend-n">{pend.length}</span></h3>
                {pend.map((p) => (
                  <div className="row pend-row" key={p.id}>
                    <div className="grow">
                      <strong>{p.clientName}</strong>{p.bookedBy && p.bookedBy !== p.clientName ? <span className="muted"> · lo pidió {p.bookedBy}</span> : null}
                      <br /><span className="muted">{fmtLong(p.startsAt)}</span>
                    </div>
                    <button className="btn ghost" onClick={() => setDate(localDay(p.startsAt))}>Ver día</button>
                    <button className="btn ok" onClick={() => confirm(p.id)}>Aceptar</button>
                  </div>
                ))}
              </section>
            )}

            <div className="stats" aria-label="Resumen del día">
              <div className="stat"><strong>{agenda ? booked : '–'}</strong><span>Citas</span></div>
              <div className={`stat ${pending ? 'hot' : ''}`}><strong>{agenda ? pending : '–'}</strong><span>Por confirmar</span></div>
              <div className="stat"><strong>{agenda ? free : '–'}</strong><span>Libres</span></div>
            </div>

            <section className="card" aria-label="Agenda del día">
              {!agenda ? (
                <div role="status" aria-label="Cargando agenda" style={{ display: 'grid', gap: 10 }}>
                  {[0, 1, 2, 3].map((i) => <div key={i} className="skel" style={{ height: 56 }} />)}
                </div>
              ) : !slots.length ? (
                <p className="muted">No trabajas este día.</p>
              ) : (
                <>
                  {booked > 0 && <p className="hint">Desliza una cita: derecha para aceptar, izquierda para cancelar.</p>}
                  <ol className="timeline">
                    {slots.map((s, i) => {
                      const a = s.appointment;
                      const isFree = (x: typeof s) => !x.appointment && x.status !== 'past';
                      if (!a && s.status === 'past') return null;
                      if (isFree(s)) {
                        if (i > 0 && isFree(slots[i - 1])) return null;
                        const run: typeof slots = [];
                        for (let j = i; j < slots.length && isFree(slots[j]); j++) run.push(slots[j]);
                        const short = (t: string) => fmt12(t).replace(' a. m.', ' am').replace(' p. m.', ' pm');
                        return (
                          <li key={s.time} className="tl free freegroup">
                            <time>{short(s.time)}</time>
                            <span className="pin" aria-hidden />
                            <div className="freerun">
                              <span className="freelbl">{run.length} {run.length === 1 ? 'hora libre' : 'horas libres'}</span>
                              <div className="fchips">{run.map((r) => <span key={r.time} className="fchip">{short(r.time)}</span>)}</div>
                            </div>
                          </li>
                        );
                      }
                      const upcoming = new Date(s.startsAt).getTime() > now;
                      const state = a ? (a.confirmed ? 'confirmed' : 'booked') : s.status;
                      return (
                        <li key={s.time} className={`tl ${state} ${s.status === 'past' ? 'past' : ''}`}>
                          <time>{fmt12(s.time).replace(' a. m.', ' am').replace(' p. m.', ' pm')}</time>
                          <span className="pin" aria-hidden />
                          {a ? (
                            <SwipeRow
                              onRight={upcoming && !a.confirmed ? () => confirm(a.id) : undefined}
                              onLeft={upcoming ? () => setAsking(a.id) : undefined}
                            >
                              <div className="row" style={{ border: 0, padding: 0 }}>
                                <div className="grow">
                                  <strong>{a.clientName}</strong>
                                  {a.bookedBy && a.bookedBy !== a.clientName ? <span className="muted"> · lo pidió {a.bookedBy}</span> : null}
                                  <br />
                                  <a className="muted" href={`https://wa.me/${a.clientPhone}`} target="_blank" rel="noreferrer">+{a.clientPhone}</a>
                                  <br />
                                  <span className={`badge ${a.confirmed ? 'ok' : 'wait'}`}>{a.confirmed ? 'Confirmada' : 'Pendiente'}</span>
                                </div>
                                {upcoming && (
                                  <div className="actions">
                                    {!a.confirmed && <button className="btn ok" onClick={() => confirm(a.id)}>Aceptar</button>}
                                    {a.confirmed && (
                                      <a className="btn ghost" target="_blank" rel="noreferrer" href={`https://wa.me/${a.clientPhone}?text=${encodeURIComponent(`Hola ${greetOf(a)}, ${a.bookedBy && a.bookedBy !== a.clientName ? `la cita de ${a.clientName}` : 'tu cita'} del ${fmtLong(s.startsAt)} quedó confirmada ✅ Te espero.`)}`}>Avisar por WhatsApp</a>
                                    )}
                                    {a.confirmed && <button className="btn ghost" onClick={() => setAvisoFor(avisoFor === a.id ? null : a.id)}>{a.notice ? 'Aviso ✓' : 'Avisar'}</button>}
                                    {asking === a.id ? null : <button className="btn ghost danger" onClick={() => setAsking(a.id)}>Cancelar</button>}
                                  </div>
                                )}
                              </div>
                              {avisoFor === a.id && (
                                <div className="avisos" role="group" aria-label="Avisar al cliente">
                                  <span className="avisos-t">Avisar al cliente</span>
                                  {[5, 10, 15, 20].map((m) => <button key={m} className="chip" onClick={() => sendNotice(a.id, 'late', m)}>Voy {m} min tarde</button>)}
                                  <button className="chip" onClick={() => sendNotice(a.id, 'early')}>Puedes venir ya</button>
                                  {a.notice && <button className="chip" onClick={() => sendNotice(a.id, 'clear')}>Quitar aviso</button>}
                                </div>
                              )}
                              {asking === a.id && (
                                <CancelForm key={a.id} defaultOpen onConfirm={(r) => cancel(a.id, r)} onAbort={() => setAsking(null)} />
                              )}
                            </SwipeRow>
                          ) : (
                            <p className="slot-free-row">{s.status === 'past' ? '—' : 'Libre'}</p>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                  {booked > 0 && (
                    <div className="row" style={{ borderTop: '1px solid var(--line)', marginTop: 4 }}>
                      <span className="grow muted">¿Se te presentó algo?</span>
                      <CancelForm label="No puedo atender este día" placeholder="Motivo (se le avisa a los clientes)" onConfirm={cancelDay} />
                    </div>
                  )}
                </>
              )}
            </section>
          </>
        ) : (
          <>
            <DaysOff onChanged={load} onCancelled={addAvisos} />
            <ScheduleEditor onSaved={() => { setTab('agenda'); load(); }} />
          </>
        )}
      </main>
    </Shell>
  );
}

function Shell({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <>
      <nav className="nav" aria-label="Principal"><Brand />{right ?? <Link href="/" className="nav-link">Ver como cliente</Link>}</nav>
      {children}
    </>
  );
}

function Login({ onLogin }: { onLogin: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  return (
    <Shell>
      <main className="wrap center login-wrap">
        <div className="login-glow" aria-hidden />
        <form
          className="auth2"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true); setError('');
            try { await api('/api/barber/login', { method: 'POST', body: JSON.stringify({ email, password }) }); onLogin(); }
            catch (err) { setError((err as Error).message); }
            finally { setBusy(false); }
          }}
        >
          <Logo size={76} />
          <h1>Hola, barbero</h1>
          <p className="muted">Entra para aceptar citas, cancelar y definir tu horario.</p>
          <label className="ifield">
            <span className="ilabel">Correo</span>
            <span className="ibox">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3" y="5" width="18" height="14" rx="3" /><path d="m4 8 8 6 8-6" /></svg>
              <input type="email" autoComplete="email" inputMode="email" autoCapitalize="none" placeholder="tucorreo@gmail.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            </span>
          </label>
          <label className="ifield">
            <span className="ilabel">Contraseña</span>
            <span className="ibox">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="4" y="10" width="16" height="11" rx="3" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>
              <input type={show ? 'text' : 'password'} autoComplete="current-password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} />
              <button type="button" className="ishow" onClick={() => setShow((v) => !v)} aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'}>{show ? 'Ocultar' : 'Ver'}</button>
            </span>
          </label>
          {error && <p className="alert err" role="alert">{error}</p>}
          <button className="btn lg block" disabled={busy}>{busy ? 'Ingresando…' : 'Entrar'}</button>
          <p className="login-foot">Acceso solo para el barbero</p>
        </form>
      </main>
    </Shell>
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

  if (!loaded) return error ? <p className="alert err" role="alert">{error}</p> : <div className="skel" style={{ height: 240 }} role="status" aria-label="Cargando horario" />;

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
              <input type="time" aria-label={`${WEEKDAYS[w]}: desde`} value={days[w]!.start} onChange={(e) => edit(w, 'start', e.target.value)} />
              <input type="time" aria-label={`${WEEKDAYS[w]}: hasta`} value={days[w]!.end} onChange={(e) => edit(w, 'end', e.target.value)} />
            </>
          )}
        </div>
      ))}
      {error && <p className="alert err" role="alert">{error}</p>}
      <button className="btn" onClick={save}>Guardar horario</button>
    </section>
  );
}

const prettyDate = (d: string) => {
  const t = new Date(`${d}T12:00:00Z`).toLocaleDateString('es-CO', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
  return t.charAt(0).toUpperCase() + t.slice(1);
};

/** Días libres (vacaciones, diligencias) y horarios especiales para una fecha concreta. */
function DaysOff({ onChanged, onCancelled }: { onChanged: () => void; onCancelled: (l: Aviso[]) => void }) {
  const [list, setList] = useState<DayOverride[] | null>(null);
  const [date, setDate] = useState(todayBogota);
  const [kind, setKind] = useState<'off' | 'special'>('off');
  const [start, setStart] = useState('14:00');
  const [end, setEnd] = useState('18:00');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const reload = useCallback(
    () => api<{ overrides: DayOverride[] }>('/api/barber/overrides').then((r) => setList(r.overrides)).catch((e) => setMsg({ ok: false, text: e.message })),
    [],
  );
  useEffect(() => { reload(); }, [reload]);

  async function save(cancelBookings = false, force?: string): Promise<void> {
    const d = force ?? date;
    const isOff = force ? true : kind === 'off';
    let before: Aviso[] = [];
    if (cancelBookings) {
      try {
        const ag = await api<Agenda>(`/api/barber/agenda?date=${d}`);
        before = ag.slots.filter((x) => x.appointment).map((x) => avisoOf(x.appointment!, x.startsAt, 'No voy a poder atender ese día'));
      } catch { /* sin lista */ }
    }
    setBusy(true);
    setMsg(null);
    try {
      await api('/api/barber/overrides', {
        method: 'PUT',
        body: JSON.stringify({ date: d, off: isOff, start, end, cancelBookings, reason: 'El barbero no atenderá ese día' }),
      });
      setMsg({ ok: true, text: isOff ? `Listo: ${prettyDate(d)} queda libre y ya nadie puede reservar.` : `Listo: ${prettyDate(d)} atiendes de ${fmt12(start)} a ${fmt12(end)}.` });
      if (before.length) onCancelled(before);
      await reload();
      onChanged();
    } catch (e) {
      const err = e as Error & { status?: number };
      if (err.status === 409 && window.confirm(`${err.message} ¿Las cancelo y les aviso a los clientes?`)) return save(true, force).finally(() => setBusy(false));
      setMsg({ ok: false, text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function remove(d: string) {
    try {
      await api('/api/barber/overrides', { method: 'DELETE', body: JSON.stringify({ date: d }) });
      await reload();
      onChanged();
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
  }

  const today = todayBogota();
  const tomorrow = addDays(today, 1);
  const isOther = date !== today && date !== tomorrow;
  const [showCal, setShowCal] = useState(false);

  return (
    <section className="card" aria-labelledby="t-off">
      <h3 id="t-off">Días libres y horarios</h3>
      <p className="muted">Cierra un día o cambia tu horario. Son 3 pasos.</p>

      <p className="dostep"><b>1</b> ¿Qué día?</p>
      <div className="chips" role="group" aria-label="Día">
        <button className={`chip ${date === today && !showCal ? 'active' : ''}`} aria-pressed={date === today && !showCal} onClick={() => { setDate(today); setShowCal(false); }}>Hoy</button>
        <button className={`chip ${date === tomorrow && !showCal ? 'active' : ''}`} aria-pressed={date === tomorrow && !showCal} onClick={() => { setDate(tomorrow); setShowCal(false); }}>Mañana</button>
        <button className={`chip ${showCal || isOther ? 'active' : ''}`} aria-pressed={showCal || isOther} onClick={() => setShowCal(true)}>Otro día</button>
      </div>
      {(showCal || isOther) && <DayPicker value={date} onChange={setDate} />}
      <p className="dopick">Día elegido: <strong>{prettyDate(date)}</strong></p>

      <p className="dostep"><b>2</b> ¿Qué pasa ese día?</p>
      <div className="doopts" role="group" aria-label="Qué pasa ese día">
        <button className={`doopt ${kind === 'off' ? 'on' : ''}`} aria-pressed={kind === 'off'} onClick={() => setKind('off')}>
          <span className="doopt-t">No trabajo</span>
          <span className="doopt-s">Nadie podrá pedir turno</span>
        </button>
        <button className={`doopt ${kind === 'special' ? 'on' : ''}`} aria-pressed={kind === 'special'} onClick={() => setKind('special')}>
          <span className="doopt-t">Otro horario</span>
          <span className="doopt-s">Atiendo solo en unas horas</span>
        </button>
      </div>
      {kind === 'special' && (
        <div className="row" style={{ border: 0, padding: 0 }}>
          <label className="field grow">Desde<input type="time" value={start} onChange={(e) => setStart(e.target.value)} /></label>
          <label className="field grow">Hasta<input type="time" value={end} onChange={(e) => setEnd(e.target.value)} /></label>
        </div>
      )}

      <p className="dostep"><b>3</b> Guardar</p>
      {msg && <p className={`alert ${msg.ok ? '' : 'err'}`} role={msg.ok ? 'status' : 'alert'} style={msg.ok ? { borderColor: 'var(--ok)', color: 'var(--ok)', background: 'var(--ok-bg)' } : undefined}>{msg.text}</p>}
      <button className="btn" disabled={busy} onClick={() => save()}>{busy ? 'Guardando…' : kind === 'off' ? `Cerrar ${prettyDate(date)}` : `Guardar horario de ${prettyDate(date)}`}</button>

      {list && list.length > 0 && (
        <div>
          <h3 style={{ fontSize: '1rem', marginTop: 6 }}>Fechas con cambios</h3>
          {list.map((o) => (
            <div key={o.date} className="row">
              <div className="grow">
                <strong>{prettyDate(o.date)}</strong>
                <br />
                <span className="muted">{o.off ? 'Día libre' : `Atiendes ${fmt12(o.start!)} – ${fmt12(o.end!)}`}</span>
              </div>
              <button className="btn ghost" onClick={() => remove(o.date)}>Quitar</button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

const b64 = (k: string) => {
  const pad = '='.repeat((4 - (k.length % 4)) % 4);
  const raw = atob((k + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

/** Activa las notificaciones del celular (llegan aunque la página esté cerrada). */
function PushToggle() {
  type St = 'cargando' | 'no-soportado' | 'ios' | 'bloqueado' | 'apagado' | 'activo';
  const [st, setSt] = useState<St>('cargando');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? '';

  useEffect(() => {
    (async () => {
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone;
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return setSt(ios && !standalone ? 'ios' : 'no-soportado');
      if (Notification.permission === 'denied') return setSt('bloqueado');
      const reg = await navigator.serviceWorker.getRegistration('/sw.js');
      const sub = await reg?.pushManager.getSubscription();
      setSt(sub && Notification.permission === 'granted' ? 'activo' : 'apagado');
    })().catch(() => setSt('no-soportado'));
  }, []);

  async function enable() {
    setBusy(true); setMsg('');
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { setSt(perm === 'denied' ? 'bloqueado' : 'apagado'); return; }
      const reg = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(KEY) }));
      await api('/api/barber/push', { method: 'POST', body: JSON.stringify({ subscription: sub.toJSON() }) });
      setSt('activo');
      await api('/api/barber/push', { method: 'POST', body: JSON.stringify({ test: true }) }).catch(() => setMsg('Activado, pero no pude mandar el aviso de prueba.'));
    } catch (e) {
      setMsg((e as Error).message || 'No se pudo activar. Intenta de nuevo.');
    } finally { setBusy(false); }
  }

  async function disable() {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration('/sw.js');
      const sub = await reg?.pushManager.getSubscription();
      if (sub) { await api('/api/barber/push', { method: 'DELETE', body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {}); await sub.unsubscribe(); }
      setSt('apagado');
    } finally { setBusy(false); }
  }

  if (st === 'cargando' || !KEY) return null;
  // Ya activado: no se muestra más (solo si hay un error que contar)
  if (st === 'activo') return msg ? <section className="card push"><p className="alert err" role="alert">{msg}</p></section> : null;
  return (
    <section className="card push">
      <div className="row" style={{ border: 0, padding: 0 }}>
        <span className="push-bell" aria-hidden>🔔</span>
        <div className="grow">
          <strong>Recibe un aviso en tu celular con cada cita</strong>
          <br />
          <span className="muted">
            {st === 'ios' ? 'En iPhone: abre esta página en Safari → botón Compartir → “Agregar a pantalla de inicio”, ábrela desde ese icono y vuelve aquí a activar los avisos.'
              : st === 'bloqueado' ? 'Los avisos están bloqueados. Actívalos en los ajustes del navegador para este sitio y recarga.'
              : st === 'no-soportado' ? 'Este navegador no permite avisos. Prueba con Chrome (Android) o instala la página en tu pantalla de inicio.'
              : 'Suena como cualquier notificación, aunque tengas la página cerrada.'}
          </span>
        </div>
        {st === 'apagado' && <button className="btn" disabled={busy} onClick={enable}>{busy ? 'Activando…' : 'Activar avisos'}</button>}
      </div>
      {msg && <p className="alert err" role="alert">{msg}</p>}
    </section>
  );
}
