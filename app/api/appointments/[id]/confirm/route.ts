import { appointments, barbers } from '@/lib/firebase';
import { fail, handle, json } from '@/lib/http';
import { getSession } from '@/lib/session';
import { fmtDateTime } from '@/lib/time';
import { isId } from '@/lib/validate';
import { notify } from '@/lib/whatsapp';

type Ctx = { params: Promise<{ id: string }> };

/** El barbero acepta una cita pendiente. */
export const POST = (_req: Request, { params }: Ctx) =>
  handle(async () => {
    const session = await getSession();
    if (!session) return fail('No autorizado', 401);
    const { id } = await params;
    if (!isId(id)) return fail('Cita no encontrada', 404);

    const ref = appointments().doc(id);
    const a = (await ref.get()).data();
    if (!a || a.status !== 'booked') return fail('La cita no existe o fue cancelada', 404);
    if (a.barberId !== session.barberId) return fail('No autorizado', 403);
    if (a.startsAt.toDate().getTime() < Date.now()) return fail('La cita ya pasó');

    await ref.update({ confirmed: true });
    const barber = (await barbers().doc(a.barberId).get()).data()!;
    await notify(a.clientPhone, `✅ ${barber.name} confirmó tu cita del ${fmtDateTime(a.startsAt.toDate().toISOString())}. ¡Te esperamos!`);
    return json({ ok: true });
  });
