'use client';
import { useMemo, useState } from 'react';
import { addDays, todayBogota } from '@/lib/time';

type Props = { value: string; onChange: (date: string) => void; months?: number };

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const SEMANA = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const pad = (n: number) => String(n).padStart(2, '0');

/** Calendario del mes completo (del 1 al 30/31). Los días pasados no se pueden elegir. */
export function DayPicker({ value, onChange, months = 4 }: Props) {
  const today = todayBogota();
  const [ty, tm] = today.split('-').map(Number);
  const [vy, vm] = (value || today).split('-').map(Number);
  const [view, setView] = useState({ y: vy, m: vm }); // m: 1-12

  const offset = (view.y - ty) * 12 + (view.m - tm);
  const cells = useMemo(() => {
    const first = `${view.y}-${pad(view.m)}-01`;
    const dow = (new Date(`${first}T12:00:00Z`).getUTCDay() + 6) % 7; // lunes = 0
    const total = new Date(Date.UTC(view.y, view.m, 0)).getUTCDate();
    return [...Array(dow).fill(null), ...Array.from({ length: total }, (_, i) => `${view.y}-${pad(view.m)}-${pad(i + 1)}`)] as (string | null)[];
  }, [view]);

  const go = (delta: number) => {
    const d = new Date(Date.UTC(view.y, view.m - 1 + delta, 1));
    setView({ y: d.getUTCFullYear(), m: d.getUTCMonth() + 1 });
  };
  const limit = addDays(today, months * 31);
  const pretty = value ? new Date(`${value}T12:00:00Z`).toLocaleDateString('es-CO', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '') : '';

  return (
    <div className="cal">
      <div className="cal-head">
        <button type="button" className="cal-nav" aria-label="Mes anterior" disabled={offset <= 0} onClick={() => go(-1)}>‹</button>
        <strong key={`${view.y}-${view.m}`} className="cal-title">{MESES[view.m - 1]} {view.y}</strong>
        <button type="button" className="cal-nav" aria-label="Mes siguiente" disabled={offset >= months - 1} onClick={() => go(1)}>›</button>
      </div>
      <div className="cal-grid" role="grid" key={`${view.y}-${view.m}`}>
        {SEMANA.map((d, i) => <span key={i} className="cal-dow" aria-hidden>{d}</span>)}
        {cells.map((date, i) =>
          date ? (
            <button
              key={date}
              type="button"
              className={`cal-day ${date === value ? 'active' : ''} ${date === today ? 'today' : ''}`}
              disabled={date < today || date > limit}
              aria-pressed={date === value}
              aria-label={date}
              onClick={() => onChange(date)}
            >
              {Number(date.slice(8))}
            </button>
          ) : (
            <span key={`e${i}`} />
          ),
        )}
      </div>
      {pretty && <p className="cal-pick">Elegiste: <b>{pretty}</b></p>}
    </div>
  );
}
