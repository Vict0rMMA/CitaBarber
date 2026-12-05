import { barbers } from '@/lib/firebase';
import { fail, handle, json, readJson } from '@/lib/http';
import { getSession } from '@/lib/session';
import type { AvailabilityDay } from '@/lib/types';
import { isHM } from '@/lib/validate';

export const dynamic = 'force-dynamic';
const SLOT_OPTIONS = [15, 20, 30, 45, 60];

export const GET = () =>
  handle(async () => {
    const session = await getSession();
    if (!session) return fail('No autorizado', 401);
    const b = (await barbers().doc(session.barberId).get()).data();
    if (!b) return fail('No se pudo cargar el horario', 500);
    const days: AvailabilityDay[] = [...((b.availability ?? []) as AvailabilityDay[])].sort((x, y) => x.weekday - y.weekday);
    return json({ slotMinutes: b.slotMinutes, days });
  });

export const PUT = (req: Request) =>
  handle(async () => {
    const session = await getSession();
    if (!session) return fail('No autorizado', 401);
    const body = await readJson(req);
    const slotMinutes = Number(body?.slotMinutes);
    const days = body?.days as AvailabilityDay[] | undefined;

    if (!SLOT_OPTIONS.includes(slotMinutes)) return fail('Duración de turno inválida');
    if (!Array.isArray(days) || days.length > 7) return fail('Horario inválido');
    const seen = new Set<number>();
    for (const d of days) {
      if (!Number.isInteger(d?.weekday) || d.weekday < 0 || d.weekday > 6 || seen.has(d.weekday)) return fail('Día inválido');
      if (!isHM(d.start) || !isHM(d.end) || d.end <= d.start) return fail('Rango de horas inválido');
      seen.add(d.weekday);
    }

    const availability = days.map((d) => ({ weekday: d.weekday, start: d.start, end: d.end }));
    await barbers().doc(session.barberId).update({ slotMinutes, availability });
    return json({ ok: true });
  });
