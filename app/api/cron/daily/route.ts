import { Timestamp } from 'firebase-admin/firestore';
import { appointments, barbers } from '@/lib/firebase';
import { fail, handle, json } from '@/lib/http';
import { safeTokenEqual } from '@/lib/session';
import { dayRange, fmtTime, todayBogota } from '@/lib/time';
import { mail } from '@/lib/mail';
import { notify } from '@/lib/whatsapp';

export const dynamic = 'force-dynamic';

/** Vercel Cron 7:00 a. m. Colombia → resumen del día a cada barbero */
export const GET = (req: Request) =>
  handle(async () => {
    const secret = process.env.CRON_SECRET;
    if (!secret || !safeTokenEqual(req.headers.get('authorization') ?? '', `Bearer ${secret}`)) {
      return fail('No autorizado', 401);
    }

    const [from, to] = dayRange(todayBogota());
    const [snap, active] = await Promise.all([
      appointments().where('status', '==', 'booked').where('startsAt', '>=', Timestamp.fromDate(from)).where('startsAt', '<', Timestamp.fromDate(to)).orderBy('startsAt').get(),
      barbers().where('active', '==', true).get(),
    ]);
    const contacts = new Map(active.docs.map((d) => [d.id, { phone: d.get('phone') as string, email: d.get('email') as string }]));

    const byBarber = new Map<string, { phone: string; email: string; items: [time: string, name: string][] }>();
    for (const d of snap.docs) {
      const barberId: string = d.get('barberId');
      const c = contacts.get(barberId);
      if (!c) continue;
      const entry = byBarber.get(barberId) ?? { ...c, items: [] };
      entry.items.push([fmtTime(d.get('startsAt').toDate().toISOString()), d.get('clientName') as string]);
      byBarber.set(barberId, entry);
    }

    const results = await Promise.all(
      [...byBarber.values()].map(async ({ phone, email, items }) => {
        const [m, w] = await Promise.all([
          mail(email, `Tus citas de hoy (${items.length})`, {
            title: items.length === 1 ? 'Hoy tienes 1 cita' : `Hoy tienes ${items.length} citas`,
            intro: 'Buenos días, estas son tus citas de hoy:',
            rows: items,
            buttons: [{ label: 'Abrir mi panel', url: `${process.env.APP_URL ?? ''}/barbero` }],
          }),
          notify(phone, `☀️ Buenos días. Hoy tienes ${items.length} cita(s): ${items.map(([t, n]) => `${t} ${n}`).join(' · ')}`),
        ]);
        return m || w;
      }),
    );
    return json({ barberos: results.length, enviados: results.filter(Boolean).length });
  });
