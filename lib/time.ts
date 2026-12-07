export const TZ = 'America/Bogota';
const OFFSET = '-05:00'; // Colombia no tiene horario de verano
const DAY_MS = 86_400_000;

export const toMinutes = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

export const fmtHM = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

export const fmt12 = (hm: string) => {
  const [h, m] = hm.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}`;
};

export const localDate = (date: string, hm: string) => new Date(`${date}T${hm}:00${OFFSET}`);

export const weekdayOf = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay();

export const todayBogota = () => new Date(Date.now() - 5 * 3_600_000).toISOString().slice(0, 10);

export const addDays = (date: string, n: number) =>
  new Date(new Date(`${date}T12:00:00Z`).getTime() + n * DAY_MS).toISOString().slice(0, 10);

export const dayRange = (date: string): [Date, Date] => {
  const from = localDate(date, '00:00');
  return [from, new Date(from.getTime() + DAY_MS)];
};

export const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString('es-CO', {
    timeZone: TZ,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });

/** "Lunes 7 de diciembre · 2:00 p. m." */
export function fmtLong(iso: string) {
  const d = new Date(iso);
  const day = d.toLocaleDateString('es-CO', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
  const time = d.toLocaleTimeString('es-CO', { timeZone: TZ, hour: 'numeric', minute: '2-digit' });
  return `${day.charAt(0).toUpperCase()}${day.slice(1)} · ${time}`;
}

export const fmtTime =(iso: string) =>
  new Date(iso).toLocaleTimeString('es-CO', { timeZone: TZ, hour: 'numeric', minute: '2-digit' });

export function nextDays(n: number, start = todayBogota()) {
  return Array.from({ length: n }, (_, i) => {
    const date = addDays(start, i);
    const d = new Date(`${date}T12:00:00Z`);
    return {
      date,
      weekday: d.toLocaleDateString('es-CO', { timeZone: 'UTC', weekday: 'short' }).replace('.', ''),
      day: d.getUTCDate(),
    };
  });
}
