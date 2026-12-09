import { randomUUID } from 'crypto';
import { Timestamp } from 'firebase-admin/firestore';
import { appointments, barbers, db, slotLocks } from '@/lib/firebase';
import { getDaySlots } from '@/lib/slots';
import { fail, handle, json, readJson } from '@/lib/http';
import { addDays, dayRange, fmtLong, todayBogota } from '@/lib/time';
import { cleanText, isDate, isHM, isId, normalizePhone } from '@/lib/validate';
import { actionUrl, fmtPhone } from '@/lib/actions';
import { mail } from '@/lib/mail';
import { pushBarber } from '@/lib/push';
import { notify } from '@/lib/whatsapp';

const MAX_ACTIVE_PER_CLIENT = 4;
const MAX_DAYS_AHEAD = 30;

/**
 * Reserva para el cliente (mode 'me'), para él y otra persona con 2 turnos seguidos (mode 'both')
 * o solo para otra persona, por ejemplo su hijo (mode 'other'). Cada celular puede tener UNA cita propia por día; para otra persona no hay límite diario (sí el máximo de citas activas).
 */
export const POST = (req: Request) =>
  handle(async () => {
    const body = await readJson(req);
    const name = cleanText(body?.name, 2, 60);
    const phone = normalizePhone(body?.phone);
    const mode = body?.mode === 'both' || body?.mode === 'other' ? body.mode : 'me';
    const guest = mode !== 'me' ? cleanText(body?.guestName, 2, 60) : null;
    const { barberId, date, time } = body ?? {};
    if (!name || !phone) return fail('Nombre o celular inválido');
    if (mode !== 'me' && !guest) return fail('Escribe el nombre de la otra persona');
    if (!isId(barberId) || !isDate(date) || !isHM(time)) return fail('Datos de la cita inválidos');
    if (date < todayBogota() || date > addDays(todayBogota(), MAX_DAYS_AHEAD)) return fail('Fecha fuera de rango');

    const [slots, barberSnap] = await Promise.all([getDaySlots(barberId, date), barbers().doc(barberId).get()]);
    const barber = barberSnap.data();
    if (!slots || !barber) return fail('Barbero no disponible', 404);
    const minutes: number = barber.slotMinutes;

    const i = slots.findIndex((s) => s.time === time);
    const picked = [slots[i]];
    if (mode === 'both') {
      // la otra persona puede ir a otra hora (guestTime); si no se indica, el turno siguiente
      const gt = body?.guestTime;
      const second = isHM(gt) ? slots.find((s) => s.time === gt) : slots[i + 1];
      if (!second || second.time === time) return fail('Elige la hora de la otra persona', 409);
      picked.push(second);
    }
    if (picked.some((s) => s?.status !== 'free')) return fail('Ese horario ya no está disponible', 409);

    const [dayFrom, dayTo] = dayRange(date);
    // Una cita propia por día. Pedir turno para otra persona ("Solo otra persona") siempre se permite.
    if (mode !== 'other') {
      const sameDay = await appointments()
        .where('clientPhone', '==', phone)
        .where('status', '==', 'booked')
        .where('startsAt', '>=', Timestamp.fromDate(dayFrom))
        .where('startsAt', '<', Timestamp.fromDate(dayTo))
        .get();
      const own = sameDay.docs.filter((d) => !d.get('bookedBy') || d.get('bookedBy') === d.get('clientName')).length;
      if (own > 0) {
        return fail('Ya tienes una cita ese día. Para ti solo se permite una por día. Si quieres pedir turno para otra persona, elige “Solo otra persona”.', 409);
      }
    }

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
      clientName: mode === 'other' || n === 1 ? (guest as string) : name,
    }));
    const groupId = items[0].ref.id;

    // Candado por celular y día (solo citas propias): evita que dos pedidos simultáneos del mismo celular pasen la validación a la vez.
    const ownLock = mode !== 'other' ? slotLocks().doc(`c_${phone}_${date}`) : null;
    const result = await db().runTransaction(async (tx): Promise<'ok' | 'taken' | 'dup'> => {
      for (const it of items) if ((await tx.get(it.lock)).exists) return 'taken';
      if (ownLock) {
        const l = await tx.get(ownLock);
        // un candado viejo (cita ya cancelada) no bloquea
        if (l.exists && (await tx.get(appointments().doc(l.get('appointmentId')))).get('status') === 'booked') return 'dup';
      }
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
          ...(mode !== 'me' ? { bookedBy: name } : {}),
          createdAt: Timestamp.now(),
        });
      }
      if (ownLock) tx.set(ownLock, { appointmentId: items[0].ref.id });
      return 'ok';
    });
    if (result === 'dup') return fail('Ya tienes una cita ese día. Para ti solo se permite una por día. Si quieres pedir turno para otra persona, elige “Solo otra persona”.', 409);
    if (result === 'taken') return fail('Ese horario acaba de ser tomado', 409);

    const when = fmtLong(picked[0].startsAt);
    const panel = `${process.env.APP_URL ?? ''}/barbero`;
    await Promise.all([
      mail(barber.email, mode === 'both' ? `Nueva cita para 2: ${name} y ${guest} · ${when}` : mode === 'other' ? `Nueva cita: ${guest} (la pidió ${name}) · ${when}` : `Nueva cita: ${name} · ${when}`, {
        title: mode === 'both' ? 'Tienes una cita nueva para 2 personas' : 'Tienes una cita nueva',
        intro: mode === 'both'
          ? 'Un cliente pidió turno para 2 personas (pueden ir a horas distintas). Confírmala o cancélala con un toque.'
          : 'Un cliente pidió turno. Confírmala o cancélala con un toque.',
        rows: [
          ['Cliente', name],
          ...(mode === 'both' ? ([['Acompañante', guest as string]] as [string, string][]) : []),
          ...(mode === 'other' ? ([['Es para', guest as string]] as [string, string][]) : []),
          ['Celular', fmtPhone(phone)],
          ['Cuándo', when],
          ...(mode === 'both' ? ([['Acompañante a las', fmtLong(picked[1].startsAt)]] as [string, string][]) : []),
        ],
        buttons: [
          { label: 'Confirmar cita', url: actionUrl(groupId, 'confirm') },
          { label: 'Cancelar', url: actionUrl(groupId, 'cancel'), secondary: true },
        ],
      }),
      pushBarber(barberId, {
        title: mode === 'both' ? '📅 Nueva cita para 2' : '📅 Nueva cita por confirmar',
        body: `${mode === 'other' ? `${guest} (la pidió ${name})` : mode === 'both' ? `${name} y ${guest}` : name} · ${when}`,
        tag: `cita-${groupId}`,
      }),
      notify(
        barber.phone,
        `📅 Nueva cita por confirmar: ${mode === 'other' ? `${guest} (la pidió ${name})` : `${name}${guest ? ` y ${guest}` : ''}`} (${phone}) el ${when}. Entra a ${panel} para aceptarla.`,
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
