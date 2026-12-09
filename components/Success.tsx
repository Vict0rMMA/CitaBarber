'use client';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { downloadIcs } from '@/lib/calendar';
import { fmtLong } from '@/lib/time';

export type Notice = { kind: 'late' | 'early'; minutes: number | null };
export type Booked = { id: string; token: string; startsAt: string; minutes: number; person: string; barberName: string; confirmed?: boolean; cancelled?: boolean; reason?: string; notice?: Notice | null };

/** Pantalla de éxito al reservar: check animado, resumen y botón para agregar al calendario. */
export function Success({ bookings, onClose }: { bookings: Booked[]; onClose: () => void }) {
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    btn.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);

  const first = bookings[0];
  const total = bookings.length * first.minutes;
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="ok-title" onClick={onClose}>
      <div className="success" onClick={(e) => e.stopPropagation()}>
        <div className="check-ring" aria-hidden>
          <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
        </div>
        <h2 id="ok-title">¡Cita solicitada!</h2>
        <p className="muted">Queda pendiente hasta que {first.barberName} la confirme. Verás el estado en “Mis citas”.</p>
        <div className="summary">
          <div className="row"><span className="grow muted">Barbero</span><strong>{first.barberName}</strong></div>
          <div className="row"><span className="grow muted">Cuándo</span><strong>{fmtLong(first.startsAt)}</strong></div>
          {bookings.length > 1 ? (
            <div className="row"><span className="grow muted">Para</span><strong>{bookings.map((b) => b.person).join(' y ')}</strong></div>
          ) : null}
          <div className="row"><span className="grow muted">Duración</span><strong>{total} min</strong></div>
        </div>
        <div className="stack">
          <button
            className="btn block"
            onClick={() =>
              downloadIcs({
                title: `Cita con ${first.barberName} · CitaBarber`,
                startsAt: first.startsAt,
                minutes: total,
                description: bookings.length > 1 ? `Para ${bookings.map((b) => b.person).join(' y ')}` : '',
              })
            }
          >
            Agregar al calendario
          </button>
          <Link href="/mi-cita" className="btn ghost block">Ver si ya me aceptó</Link>
          <button ref={btn} className="btn ghost block" onClick={onClose}>Listo</button>
        </div>
      </div>
    </div>
  );
}
