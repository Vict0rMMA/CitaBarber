import { getDay } from '@/lib/slots';
import { fail, handle, json } from '@/lib/http';
import { isDate, isId } from '@/lib/validate';

export const dynamic = 'force-dynamic';

// Memoria de la función: varios clientes pidiendo el mismo día en pocos segundos comparten una sola lectura
type Day = Awaited<ReturnType<typeof getDay>>;
const memo = new Map<string, { at: number; p: Promise<Day> }>();
const TTL = 2500;

export const GET = (req: Request) =>
  handle(async () => {
    const q = new URL(req.url).searchParams;
    const barberId = q.get('barberId');
    const date = q.get('date');
    if (!isId(barberId) || !isDate(date)) return fail('Parámetros inválidos');
    const fresh = q.get('fresh') === '1';
    const key = `${barberId}|${date}`;
    const now = Date.now();
    let hit = fresh ? undefined : memo.get(key);
    if (!hit || now - hit.at > TTL) {
      hit = { at: now, p: getDay(barberId, date) };
      memo.set(key, hit);
      hit.p.catch(() => memo.delete(key));
      if (memo.size > 200) for (const [k, v] of memo) if (now - v.at > TTL) memo.delete(k);
    }
    const day = await hit.p;
    if (!day) return fail('Barbero no encontrado', 404);
    const res = json({ slots: day.slots, closed: day.closed });
    // La red de Vercel también lo comparte unos segundos (y sirve lo anterior mientras renueva)
    if (!fresh) res.headers.set('CDN-Cache-Control', 'public, s-maxage=3, stale-while-revalidate=15');
    return res;
  });
