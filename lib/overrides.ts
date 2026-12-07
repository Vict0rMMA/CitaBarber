import { barbers } from './firebase';
import { todayBogota } from './time';
import type { DayOverride } from './types';

/** Guarda (o reemplaza) la excepción de una fecha y limpia las ya pasadas. */
export async function setOverride(barberId: string, o: DayOverride) {
  const ref = barbers().doc(barberId);
  const today = todayBogota();
  const cur = (((await ref.get()).get('overrides') ?? []) as DayOverride[]).filter((x) => x.date >= today && x.date !== o.date);
  const clean: DayOverride = o.off ? { date: o.date, off: true } : { date: o.date, start: o.start, end: o.end };
  await ref.update({ overrides: [...cur, clean].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 150) });
}

export async function removeOverride(barberId: string, date: string) {
  const ref = barbers().doc(barberId);
  const cur = ((await ref.get()).get('overrides') ?? []) as DayOverride[];
  await ref.update({ overrides: cur.filter((x) => x.date !== date) });
}

export async function listOverrides(barberId: string): Promise<DayOverride[]> {
  const today = todayBogota();
  return (((await barbers().doc(barberId).get()).get('overrides') ?? []) as DayOverride[]).filter((x) => x.date >= today);
}
