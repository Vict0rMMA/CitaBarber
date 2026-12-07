import { randomUUID } from 'crypto';
import { Timestamp } from 'firebase-admin/firestore';
import { appointments, barbers, db, slotLocks } from '@/lib/firebase';
import { getDaySlots } from '@/lib/slots';
import { fail, handle, json, readJson } from '@/lib/http';
import { addDays, fmtLong, todayBogota } from '@/lib/time';
import { cleanText, isDate, isHM, isId, normalizePhone } from '@/lib/validate';
import { actionUrl, fmtPhone } from '@/lib/actions';
import { mail } from '@/lib/mail';
import { notify } from '@/lib/whatsapp';

const MAX_ACTIVE_PER_CLIENT = 2;
const MAX_DAYS_AHEAD = 30;

export const POST = (req: Request) =>
  handle(async () => {
    const body = await readJson(req);
    const name = cleanText(body?.name, 2, 60);
    const phone = normalizePhone(body?.phone);
    const { barberId, date, time } = body ?? {};
    if (!name || !phone) return fail('Nombre o celular inválido');
    if (!isId(barberId) || !isDate(date) || !isHM(time)) return fail('Datos de la cita inválidos');
    if (date < todayBogota() || date > addDays(todayBogota(), MAX_DAYS_AHEAD)) return fail('Fecha fuera de rango');

    const slots = await getDaySlots(barberId, date);
    if (!slots) return fail('Barbero no disponible', 404);
    const slot = slots.find((s) => s.time === time);
    if (slot?.status !== 'free') return fail('Ese horario ya no está disponible', 409);

    const active = await appointments()
      .where('clientPhone', '==', phone)
      .where('status', '==', 'booked')
      .where('startsAt', '>=', Timestamp.now())
      .count()
      .get();
    if (active.data().count >= MAX_ACTIVE_PER_CLIENT) return fail(`Máximo ${MAX_ACTIVE_PER_CLIENT} citas activas`, 429);

    // El documento "lock" tiene un id fijo por barbero+turno: si ya existe, el turno fue tomado.
    const startsAt = new Date(slot.startsAt);
    const lockRef = slotLocks().doc(`${barberId}_${startsAt.getTime()}`);
    const ref = appointments().doc();
    const token = randomUUID();
    const taken = await db().runTransaction(async (tx) => {
      if ((await tx.get(lockRef)).exists) return true;
      tx.set(lockRef, { appointmentId: ref.id });
      tx.set(ref, {
        barberId,
        clientName: name,
        clientPhone: phone,
        startsAt: Timestamp.fromDate(startsAt),
        status: 'booked',
        confirmed: false,
        cancelToken: token,
        createdAt: Timestamp.now(),
      });
      return false;
    });
    if (taken) return fail('Ese horario acaba de ser tomado', 409);

    const barber = (await barbers().doc(barberId).get()).data()!;
    const when = fmtLong(slot.startsAt);
    const panel = `${process.env.APP_URL ?? ''}/barbero`;
    await Promise.all([
      mail(barber.email, `Nueva cita: ${name} · ${when}`, {
        title: 'Tienes una cita nueva',
        intro: 'Un cliente pidió turno. Confírmala o cancélala con un toque.',
        rows: [['Cliente', name], ['Celular', fmtPhone(phone)], ['Cuándo', when]],
        buttons: [
          { label: 'Confirmar cita', url: actionUrl(ref.id, 'confirm') },
          { label: 'Cancelar', url: actionUrl(ref.id, 'cancel'), secondary: true },
        ],
      }),
      notify(barber.phone, `📅 Nueva cita por confirmar: ${name} (${phone}) el ${when}. Entra a ${panel} para aceptarla.`),
    ]);

    return json({ id: ref.id, token, startsAt: slot.startsAt, confirmed: false, barberName: barber.name }, 201);
  });
