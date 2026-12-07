import { Timestamp } from 'firebase-admin/firestore';
import { appointments, barbers } from '@/lib/firebase';
import { fail, handle, json, readJson } from '@/lib/http';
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
    const snap = await appointments()
      .where('clientPhone', '==', phone)
      .where('status', '==', 'booked')
      .where('startsAt', '>=', Timestamp.now())
      .orderBy('startsAt')
      .limit(10)
      .get();
    const names = new Map<string, string>();
    await Promise.all(
      [...new Set(snap.docs.map((d) => d.get('barberId') as string))].map(async (id) => names.set(id, ((await barbers().doc(id).get()).get('name') as string) ?? 'Barbero')),
    );
    return json({
      citas: snap.docs.map((d) => ({
        startsAt: (d.get('startsAt') as Timestamp).toDate().toISOString(),
        confirmed: d.get('confirmed') === true,
        barberName: names.get(d.get('barberId') as string) ?? 'Barbero',
      })),
    });
  });
