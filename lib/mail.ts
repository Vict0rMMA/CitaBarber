const FROM = process.env.MAIL_FROM ?? 'CitaBarber <onboarding@resend.dev>';

/**
 * Envía un correo con la API de Resend (sin dependencias).
 * Nunca lanza error: un aviso fallido no debe romper la reserva.
 */
export async function mail(to: string | undefined, subject: string, text: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!to) return false;
  if (!key) {
    console.warn('[mail] sin RESEND_API_KEY →', to, subject);
    return false;
  }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: FROM, to, subject, text }),
    });
    if (!res.ok) console.error('[mail]', res.status, await res.text());
    return res.ok;
  } catch (e) {
    console.error('[mail]', e);
    return false;
  }
}
