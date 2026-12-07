// Uso: node --env-file=.env.local scripts/crear-barbero.mjs "Alejo" 3001234567 alejo@correo.com MiClave123
import { randomBytes, scryptSync } from 'crypto';
import { cert, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const [name, rawPhone, rawEmail, password] = process.argv.slice(2);
const email = (rawEmail ?? '').trim().toLowerCase();
const d = (rawPhone ?? '').replace(/\D/g, '');
const phone = rawPhone === '-' ? '' : /^3\d{9}$/.test(d) ? `57${d}` : d; // '-' = sin celular por ahora
if (!name || (phone !== '' && !/^573\d{9}$/.test(phone)) || !/^\S+@\S+\.\S+$/.test(email) || (password ?? '').length < 8) {
  console.error('Uso: node --env-file=.env.local scripts/crear-barbero.mjs "Nombre" 3001234567 correo@x.com clave(min 8)');
  process.exit(1);
}
initializeApp({
  credential: cert({
    projectId: process.env.FIREBASE_PROJECT_ID,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
  }),
});
const salt = randomBytes(16).toString('hex');
const ref = await getFirestore().collection('barbers').add({
  name,
  phone,
  email,
  pinHash: `scrypt:${salt}:${scryptSync(password, salt, 32).toString('hex')}`,
  slotMinutes: 30,
  active: true,
  availability: [1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, start: '14:00', end: '19:30' })).concat([{ weekday: 0, start: '12:00', end: '15:00' }]),
  createdAt: new Date(),
});
console.log(`Barbero creado: ${name} (${ref.id}) — lun a sáb 2:00 a 7:30 p. m., dom 12:00 a 3:00 p. m.`);
