import { appointments, barbers } from './firebase';
import { dayRange, fmtHM, localDate, toMinutes, weekdayOf } from './time';
import type { AvailabilityDay, DayOverride, Slot } from './types';

export type DayClosed = 'off' | 'rest' | null; // off: día libre marcado por el barbero · rest: no trabaja ese día de la semana

/** Turnos del día para un barbero. null si el barbero no existe o está inactivo. */
export async function getDaySlots(barberId: string, date: string, withClients = false): Promise<Slot[] | null> {
  return (await getDay(barberId, date, withClients))?.slots ?? null;
}

export async function getDay(barberId: string, date: string, withClients = false): Promise<{ slots: Slot[]; closed: DayClosed; name: string } | null> {
  const [from, to] = dayRange(date);
  const [barber, appts] = await Promise.all([
    barbers().doc(barberId).get(),
    appointments()
      .where('barberId', '==', barberId)
      .where('status', '==', 'booked')
      .where('startsAt', '>=', from)
      .where('startsAt', '<', to)
      .get(),
  ]);
  const b = barber.data();
  if (!b || !b.active) return null;

  const step: number = b.slotMinutes;
  const override = ((b.overrides ?? []) as DayOverride[]).find((o) => o.date === date);
  const ranges: { start: string; end: string }[] = override
    ? override.off || !override.start || !override.end ? [] : [{ start: override.start, end: override.end }]
    : ((b.availability ?? []) as AvailabilityDay[])
        .filter((d) => d.weekday === weekdayOf(date))
        .sort((x, y) => x.start.localeCompare(y.start));
  const now = Date.now();
  const booked = new Map(appts.docs.map((d) => [d.get('startsAt').toMillis() as number, d]));
  const slots: Slot[] = [];

  for (const r of ranges) {
    for (let m = toMinutes(r.start); m + step <= toMinutes(r.end); m += step) {
      const time = fmtHM(m);
      const start = localDate(date, time);
      const a = booked.get(start.getTime());
      slots.push({
        time,
        startsAt: start.toISOString(),
        status: a ? 'booked' : start.getTime() <= now ? 'past' : 'free',
        ...(a && withClients
          ? { appointment: { id: a.id, clientName: a.get('clientName'), clientPhone: a.get('clientPhone'), confirmed: a.get('confirmed') === true, bookedBy: a.get('bookedBy'), notice: a.get('notice')?.kind ?? null } }
          : {}),
      });
    }
  }
  return { name: b.name as string, slots, closed: slots.length ? null : override?.off ? 'off' : !override && ranges.length === 0 ? 'rest' : null };
}
