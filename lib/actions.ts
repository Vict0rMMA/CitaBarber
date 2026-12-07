import { Timestamp } from 'firebase-admin/firestore';
import { appointments, barbers, db, slotLocks } from './firebase';
import { actionSig } from './session';
import { dayRange, fmtLong } from './time';
import { fmtPhone } from './validate';
import { mail } from './mail';
import { pushBarber } from './push';
import { notify } from './whatsapp';

export type Result = { ok: true } | { ok: false; error: string; status: number };

export { fmtPhone };

/** Enlaces de los botones del correo (llevan a una página con confirmación). */
export const actionUrl = (id: string, action: 'confirm' | 'cancel') =>
  `${process.env.APP_URL ?? ''}/cita/${id}?a=${action}&k=${actionSig(id, action)}`;

/** Ids de las citas activas del mismo grupo (cuando se pidió para 2 personas). */
async function groupMembers(id: string): Promise<string[]> {
  const a = (await appointments().doc(id).get()).data();
  if (!a?.groupId) return [id];
  const snap = await appointments().where('groupId', '==', a.groupId).get();
  return snap.docs.filter((d) => d.get('status') === 'booked').map((d) => d.id);
}

export async function confirmAppointment(id: string, barberId?: string, wholeGroup = false): Promise<Result> {
  const ref = appointments().doc(id);
  const a = (await ref.get()).data();
  if (!a || a.status !== 'booked') return { ok: false, error: 'La cita no existe o fue cancelada', status: 404 };
  if (barberId && a.barberId !== barberId) return { ok: false, error: 'No autorizado', status: 403 };
  if (a.startsAt.toDate().getTime() < Date.now()) return { ok: false, error: 'La cita ya pasó', status: 400 };
  if (a.confirmed === true && !wholeGroup) return { ok: true };

  const ids = wholeGroup ? await groupMembers(id) : [id];
  await Promise.all(ids.map((x) => appointments().doc(x).update({ confirmed: true })));
  const barber = (await barbers().doc(a.barberId).get()).data()!;
  await notify(a.clientPhone, `✅ ${barber.name} confirmó tu cita del ${fmtLong(a.startsAt.toDate().toISOString())}. ¡Te esperamos!`);
  return { ok: true };
}

type CancelOpts = { quiet?: boolean };

export async function cancelAppointment(id: string, reason: string, by: 'barber' | 'client', opts: CancelOpts = {}): Promise<Result> {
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
  if (opts.quiet) return { ok: true };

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
      pushBarber(a.barberId, { title: '❌ Cita cancelada', body: `${a.clientName} · ${when}. Motivo: ${reason}`, tag: `cancel-${id}` }),
      notify(barber.phone, `❌ ${a.clientName} canceló su cita del ${when}. Motivo: ${reason}`),
    ]);
  }
  return { ok: true };
}

/** Cancela la cita y, si era para 2 personas, también la otra (un solo aviso). */
export async function cancelGroup(id: string, reason: string, by: 'barber' | 'client'): Promise<Result> {
  const ids = await groupMembers(id);
  const [first, ...rest] = ids.includes(id) ? ids : [id, ...ids];
  const r = await cancelAppointment(first, reason, by);
  if (!r.ok) return r;
  await Promise.all(rest.map((x) => cancelAppointment(x, reason, by, { quiet: true })));
  return r;
}

/** El barbero no puede atender un día: cancela todas sus citas activas de esa fecha y avisa a cada cliente. */
export async function cancelDay(barberId: string, date: string, reason: string): Promise<number> {
  const [from, to] = dayRange(date);
  const snap = await appointments()
    .where('barberId', '==', barberId)
    .where('status', '==', 'booked')
    .where('startsAt', '>=', Timestamp.fromDate(from))
    .where('startsAt', '<', Timestamp.fromDate(to))
    .get();
  const results = await Promise.all(snap.docs.map((d) => cancelAppointment(d.id, reason, 'barber')));
  return results.filter((r) => r.ok).length;
}
