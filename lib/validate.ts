const ID = /^[A-Za-z0-9]{20}$/; // id automático de Firestore
const HM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Celular colombiano → formato E.164 sin "+" (573XXXXXXXXX) */
export function normalizePhone(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const d = input.replace(/\D/g, '');
  if (/^3\d{9}$/.test(d)) return `57${d}`;
  if (/^573\d{9}$/.test(d)) return d;
  return null;
}

export function cleanText(input: unknown, min: number, max: number): string | null {
  if (typeof input !== 'string') return null;
  const t = input.replace(/\s+/g, ' ').trim();
  return t.length >= min && t.length <= max ? t : null;
}

export const isId = (v: unknown): v is string => typeof v === 'string' && ID.test(v);
export const isHM = (v: unknown): v is string => typeof v === 'string' && HM.test(v);
export const isDate = (v: unknown): v is string =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

/** 573022641006 → +57 302 264 1006 */
export const fmtPhone = (p: string) => p.replace(/^57(\d{3})(\d{3})(\d{4})$/, '+57 $1 $2 $3');
