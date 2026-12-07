import { getDay } from '@/lib/slots';
import { fail, handle, json } from '@/lib/http';
import { isDate, isId } from '@/lib/validate';

export const dynamic = 'force-dynamic';

export const GET = (req: Request) =>
  handle(async () => {
    const q = new URL(req.url).searchParams;
    const barberId = q.get('barberId');
    const date = q.get('date');
    if (!isId(barberId) || !isDate(date)) return fail('Parámetros inválidos');
    const day = await getDay(barberId, date);
    if (!day) return fail('Barbero no encontrado', 404);
    // Muchos clientes consultan lo mismo cada pocos segundos: la red de Vercel lo comparte unos segundos
    const res = json({ slots: day.slots, closed: day.closed });
    if (q.get('fresh') !== '1') res.headers.set('Cache-Control', 'public, s-maxage=3, stale-while-revalidate=15');
    return res;
  });
