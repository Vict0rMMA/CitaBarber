import { barbers } from '@/lib/firebase';
import { handle, json } from '@/lib/http';

export const dynamic = 'force-dynamic';

export const GET = () =>
  handle(async () => {
    const snap = await barbers().where('active', '==', true).get();
    const list = snap.docs.map((d) => ({ id: d.id, name: d.get('name') as string }));
    return json(list.sort((a, b) => a.name.localeCompare(b.name)));
  });
