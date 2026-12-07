import { Timestamp } from 'firebase-admin/firestore';
import { appointments } from '@/lib/firebase';
import { fail, handle, json } from '@/lib/http';
import { getSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

/** Citas próximas sin confirmar (de todos los días), para aceptarlas desde un solo lugar. */
export const GET = () =>
  handle(async () => {
    const session = await getSession();
    if (!session) return fail('No autorizado', 401);
    const snap = await appointments()
      .where('barberId', '==', session.barberId)
      .where('status', '==', 'booked')
      .where('startsAt', '>=', Timestamp.now())
      .orderBy('startsAt')
      .limit(60)
      .get();
    const pending = snap.docs
      .filter((d) => d.get('confirmed') !== true)
      .map((d) => ({ id: d.id, clientName: d.get('clientName'), clientPhone: d.get('clientPhone'), bookedBy: d.get('bookedBy'), startsAt: (d.get('startsAt') as Timestamp).toDate().toISOString() }));
    return json({ pending });
  });
