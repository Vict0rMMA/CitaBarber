import { Timestamp } from 'firebase-admin/firestore';
import { appointments, barbers } from '@/lib/firebase';
import { fail, handle, json, readJson } from '@/lib/http';
import { localDate, todayBogota } from '@/lib/time';
import { normalizePhone } from '@/lib/validate';

export const dynamic = 'force-dynamic';

/**
 * "¿Ya me confirmaron?": el cliente escribe su celular y ve sus próximas citas (día, hora y estado).
 * Solo devuelve datos mínimos, sin nombres ni tokens: no permite cancelar ni ver datos de otros.
 */
export const POST = (req: Request) =>
  handle(async () => {
    const body = await readJson(req);
    const phone = normalizePhone(body?.phone);
    if (!phone) return fail('Escribe tu celular con 10 dígitos, empezando por 3. Ejemplo: 3001234567.');
    const startOfToday = localDate(todayBogota(), '00:00'); // las citas se muestran hasta que termina su día
    const mine = (status: 'booked' | 'cancelled', from: Date) =>
      appointments().where('clientPhone', '==', phone).where('status', '==', status).where('startsAt', '>=', Timestamp.fromDate(from)).orderBy('startsAt').limit(10).get();
    const [booked, cancelled] = await Promise.all([mine('booked', startOfToday), mine('cancelled', startOfToday)]);
    // Solo las citas vigentes. Si no hay ninguna, se muestra únicamente la última que el barbero canceló.
    const byBarber = cancelled.docs.filter((d) => d.get('cancelledBy') === 'barber');
    const docs = booked.docs.length ? booked.docs : byBarber.slice(-1);
    const names = new Map<string, string>();
    await Promise.all(
      [...new Set(docs.map((d) => d.get('barberId') as string))].map(async (id) => names.set(id, ((await barbers().doc(id).get()).get('name') as string) ?? 'Barbero')),
    );
    return json({
      citas: docs.map((d) => ({
        startsAt: (d.get('startsAt') as Timestamp).toDate().toISOString(),
        confirmed: d.get('confirmed') === true,
        cancelled: d.get('status') === 'cancelled',
        reason: d.get('status') === 'cancelled' ? (d.get('cancelReason') as string) ?? '' : '',
        notice: d.get('status') === 'booked' ? d.get('notice') ?? null : null,
        barberName: names.get(d.get('barberId') as string) ?? 'Barbero',
      })).sort((x, y) => x.startsAt.localeCompare(y.startsAt)),
    });
  });
