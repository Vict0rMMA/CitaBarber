import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'crypto';
import { cookies } from 'next/headers';

const COOKIE = 'barber_session';
const MAX_AGE = 60 * 60 * 12;

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error('SESSION_SECRET debe tener al menos 32 caracteres');
  return s;
}

const sign = (v: string) => createHmac('sha256', secret()).update(v).digest('base64url');

const safeEqual = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export async function createSession(barberId: string) {
  const payload = `${barberId}.${Math.floor(Date.now() / 1000) + MAX_AGE}`;
  (await cookies()).set(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

export async function getSession(): Promise<{ barberId: string } | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const i = raw.lastIndexOf('.');
  const payload = raw.slice(0, i);
  if (i < 0 || !safeEqual(raw.slice(i + 1), sign(payload))) return null;
  const [barberId, exp] = payload.split('.');
  return Number(exp) > Date.now() / 1000 ? { barberId } : null;
}

export function hashPin(pin: string) {
  const salt = randomBytes(16).toString('hex');
  return `scrypt:${salt}:${scryptSync(pin, salt, 32).toString('hex')}`;
}

export function verifyPin(pin: string, stored: string) {
  const [algo, salt, hash] = stored.split(':');
  if (algo !== 'scrypt' || !salt || !hash) return false;
  return safeEqual(scryptSync(pin, salt, 32).toString('hex'), hash);
}

export const safeTokenEqual = safeEqual;

/** Firma de un enlace de acción enviado por correo (confirmar / cancelar una cita). */
export const actionSig = (id: string, action: 'confirm' | 'cancel') => sign(`act:${id}:${action}`);
export const checkActionSig = (id: string, action: string, sig: unknown) =>
  (action === 'confirm' || action === 'cancel') && typeof sig === 'string' && safeEqual(sig, actionSig(id, action));
