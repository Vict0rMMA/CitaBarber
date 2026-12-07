import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

let fs: Firestore | null = null;

/** Firestore con credenciales de servicio. Usar SOLO en el servidor. */
export function db(): Firestore {
  if (fs) return fs;
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\n/g, '\n');
  if (!projectId || !clientEmail || !privateKey) {
    throw new Error('Faltan FIREBASE_PROJECT_ID / FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY');
  }
  const app = getApps()[0] ?? initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
  fs = getFirestore(app);
  fs.settings({ preferRest: true }); // sin gRPC: arranca más rápido en funciones serverless
  return fs;
}

export const barbers = () => db().collection('barbers');
export const appointments = () => db().collection('appointments');
export const slotLocks = () => db().collection('slotLocks');
