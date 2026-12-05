const API = 'https://graph.facebook.com/v21.0';

/**
 * Envía un aviso por WhatsApp Cloud API usando una plantilla aprobada con 1 variable: {{1}}.
 * Nunca lanza error: una notificación fallida no debe romper la reserva.
 */
export async function notify(to: string, message: string): Promise<boolean> {
  const { WA_TOKEN, WA_PHONE_ID, WA_TEMPLATE = 'aviso_barberia', WA_TEMPLATE_LANG = 'es' } = process.env;
  // Meta no permite saltos de línea ni >4 espacios seguidos en variables de plantilla
  const text = message.replace(/\s+/g, ' ').trim().slice(0, 900);

  if (!WA_TOKEN || !WA_PHONE_ID) {
    console.warn('[whatsapp] sin credenciales →', to, text);
    return false;
  }

  try {
    const res = await fetch(`${API}/${WA_PHONE_ID}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${WA_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to,
        type: 'template',
        template: {
          name: WA_TEMPLATE,
          language: { code: WA_TEMPLATE_LANG },
          components: [{ type: 'body', parameters: [{ type: 'text', text }] }],
        },
      }),
    });
    if (!res.ok) console.error('[whatsapp]', res.status, await res.text());
    return res.ok;
  } catch (e) {
    console.error('[whatsapp]', e);
    return false;
  }
}
