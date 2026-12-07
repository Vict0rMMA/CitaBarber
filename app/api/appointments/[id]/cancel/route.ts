import { appointments } from '@/lib/firebase';
import { cancelAppointment } from '@/lib/actions';
import { fail, handle, json, readJson } from '@/lib/http';
import { getSession, safeTokenEqual } from '@/lib/session';
import { cleanText, isId } from '@/lib/validate';

type Ctx = { params: Promise<{ id: string }> };

export const POST = (req: Request, { params }: Ctx) =>
  handle(async () => {
    const { id } = await params;
    if (!isId(id)) return fail('Cita no encontrada', 404);
    const body = await readJson(req);
    const reason = cleanText(body?.reason, 3, 200);
    if (!reason) return fail('Escribe el motivo (3 a 200 caracteres)');

    const a = (await appointments().doc(id).get()).data();
    if (!a || a.status !== 'booked') return fail('La cita no existe o ya fue cancelada', 404);

    const session = await getSession();
    const byBarber = session?.barberId === a.barberId;
    const byClient = !byBarber && typeof body?.token === 'string' && safeTokenEqual(body.token, a.cancelToken);
    if (!byBarber && !byClient) return fail('No autorizado', 403);

    const r = await cancelAppointment(id, reason, byBarber ? 'barber' : 'client');
    return r.ok ? json({ ok: true }) : fail(r.error, r.status);
  });
