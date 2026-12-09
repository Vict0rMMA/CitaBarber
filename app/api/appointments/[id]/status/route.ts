import { appointments } from '@/lib/firebase';
import { fail, handle, json } from '@/lib/http';
import { safeTokenEqual } from '@/lib/session';
import { isId } from '@/lib/validate';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

/** Estado de una cita para el cliente que tiene su token. */
export const GET = (req: Request, { params }: Ctx) =>
  handle(async () => {
    const { id } = await params;
    const token = new URL(req.url).searchParams.get('token') ?? '';
    if (!isId(id)) return fail('Cita no encontrada', 404);
    const a = (await appointments().doc(id).get()).data();
    if (!a || !safeTokenEqual(token, a.cancelToken)) return fail('Cita no encontrada', 404);
    return json({ status: a.status, confirmed: a.confirmed === true, reason: a.cancelReason ?? null, by: a.cancelledBy ?? null, notice: a.notice ?? null });
  });
