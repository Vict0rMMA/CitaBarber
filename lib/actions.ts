import { appointments, barbers, db, slotLocks } from './firebase';
import { actionSig } from './session';
import { fmtLong } from './time';
import { fmtPhone } from './validate';
import { mail } from './mail';
import { notify } from './whatsapp';

export type Result = { ok: true } | { ok: false; error: string; status: number };

/** Enlaces de los botones del correo (llevan a una página con confirmación). */
export const actionUrl = (id: string, action: 'confirm' | 'cancel') =>
  `${process.env.APP_URL ?? ''}/cita/${id}?a=${action}&k=${actionSig(id, action)}`;

export { fmtPhone };

export async function confirmAppointment(id: string, barberId?: string): Promise<Result> {
  const ref = appointments().doc(id);
  const a = (await ref.get()).data();
  if (!a || a.status !== 'booked') return { ok: false, error: 'La cita no existe o fue cancelada', status: 404 };
  if (barberId && a.barberId !== barberId) return { ok: false, error: 'No autorizado', status: 403 };
  if (a.startsAt.toDate().getTime() < Date.now()) return { ok: false, error: 'La cita ya pasó', status: 400 };
  if (a.confirmed === true) return { ok: true };

  await ref.update({ confirmed: true });
  const barber = (await barbers().doc(a.barberId).get()).data()!;
  await notify(a.clientPhone, `✅ ${barber.name} confirmó tu cita del ${fmtLong(a.startsAt.toDate().toISOString())}. ¡Te esperamos!`);
  return { ok: true };
}

export async function cancelAppointment(id: string, reason: string, by: 'barber' | 'client'): Promise<Result> {
  const ref = appointments().doc(id);
  const a = (await ref.get()).data();
  if (!a || a.status !== 'booked') return { ok: false, error: 'La cita no existe o ya fue cancelada', status: 404 };
  const startsAt: Date = a.startsAt.toDate();
  if (startsAt.getTime() < Date.now()) return { ok: false, error: 'La cita ya pasó', status: 400 };

  const done = await db().runTransaction(async (tx) => {
    if ((await tx.get(ref)).get('status') !== 'booked') return false;
    tx.update(ref, { status: 'cancelled', cancelReason: reason, cancelledBy: by });
    tx.delete(slotLocks().doc(`${a.barberId}_${startsAt.getTime()}`)); // libera el turno
    return true;
  });
  if (!done) return { ok: false, error: 'La cita no existe o ya fue cancelada', status: 404 };

  const barber = (await barbers().doc(a.barberId).get()).data()!;
  const when = fmtLong(startsAt.toISOString());
  if (by === 'barber') {
    await notify(a.clientPhone, `❌ ${barber.name} canceló tu cita del ${when}. Motivo: ${reason}. Puedes reagendar en ${process.env.APP_URL ?? 'la app'}.`);
  } else {
    await Promise.all([
      mail(barber.email, `Cita cancelada: ${a.clientName} · ${when}`, {
        title: 'Una cita fue cancelada',
        intro: 'El turno quedó libre otra vez.',
        rows: [['Cliente', a.clientName], ['Celular', fmtPhone(a.clientPhone)], ['Era para', when], ['Motivo', reason]],
        buttons: [{ label: 'Abrir mi panel', url: `${process.env.APP_URL ?? ''}/barbero` }],
      }),
      notify(barber.phone, `❌ ${a.clientName} canceló su cita del ${when}. Motivo: ${reason}`),
    ]);
  }
  return { ok: true };
}
