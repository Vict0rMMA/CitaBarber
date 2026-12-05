import { getDaySlots } from '@/lib/slots';
import { fail, handle, json } from '@/lib/http';
import { isDate, isId } from '@/lib/validate';

export const dynamic = 'force-dynamic';

export const GET = (req: Request) =>
  handle(async () => {
    const q = new URL(req.url).searchParams;
    const barberId = q.get('barberId');
    const date = q.get('date');
    if (!isId(barberId) || !isDate(date)) return fail('Parámetros inválidos');
    const slots = await getDaySlots(barberId, date);
    return slots ? json(slots) : fail('Barbero no encontrado', 404);
  });
