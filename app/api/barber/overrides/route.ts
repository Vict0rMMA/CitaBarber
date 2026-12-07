import { cancelDay } from '@/lib/actions';
import { appointments } from '@/lib/firebase';
import { fail, handle, json, readJson } from '@/lib/http';
import { listOverrides, removeOverride, setOverride } from '@/lib/overrides';
import { getSession } from '@/lib/session';
import { dayRange, todayBogota } from '@/lib/time';
import { cleanText, isDate, isHM } from '@/lib/validate';

export const dynamic = 'force-dynamic';

export const GET = () =>
  handle(async () => {
    const session = await getSession();
    if (!session) return fail('No autorizado', 401);
    return json({ overrides: await listOverrides(session.barberId) });
  });

/** Marca una fecha como día libre o con horario especial. */
export const PUT = (req: Request) =>
  handle(async () => {
    const session = await getSession();
    if (!session) return fail('No autorizado', 401);
    const body = await readJson(req);
    const date = body?.date;
    if (!isDate(date) || date < todayBogota()) return fail('Elige una fecha de hoy en adelante');
    const off = body?.off === true;
    const start = body?.start as string;
    const end = body?.end as string;
    if (!off && (!isHM(start) || !isHM(end) || end <= start)) return fail('Rango de horas inválido');

    if (off) {
      const [from, to] = dayRange(date);
      const booked = (
        await appointments().where('barberId', '==', session.barberId).where('status', '==', 'booked').where('startsAt', '>=', from).where('startsAt', '<', to).get()
      ).size;
      if (booked > 0) {
        if (body?.cancelBookings !== true) return json({ error: `Ese día tienes ${booked} ${booked === 1 ? 'cita' : 'citas'}.`, count: booked }, 409);
        const reason = cleanText(body?.reason, 3, 200) ?? 'El barbero no atenderá ese día';
        await cancelDay(session.barberId, date, reason);
      }
    }
    await setOverride(session.barberId, off ? { date, off: true } : { date, start, end });
    return json({ ok: true });
  });

export const DELETE = (req: Request) =>
  handle(async () => {
    const session = await getSession();
    if (!session) return fail('No autorizado', 401);
    const body = await readJson(req);
    if (!isDate(body?.date)) return fail('Fecha inválida');
    await removeOverride(session.barberId, body.date as string);
    return json({ ok: true });
  });
