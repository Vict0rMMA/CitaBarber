'use client';
import { fmt12 } from '@/lib/time';
import type { Slot } from '@/lib/types';

const LABEL = { free: 'Disponible', booked: 'Ocupado', past: 'Ya pasó' } as const;

type Props = { slots: Slot[]; loading?: boolean; selected?: string; onPick?: (s: Slot) => void };

export function SlotGrid({ slots, loading, selected, onPick }: Props) {
  if (loading && !slots.length) return <p className="muted">Cargando horarios…</p>;
  if (!slots.length) return <p className="muted">No hay horario disponible este día.</p>;
  return (
    <>
      <div className="slots">
        {slots.map((s) => (
          <button
            key={s.time}
            className={`slot ${s.status} ${selected === s.time ? 'selected' : ''}`}
            disabled={s.status !== 'free' || !onPick}
            title={LABEL[s.status]}
            onClick={() => onPick?.(s)}
          >
            {fmt12(s.time)}
          </button>
        ))}
      </div>
      <div className="legend">
        <span><i className="dot free" /> Libre</span><span><i className="dot booked" /> Ocupado</span><span><i className="dot past" /> Pasado</span>
      </div>
    </>
  );
}
