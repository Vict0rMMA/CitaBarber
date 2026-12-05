import { barbers } from '@/lib/firebase';
import { getDaySlots } from '@/lib/slots';
import { fail, handle, json } from '@/lib/http';
import { getSession } from '@/lib/session';
import { isDate } from '@/lib/validate';

export const dynamic = 'force-dynamic';

export const GET = (req: Request) =>
  handle(async () => {
    const session = await getSession();
    if (!session) return fail('No autorizado', 401);
    const date = new URL(req.url).searchParams.get('date');
    if (!isDate(date)) return fail('Fecha inválida');

    const [slots, barber] = await Promise.all([
      getDaySlots(session.barberId, date, true),
      barbers().doc(session.barberId).get(),
    ]);
    return slots ? json({ name: barber.get('name'), slots }) : fail('Barbero inactivo', 403);
  });
