import { confirmAppointment } from '@/lib/actions';
import { fail, handle, json } from '@/lib/http';
import { getSession } from '@/lib/session';
import { isId } from '@/lib/validate';

type Ctx = { params: Promise<{ id: string }> };

/** El barbero (con sesión) acepta una cita pendiente. */
export const POST = (_req: Request, { params }: Ctx) =>
  handle(async () => {
    const session = await getSession();
    if (!session) return fail('No autorizado', 401);
    const { id } = await params;
    if (!isId(id)) return fail('Cita no encontrada', 404);
    const r = await confirmAppointment(id, session.barberId);
    return r.ok ? json({ ok: true }) : fail(r.error, r.status);
  });
