'use client';
import { fmt12 } from '@/lib/time';
import type { Slot } from '@/lib/types';

const LABEL = { free: 'Disponible', booked: 'Ocupado', past: 'Ya pasó' } as const;

type Props = {
  slots: Slot[];
  loading?: boolean;
  selected?: string;
  onPick?: (s: Slot) => void;
  /** Para turnos dobles: marca como no elegible lo que no tenga el siguiente turno libre. */
  unavailable?: (s: Slot, i: number) => boolean;
};

export function SlotGrid({ slots, loading, selected, onPick, unavailable }: Props) {
  if (loading && !slots.length) {
    return (
      <div className="skel-slots" role="status" aria-label="Cargando horarios">
        {Array.from({ length: 9 }, (_, i) => <div key={i} className="skel" />)}
      </div>
    );
  }
  if (!slots.length) return <p className="muted">No hay horario disponible este día. Prueba con otro día.</p>;
  return (
    <>
      <div className="slots" role="group" aria-label="Horas disponibles">
        {slots.map((s, i) => {
          const blocked = s.status === 'free' && unavailable?.(s, i);
          return (
            <button
              key={s.time}
              className={`slot ${blocked ? 'nopair' : s.status} ${selected === s.time ? 'selected' : ''}`}
              disabled={s.status !== 'free' || blocked || !onPick}
              aria-pressed={selected === s.time}
              aria-label={`${fmt12(s.time)}, ${blocked ? 'sin turno seguido libre' : LABEL[s.status]}`}
              onClick={() => onPick?.(s)}
            >
              {fmt12(s.time)}
            </button>
          );
        })}
      </div>
      <div className="legend">
        <span><i className="dot free" /> Libre</span>
        <span><i className="dot booked" /> Ocupado</span>
        <span><i className="dot past" /> Pasado</span>
      </div>
    </>
  );
}
