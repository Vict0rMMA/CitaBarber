import { barbers } from './firebase';
import { getDaySlots } from './slots';
import { fmt12, nextDays, todayBogota } from './time';
import type { Barber } from './types';

export type NextFree = { label: string; times: string[] } | null;

/** Datos públicos de la portada (barberos y primeros turnos libres). Se calcula en el servidor y se cachea. */
export async function getPublicInit(): Promise<{ barbers: Barber[]; nextFree: NextFree }> {
  try {
    const snap = await barbers().where('active', '==', true).get();
    const list: Barber[] = snap.docs.map((d) => ({ id: d.id, name: d.get('name') as string })).sort((a, b) => a.name.localeCompare(b.name));
    if (!list[0]) return { barbers: [], nextFree: null };

    const days = nextDays(4);
    const results = await Promise.all(days.map((d) => getDaySlots(list[0].id, d.date).catch(() => null)));
    const today = todayBogota();
    for (let i = 0; i < days.length; i++) {
      const free = (results[i] ?? []).filter((s) => s.status === 'free').slice(0, 4);
      if (free.length) {
        const d = days[i];
        const label = d.date === today ? 'Hoy' : i === 1 ? 'Mañana' : `${d.weekday} ${d.day}`;
        return { barbers: list, nextFree: { label, times: free.map((s) => fmt12(s.time)) } };
      }
    }
    return { barbers: list, nextFree: null };
  } catch {
    return { barbers: [], nextFree: null };
  }
}
