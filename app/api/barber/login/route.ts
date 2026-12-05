import { barbers } from '@/lib/firebase';
import { fail, handle, json, readJson } from '@/lib/http';
import { createSession, destroySession, verifyPin } from '@/lib/session';
import { normalizePhone } from '@/lib/validate';

export const POST = (req: Request) =>
  handle(async () => {
    const body = await readJson(req);
    const phone = normalizePhone(body?.phone);
    const pin = typeof body?.pin === 'string' ? body.pin : '';
    await new Promise((r) => setTimeout(r, 400)); // frena fuerza bruta
    if (!phone || !/^\d{6}$/.test(pin)) return fail('Credenciales inválidas', 401);

    const snap = await barbers().where('phone', '==', phone).where('active', '==', true).limit(1).get();
    const doc = snap.docs[0];
    if (!doc || !verifyPin(pin, doc.get('pinHash'))) return fail('Credenciales inválidas', 401);

    await createSession(doc.id);
    return json({ name: doc.get('name') });
  });

export const DELETE = () =>
  handle(async () => {
    await destroySession();
    return json({ ok: true });
  });
