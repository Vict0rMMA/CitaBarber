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
    return day ? json(day) : fail('Barbero no encontrado', 404);
  });
