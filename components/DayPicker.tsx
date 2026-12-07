'use client';
import { useMemo, useRef } from 'react';
import { nextDays } from '@/lib/time';

type Props = { value: string; onChange: (date: string) => void; days?: number };

export function DayPicker({ value, onChange, days = 14 }: Props) {
  const list = useMemo(() => nextDays(days), [days]);
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef({ on: false, x: 0, left: 0, moved: false });

  const scrollBy = (dir: number) => ref.current?.scrollBy({ left: dir * 240, behavior: 'smooth' });

  // Arrastrar con el mouse (en el celular ya se desliza con el dedo)
  const down = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || !ref.current) return;
    drag.current = { on: true, x: e.clientX, left: ref.current.scrollLeft, moved: false };
  };
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d.on || !ref.current) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > 5) { d.moved = true; ref.current.classList.add('dragging'); }
    if (d.moved) ref.current.scrollLeft = d.left - dx;
  };
  const up = () => {
    drag.current.on = false;
    ref.current?.classList.remove('dragging');
  };

  return (
    <div className="days-wrap">
      <button type="button" className="days-arrow l" aria-label="Días anteriores" onClick={() => scrollBy(-1)}>‹</button>
      <div
        ref={ref}
        className="days"
        role="tablist"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerLeave={up}
        onClickCapture={(e) => { if (drag.current.moved) { e.stopPropagation(); e.preventDefault(); drag.current.moved = false; } }}
      >
        {list.map((d) => (
          <button
            key={d.date}
            role="tab"
            aria-selected={d.date === value}
            className={`day ${d.date === value ? 'active' : ''}`}
            onClick={() => onChange(d.date)}
          >
            <span>{d.weekday}</span>
            <strong>{d.day}</strong>
          </button>
        ))}
      </div>
      <button type="button" className="days-arrow r" aria-label="Más días" onClick={() => scrollBy(1)}>›</button>
    </div>
  );
}
