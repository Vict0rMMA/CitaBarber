'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { fmt12, nextDays, todayBogota } from '@/lib/time';
import type { Barber, Slot } from '@/lib/types';

type Found = { label: string; times: string[] } | null;

/** Primeros turnos libres reales (hoy, o el primer día que tenga), para ver de un vistazo cuándo hay cupo. */
export function NextSlots() {
  const [found, setFound] = useState<Found | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [b] = await api<Barber[]>('/api/barbers');
        if (!b) return alive && setFound(null);
        const today = todayBogota();
        for (const d of nextDays(4)) {
          const slots = await api<Slot[]>(`/api/slots?barberId=${b.id}&date=${d.date}`);
          const free = slots.filter((s) => s.status === 'free').slice(0, 4);
          if (free.length) {
            const label = d.date === today ? 'Hoy' : d.date === nextDays(2)[1].date ? 'Mañana' : `${d.weekday} ${d.day}`;
            return alive && setFound({ label, times: free.map((s) => fmt12(s.time)) });
          }
        }
        alive && setFound(null);
      } catch {
        alive && setFound(null);
      }
    })();
    return () => { alive = false; };
  }, []);

  if (found === null) return null;
  return (
    <div className="slots-now" aria-live="polite">
      {found === undefined ? (
        <div className="skel" style={{ height: 42, width: 280 }} role="status" aria-label="Buscando turnos libres" />
      ) : (
        <>
          <span>Próximos turnos libres · {found.label}</span>
          <div className="list">
            {found.times.map((t) => <a key={t} href="#reservar">{t}</a>)}
          </div>
        </>
      )}
    </div>
  );
}
