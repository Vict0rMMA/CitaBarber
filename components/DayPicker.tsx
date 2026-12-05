'use client';
import { useMemo } from 'react';
import { nextDays } from '@/lib/time';

type Props = { value: string; onChange: (date: string) => void; days?: number };

export function DayPicker({ value, onChange, days = 14 }: Props) {
  const list = useMemo(() => nextDays(days), [days]);
  return (
    <div className="days" role="tablist">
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
  );
}
