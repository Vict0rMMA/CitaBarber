import { appointments } from '@/lib/firebase';
import { fail, handle, json, readJson } from '@/lib/http';
import { getSession } from '@/lib/session';
import { isId } from '@/lib/validate';

type Ctx = { params: Promise<{ id: string }> };

/** El barbero (con sesión) le avisa al cliente: "voy retrasado X min", "puedes venir ya" o quita el aviso. */
export const POST = (req: Request, { params }: Ctx) =>
  handle(async () => {
    const session = await getSession();
    if (!session) return fail('No autorizado', 401);
    const { id } = await params;
    if (!isId(id)) return fail('Cita no encontrada', 404);
    const body = await readJson(req);
    const kind = String(body?.kind ?? '');
    const minutes = Math.round(Number(body?.minutes));
    const ref = appointments().doc(id);
    const a = (await ref.get()).data();
    if (!a || a.status !== 'booked') return fail('La cita no existe o fue cancelada', 404);
    if (a.barberId !== session.barberId) return fail('No autorizado', 403);
    if (a.startsAt.toDate().getTime() < Date.now() - 60 * 60_000) return fail('La cita ya pasó', 400);
    if (kind === 'clear') await ref.update({ notice: null });
    else if (kind === 'early') await ref.update({ notice: { kind: 'early', minutes: null, at: Date.now() } });
    else if (kind === 'late' && minutes >= 5 && minutes <= 120) await ref.update({ notice: { kind: 'late', minutes, at: Date.now() } });
    else return fail('Aviso no válido');
    return json({ ok: true });
  });
