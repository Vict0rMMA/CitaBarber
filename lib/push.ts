import * as webpush from 'web-push';
import { barbers } from './firebase';

type Sub = { endpoint: string; keys: { p256dh: string; auth: string } };
let ready = false;

function init() {
  if (ready) return true;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT ?? 'mailto:citabarber1@gmail.com', pub, priv);
  ready = true;
  return true;
}

export const isSub = (v: unknown): v is Sub => {
  const s = v as Sub;
  return !!s && typeof s.endpoint === 'string' && s.endpoint.startsWith('https://') && typeof s.keys?.p256dh === 'string' && typeof s.keys?.auth === 'string';
};

export async function saveSub(barberId: string, sub: Sub) {
  const ref = barbers().doc(barberId);
  const cur = (((await ref.get()).get('pushSubs') ?? []) as Sub[]).filter((s) => s.endpoint !== sub.endpoint);
  await ref.update({ pushSubs: [...cur, { endpoint: sub.endpoint, keys: sub.keys }].slice(-10) });
}

export async function dropSub(barberId: string, endpoint: string) {
  const ref = barbers().doc(barberId);
  const cur = ((await ref.get()).get('pushSubs') ?? []) as Sub[];
  await ref.update({ pushSubs: cur.filter((s) => s.endpoint !== endpoint) });
}

/** Aviso al celular del barbero (notificación del sistema). Nunca lanza error: no debe romper una reserva. */
export async function pushBarber(barberId: string, payload: { title: string; body: string; url?: string; tag?: string }): Promise<number> {
  try {
    if (!init()) return 0;
    const ref = barbers().doc(barberId);
    const subs = ((await ref.get()).get('pushSubs') ?? []) as Sub[];
    if (!subs.length) return 0;
    const dead: string[] = [];
    let sent = 0;
    await Promise.all(
      subs.map((s) =>
        webpush
          .sendNotification(s, JSON.stringify({ url: '/barbero', ...payload }), { TTL: 60 * 60 * 12, urgency: 'high' })
          .then(() => { sent++; })
          .catch((e: { statusCode?: number }) => { if (e.statusCode === 404 || e.statusCode === 410) dead.push(s.endpoint); }),
      ),
    );
    if (dead.length) await ref.update({ pushSubs: subs.filter((s) => !dead.includes(s.endpoint)) });
    return sent;
  } catch (e) {
    console.error('[push]', e);
    return 0;
  }
}
