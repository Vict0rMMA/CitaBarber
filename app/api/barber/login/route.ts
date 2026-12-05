import { barbers } from '@/lib/firebase';
import { fail, handle, json, readJson } from '@/lib/http';
import { createSession, destroySession, verifyPin } from '@/lib/session';

export const POST = (req: Request) =>
  handle(async () => {
    const body = await readJson(req);
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const pass = typeof body?.password === 'string' ? body.password : '';
    await new Promise((r) => setTimeout(r, 400)); // frena fuerza bruta
    if (!/^\S+@\S+\.\S+$/.test(email) || pass.length < 8 || pass.length > 100) return fail('Credenciales inválidas', 401);

    const snap = await barbers().where('email', '==', email).where('active', '==', true).limit(1).get();
    const doc = snap.docs[0];
    if (!doc || !verifyPin(pass, doc.get('pinHash'))) return fail('Credenciales inválidas', 401);

    await createSession(doc.id);
    return json({ name: doc.get('name') });
  });

export const DELETE = () =>
  handle(async () => {
    await destroySession();
    return json({ ok: true });
  });
