import { createHash } from 'crypto';
import { barbers, db } from '@/lib/firebase';
import { fail, handle, json, readJson } from '@/lib/http';
import { createSession, destroySession, verifyPin } from '@/lib/session';

export const POST = (req: Request) =>
  handle(async () => {
    const body = await readJson(req);
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const pass = typeof body?.password === 'string' ? body.password : '';
    await new Promise((r) => setTimeout(r, 400)); // frena fuerza bruta
    if (!/^\S+@\S+\.\S+$/.test(email) || pass.length < 8 || pass.length > 100) return fail('Credenciales inválidas', 401);

    // Bloqueo contra adivinar claves: 5 fallos seguidos con un mismo correo = 15 minutos sin poder entrar
    const lock = db().collection('loginAttempts').doc(createHash('sha256').update(email).digest('hex').slice(0, 40));
    const st = (await lock.get()).data() as { count?: number; until?: number } | undefined;
    if (st?.until && st.until > Date.now()) return fail('Demasiados intentos. Espera unos minutos e inténtalo de nuevo.', 429);

    const snap = await barbers().where('email', '==', email).where('active', '==', true).limit(1).get();
    const doc = snap.docs[0];
    if (!doc || !verifyPin(pass, doc.get('pinHash'))) {
      const count = (st?.until && st.until <= Date.now() ? 0 : st?.count ?? 0) + 1;
      await lock.set({ count: count >= 5 ? 0 : count, until: count >= 5 ? Date.now() + 15 * 60_000 : 0, at: Date.now() });
      return fail('Credenciales inválidas', 401);
    }
    if (st?.count) await lock.delete();

    await createSession(doc.id);
    return json({ name: doc.get('name') });
  });

export const DELETE = () =>
  handle(async () => {
    await destroySession();
    return json({ ok: true });
  });
