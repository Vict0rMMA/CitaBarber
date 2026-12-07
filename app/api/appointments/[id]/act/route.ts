import { appointments } from '@/lib/firebase';
import { cancelGroup, confirmAppointment, fmtPhone } from '@/lib/actions';
import { fail, handle, json, readJson } from '@/lib/http';
import { checkActionSig } from '@/lib/session';
import { fmtLong } from '@/lib/time';
import { cleanText, isId } from '@/lib/validate';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

/** Datos de la cita para la página del enlace del correo (solo con firma válida). */
export const GET = (req: Request, { params }: Ctx) =>
  handle(async () => {
    const { id } = await params;
    const q = new URL(req.url).searchParams;
    if (!isId(id) || !checkActionSig(id, q.get('a') ?? '', q.get('k'))) return fail('Enlace inválido', 403);
    const a = (await appointments().doc(id).get()).data();
    if (!a) return fail('La cita no existe', 404);
    return json({
      clientName: a.clientName,
      clientPhone: fmtPhone(a.clientPhone),
      when: fmtLong(a.startsAt.toDate().toISOString()),
      past: a.startsAt.toDate().getTime() < Date.now(),
      status: a.status === 'cancelled' ? 'cancelled' : a.confirmed === true ? 'confirmed' : 'pending',
    });
  });

/** Ejecuta la acción del correo: el barbero confirma o cancela sin iniciar sesión. */
export const POST = (req: Request, { params }: Ctx) =>
  handle(async () => {
    const { id } = await params;
    const body = await readJson(req);
    const action = String(body?.action ?? '');
    if (!isId(id) || !checkActionSig(id, action, body?.k)) return fail('Enlace inválido', 403);

    if (action === 'confirm') {
      const r = await confirmAppointment(id, undefined, true);
      return r.ok ? json({ ok: true }) : fail(r.error, r.status);
    }
    const reason = cleanText(body?.reason, 3, 200);
    if (!reason) return fail('Escribe el motivo (3 a 200 caracteres)');
    const r = await cancelGroup(id, reason, 'barber');
    return r.ok ? json({ ok: true }) : fail(r.error, r.status);
  });
