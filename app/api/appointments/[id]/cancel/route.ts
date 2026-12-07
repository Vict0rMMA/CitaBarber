import { appointments, barbers, db, slotLocks } from '@/lib/firebase';
import { fail, handle, json, readJson } from '@/lib/http';
import { getSession, safeTokenEqual } from '@/lib/session';
import { fmtLong } from '@/lib/time';
import { cleanText, isId } from '@/lib/validate';
import { mail } from '@/lib/mail';
import { notify } from '@/lib/whatsapp';

type Ctx = { params: Promise<{ id: string }> };

export const POST = (req: Request, { params }: Ctx) =>
  handle(async () => {
    const { id } = await params;
    if (!isId(id)) return fail('Cita no encontrada', 404);
    const body = await readJson(req);
    const reason = cleanText(body?.reason, 3, 200);
    if (!reason) return fail('Escribe el motivo (3 a 200 caracteres)');

    const ref = appointments().doc(id);
    const snap = await ref.get();
    const a = snap.data();
    if (!a || a.status !== 'booked') return fail('La cita no existe o ya fue cancelada', 404);
    const startsAt: Date = a.startsAt.toDate();
    if (startsAt.getTime() < Date.now()) return fail('La cita ya pasó');

    const session = await getSession();
    const byBarber = session?.barberId === a.barberId;
    const byClient = !byBarber && typeof body?.token === 'string' && safeTokenEqual(body.token, a.cancelToken);
    if (!byBarber && !byClient) return fail('No autorizado', 403);

    const done = await db().runTransaction(async (tx) => {
      if ((await tx.get(ref)).get('status') !== 'booked') return false;
      tx.update(ref, { status: 'cancelled', cancelReason: reason, cancelledBy: byBarber ? 'barber' : 'client' });
      tx.delete(slotLocks().doc(`${a.barberId}_${startsAt.getTime()}`)); // libera el turno
      return true;
    });
    if (!done) return fail('La cita no existe o ya fue cancelada', 404);

    const barber = (await barbers().doc(a.barberId).get()).data()!;
    const when = fmtLong(startsAt.toISOString());
    await (byBarber
      ? notify(a.clientPhone, `❌ ${barber.name} canceló tu cita del ${when}. Motivo: ${reason}. Puedes reagendar en ${process.env.APP_URL ?? 'la app'}.`)
      : Promise.all([
          mail(barber.email, `Cita cancelada: ${a.clientName} · ${when}`, {
            title: 'Una cita fue cancelada',
            intro: 'El turno quedó libre otra vez.',
            rows: [['Cliente', a.clientName], ['Celular', `+${a.clientPhone}`], ['Era para', when], ['Motivo', reason]],
            button: { label: 'Abrir mi panel', url: `${process.env.APP_URL ?? ''}/barbero` },
          }),
          notify(barber.phone, `❌ ${a.clientName} canceló su cita del ${when}. Motivo: ${reason}`),
        ]));

    return json({ ok: true });
  });
