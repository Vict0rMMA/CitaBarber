import { Timestamp } from 'firebase-admin/firestore';
import { appointments, barbers } from '@/lib/firebase';
import { fail, handle, json } from '@/lib/http';
import { safeTokenEqual } from '@/lib/session';
import { dayRange, fmtTime, todayBogota } from '@/lib/time';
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
    const phones = new Map(active.docs.map((d) => [d.id, d.get('phone') as string]));

    const byBarber = new Map<string, { phone: string; items: string[] }>();
    for (const d of snap.docs) {
      const barberId: string = d.get('barberId');
      const phone = phones.get(barberId);
      if (!phone) continue;
      const entry = byBarber.get(barberId) ?? { phone, items: [] };
      entry.items.push(`${fmtTime(d.get('startsAt').toDate().toISOString())} ${d.get('clientName')}`);
      byBarber.set(barberId, entry);
    }

    const results = await Promise.all(
      [...byBarber.values()].map(({ phone, items }) =>
        notify(phone, `☀️ Buenos días. Hoy tienes ${items.length} cita(s): ${items.join(' · ')}`),
      ),
    );
    return json({ barberos: results.length, enviados: results.filter(Boolean).length });
  });
