import { fail, handle, json, readJson } from '@/lib/http';
import { dropSub, isSub, pushBarber, saveSub } from '@/lib/push';
import { getSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

/** Activa los avisos en este celular (guarda la suscripción) o manda uno de prueba. */
export const POST = (req: Request) =>
  handle(async () => {
    const session = await getSession();
    if (!session) return fail('No autorizado', 401);
    const body = await readJson(req);
    if (body?.test === true) {
      const n = await pushBarber(session.barberId, { title: '🔔 Avisos activados', body: 'Así te va a llegar cada cita nueva.', tag: 'test' });
      return n ? json({ ok: true, sent: n }) : fail('No se pudo enviar el aviso de prueba. Intenta activar los avisos de nuevo.', 502);
    }
    if (!isSub(body?.subscription)) return fail('Suscripción inválida');
    await saveSub(session.barberId, body.subscription);
    return json({ ok: true });
  });

export const DELETE = (req: Request) =>
  handle(async () => {
    const session = await getSession();
    if (!session) return fail('No autorizado', 401);
    const body = await readJson(req);
    if (typeof body?.endpoint === 'string') await dropSub(session.barberId, body.endpoint);
    return json({ ok: true });
  });
