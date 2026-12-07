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

const MAX_ACTIVE_PER_CLIENT = 4;
const MAX_DAYS_AHEAD = 30;

/**
 * Reserva 1 turno, o 2 turnos seguidos si viene `guestName` (el cliente pide también para otra persona,
 * por ejemplo su hijo). Ambos quedan en un mismo grupo y se crean en una sola transacción.
 */
export const POST = (req: Request) =>
  handle(async () => {
    const body = await readJson(req);
    const name = cleanText(body?.name, 2, 60);
    const phone = normalizePhone(body?.phone);
    const guest = body?.guestName ? cleanText(body.guestName, 2, 60) : null;
    const { barberId, date, time } = body ?? {};
    if (!name || !phone) return fail('Nombre o celular inválido');
    if (body?.guestName && !guest) return fail('Escribe el nombre de la otra persona');
    if (!isId(barberId) || !isDate(date) || !isHM(time)) return fail('Datos de la cita inválidos');
    if (date < todayBogota() || date > addDays(todayBogota(), MAX_DAYS_AHEAD)) return fail('Fecha fuera de rango');

    const [slots, barberSnap] = await Promise.all([getDaySlots(barberId, date), barbers().doc(barberId).get()]);
    const barber = barberSnap.data();
    if (!slots || !barber) return fail('Barbero no disponible', 404);
    const minutes: number = barber.slotMinutes;

    const i = slots.findIndex((s) => s.time === time);
    const picked = [slots[i]];
    if (guest) {
      // el segundo turno debe ser el siguiente, sin saltos entre franjas
      const next = slots[i + 1];
      if (next && new Date(next.startsAt).getTime() - new Date(slots[i].startsAt).getTime() === minutes * 60_000) picked.push(next);
      else return fail('Para dos personas se necesitan dos turnos seguidos libres. Elige otra hora.', 409);
    }
    if (picked.some((s) => s?.status !== 'free')) return fail('Ese horario ya no está disponible', 409);

    const active = await appointments()
      .where('clientPhone', '==', phone)
      .where('status', '==', 'booked')
      .where('startsAt', '>=', Timestamp.now())
      .count()
      .get();
    if (active.data().count + picked.length > MAX_ACTIVE_PER_CLIENT) {
      return fail(`Máximo ${MAX_ACTIVE_PER_CLIENT} citas activas por celular`, 429);
    }

    // Cada "lock" tiene un id fijo por barbero+turno: si ya existe, el turno fue tomado.
    const items = picked.map((s, n) => ({
      ref: appointments().doc(),
      lock: slotLocks().doc(`${barberId}_${new Date(s.startsAt).getTime()}`),
      startsAt: new Date(s.startsAt),
      token: randomUUID(),
      clientName: n === 0 ? name : (guest as string),
    }));
    const groupId = items[0].ref.id;

    const taken = await db().runTransaction(async (tx) => {
      for (const it of items) if ((await tx.get(it.lock)).exists) return true;
      for (const it of items) {
        tx.set(it.lock, { appointmentId: it.ref.id });
        tx.set(it.ref, {
          barberId,
          clientName: it.clientName,
          clientPhone: phone,
          startsAt: Timestamp.fromDate(it.startsAt),
          status: 'booked',
          confirmed: false,
          cancelToken: it.token,
          groupId,
          ...(guest ? { bookedBy: name } : {}),
          createdAt: Timestamp.now(),
        });
      }
      return false;
    });
    if (taken) return fail('Ese horario acaba de ser tomado', 409);

    const when = fmtLong(picked[0].startsAt);
    const panel = `${process.env.APP_URL ?? ''}/barbero`;
    await Promise.all([
      mail(barber.email, guest ? `Nueva cita para 2: ${name} y ${guest} · ${when}` : `Nueva cita: ${name} · ${when}`, {
        title: guest ? 'Tienes una cita nueva para 2 personas' : 'Tienes una cita nueva',
        intro: guest
          ? `Un cliente pidió dos turnos seguidos (${minutes * 2} min). Confírmala o cancélala con un toque.`
          : 'Un cliente pidió turno. Confírmala o cancélala con un toque.',
        rows: [
          ['Cliente', name],
          ...(guest ? ([['Acompañante', guest]] as [string, string][]) : []),
          ['Celular', fmtPhone(phone)],
          ['Cuándo', when],
        ],
        buttons: [
          { label: 'Confirmar cita', url: actionUrl(groupId, 'confirm') },
          { label: 'Cancelar', url: actionUrl(groupId, 'cancel'), secondary: true },
        ],
      }),
      notify(
        barber.phone,
        `📅 Nueva cita por confirmar: ${name}${guest ? ` y ${guest}` : ''} (${phone}) el ${when}. Entra a ${panel} para aceptarla.`,
      ),
    ]);

    return json(
      {
        bookings: items.map((it, n) => ({
          id: it.ref.id,
          token: it.token,
          startsAt: picked[n].startsAt,
          minutes,
          person: it.clientName,
          confirmed: false,
          barberName: barber.name,
        })),
      },
      201,
    );
  });
