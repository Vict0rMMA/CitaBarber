import { json } from '@/lib/http';

export const dynamic = 'force-dynamic';

/** Identificador de la versión desplegada; el navegador lo compara para recargarse solo cuando hay una nueva. */
export const GET = () => json({ v: process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.VERCEL_DEPLOYMENT_ID ?? 'dev' });
