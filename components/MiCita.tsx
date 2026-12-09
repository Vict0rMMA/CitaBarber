'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CancelForm } from '@/components/CancelForm';
import { Notice, type NoticeData } from '@/components/Notice';
import type { Booked } from '@/components/Success';
import { api } from '@/lib/api';
import { useLive } from '@/lib/useLive';
import { fmtLong, localDate, todayBogota } from '@/lib/time';
import { normalizePhone } from '@/lib/validate';

const store = {
  get: <T,>(k: string, fb: T): T => {
    try { return JSON.parse(localStorage.getItem(k) ?? '') as T; } catch { return fb; }
  },
  set: (k: string, v: unknown) => localStorage.setItem(k, JSON.stringify(v)),
};

type Status = { status: string; confirmed: boolean; reason: string | null; by: string | null; notice: Booked['notice'] };

/** Aviso del barbero: va retrasado o hay espacio antes. */
function Heads({ n, name }: { n?: Booked['notice']; name: string }) {
  if (!n) return null;
  return n.kind === 'late'
    ? <p className={`heads late`}><b>{name} va unos {n.minutes} min retrasado.</b> Tu cita se corre un poco, no te afanes.</p>
    : <p className={`heads early`}><b>Hay espacio antes.</b> Si quieres, puedes ir ya.</p>;
}

/** Página "Mi cita": estado de tus citas guardadas en este celular y consulta por número. */
export function MiCita() {
  const [bookings, setBookings] = useState<Booked[]>([]);
  const [msg, setMsg] = useState<NoticeData>(null);
  const save = (list: Booked[]) => { setBookings(list); store.set('citas', list); };
  const ref = useRef<Booked[]>([]);
  ref.current = bookings;
  const go = (path: string) => { window.location.href = path; };

  // Carga las citas guardadas (se borran cuando pasa el día) y trae su estado actual
  const refresh = useCallback(async (first = false) => {
    const dayStart = localDate(todayBogota(), '00:00').getTime();
    const mine = (first ? store.get<Booked[]>('citas', []) : ref.current).filter((b) => new Date(b.startsAt).getTime() >= dayStart);
    if (first) setBookings(mine);
    if (!mine.length) { if (ref.current.length || first) save([]); return; }
    const list = await Promise.all(
      mine.map((b) =>
        b.cancelled
          ? Promise.resolve(b)
          : api<Status>(`/api/appointments/${b.id}/status?token=${b.token}`)
              .then((x) => (x.status === 'booked' ? { ...b, confirmed: x.confirmed, notice: x.notice ?? null } : x.status === 'cancelled' && x.by === 'barber' ? { ...b, cancelled: true, reason: x.reason ?? '' } : null))
              .catch((e: Error & { status?: number }) => (e.status === 404 ? null : b)),
      ),
    );
    const next = list.filter(Boolean) as Booked[];
    const justCancelled = next.find((n) => n.cancelled && !mine.find((m) => m.id === n.id)?.cancelled);
    if (justCancelled) setMsg({ ok: false, title: 'Tu cita fue cancelada', text: `${justCancelled.barberName} canceló tu cita del ${fmtLong(justCancelled.startsAt)}.${justCancelled.reason ? ` Motivo: ${justCancelled.reason}.` : ''} Puedes pedir otro turno.` });
    if (JSON.stringify(next) !== JSON.stringify(mine) || first) save(next);
  }, []);
  useEffect(() => { refresh(true); }, [refresh]);
  useLive(() => refresh(), 15_000);

  async function cancel(b: Booked, reason: string) {
    try {
      await api(`/api/appointments/${b.id}/cancel`, { method: 'POST', body: JSON.stringify({ token: b.token, reason }) });
      save(bookings.filter((x) => x.id !== b.id));
      setMsg({ ok: true, title: 'Cita cancelada', text: 'El turno quedó libre otra vez.' });
    } catch (e) {
      const err = e as Error & { status?: number };
      if (err.status === 404) save(bookings.filter((x) => x.id !== b.id));
      setMsg({ ok: false, text: err.message });
    }
  }

  // Consultar con el celular (por si cerró la app, cambió de navegador o borró los datos)
  const [lookPhone, setLookPhone] = useState('');
  const [found, setFound] = useState<{ startsAt: string; confirmed: boolean; cancelled?: boolean; reason?: string; barberName: string; notice?: Booked['notice'] }[] | null>(null);
  const [looking, setLooking] = useState(false);
  const [lookKey, setLookKey] = useState(0);
  const lkRef = useRef<HTMLDivElement>(null);
  async function lookup() {
    if (!lookPhone.trim()) { setFound(null); return setMsg({ ok: false, title: 'Escribe tu celular', text: 'Pon el número con el que pediste el turno y toca “Ver mi cita”.' }); }
    const phone = normalizePhone(lookPhone);
    if (!phone) return setMsg({ ok: false, title: 'Revisa tu celular', text: 'Escríbelo con 10 dígitos, empezando por 3. Ejemplo: 3001234567.' });
    setLooking(true);
    try {
      setFound((await api<{ citas: { startsAt: string; confirmed: boolean; cancelled?: boolean; reason?: string; barberName: string; notice?: Booked['notice'] }[] }>('/api/appointments/lookup', { method: 'POST', body: JSON.stringify({ phone }) })).citas);
      setLookKey((k) => k + 1);
      setTimeout(() => lkRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
    }
    catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
    finally { setLooking(false); }
  }

  return (
    <section className="sec mine" aria-labelledby="t-mis">
      <div className="sec-head">
        <h1 id="t-mis" className="mine-title">Mi cita</h1>
        <p className="muted">Mira si el barbero ya aceptó tu turno.</p>
      </div>
      <Notice value={msg} onClose={() => setMsg(null)} />
    <div className="mine-card">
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
          {!b.cancelled && <Heads n={b.notice} name={b.barberName} />}
        </div>
        {b.cancelled ? (
          <div className="actions">
            <button className="btn" onClick={() => go('/#reservar')}>Pedir otro turno</button>
            <button className="btn ghost" onClick={() => save(bookings.filter((x) => x.id !== b.id))}>Quitar</button>
          </div>
        ) : (
          <CancelForm onConfirm={(r) => cancel(b, r)} />
        )}
      </div>
    ))}
    {bookings.some((b) => !b.confirmed && !b.cancelled) && <p className="hint">Esta página se actualiza sola: cuando el barbero confirme, aquí aparece “Confirmada”.</p>}
    <div className="lookup">
      <div className="lookup-head">
        <span className="lookup-ico" aria-hidden>
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M8 3v4M16 3v4M3 10h18m-10 5 2 2 4-4" /></svg>
        </span>
        <div>
          <strong>{bookings.length > 0 ? '¿Pediste desde otro celular?' : 'Consulta tu turno'}</strong>
          <span className="muted">Escribe tu número y mira el estado de tu cita.</span>
        </div>
      </div>
      <div className="lookup-row">
        <label className="phone-field">
          <span aria-hidden>+57</span>
          <input type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="300 123 4567" aria-label="Tu celular" value={lookPhone} onChange={(e) => setLookPhone(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && lookup()} />
        </label>
        <button className="btn lg" disabled={looking} onClick={lookup}>{looking ? 'Buscando…' : 'Ver mi cita'}</button>
      </div>
      {found && (
        <div className="lk" ref={lkRef} aria-live="polite">
          {found.length === 0 ? (
            <div className="lk-card none" key={`n${lookKey}`}>
              <span className="lk-ico"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg></span>
              <div><strong>No encontré citas</strong><p className="muted">No hay citas próximas con ese celular. Revisa que sea el mismo con el que pediste el turno.</p></div>
            </div>
          ) : (
            found.map((c, i) => (
              <div key={`${lookKey}-${i}`} className={`lk-card ${c.cancelled ? 'bad' : c.confirmed ? 'ok' : 'wait'}`}>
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
                  {!c.cancelled && <Heads n={c.notice} name={c.barberName} />}
                  {c.cancelled && <button className="btn" style={{ marginTop: 8, minHeight: 40 }} onClick={() => go('/#reservar')}>Pedir otro turno</button>}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  </div>

    </section>
  );
}
