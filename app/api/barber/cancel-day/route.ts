import { cancelDay } from '@/lib/actions';
import { setOverride } from '@/lib/overrides';
import { fail, handle, json, readJson } from '@/lib/http';
import { getSession } from '@/lib/session';
import { cleanText, isDate } from '@/lib/validate';

/** El barbero cancela todas sus citas de un día ("no puedo atender hoy"). */
export const POST = (req: Request) =>
  handle(async () => {
    const session = await getSession();
    if (!session) return fail('No autorizado', 401);
    const body = await readJson(req);
    const reason = cleanText(body?.reason, 3, 200);
    if (!isDate(body?.date)) return fail('Fecha inválida');
    if (!reason) return fail('Escribe el motivo (3 a 200 caracteres)');
    const cancelled = await cancelDay(session.barberId, body.date as string, reason);
    await setOverride(session.barberId, { date: body.date as string, off: true });
    return json({ cancelled });
  });
