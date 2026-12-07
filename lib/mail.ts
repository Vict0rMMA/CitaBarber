const FROM = process.env.MAIL_FROM ?? 'CitaBarber <onboarding@resend.dev>';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export type MailCard = {
  title: string;
  intro?: string;
  rows?: [label: string, value: string][];
  buttons?: { label: string; url: string; secondary?: boolean }[];
  footer?: string;
};

/** Correo con el diseño de la app (azul tinta, rojo y hueso) + versión en texto plano. */
function render(c: MailCard) {
  const rows = (c.rows ?? [])
    .map(
      ([k, v]) =>
        `<tr><td style="padding:10px 0;border-top:1px solid #ddd7ca;color:#5d6573;font-size:13px;width:34%">${esc(k)}</td>` +
        `<td style="padding:10px 0;border-top:1px solid #ddd7ca;color:#101828;font-size:15px;font-weight:700">${esc(v)}</td></tr>`,
    )
    .join('');
  const buttons = (c.buttons ?? []).length
    ? `<p style="margin:24px 0 0">` +
      c.buttons!
        .map((b) =>
          b.secondary
            ? `<a href="${esc(b.url)}" style="display:inline-block;margin:0 8px 8px 0;color:#c0392b;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:8px;font-size:15px;border:1px solid #e3b5ae">${esc(b.label)}</a>`
            : `<a href="${esc(b.url)}" style="display:inline-block;margin:0 8px 8px 0;background:#d7263d;color:#fff;text-decoration:none;font-weight:700;padding:13px 22px;border-radius:8px;font-size:15px">${esc(b.label)}</a>`,
        )
        .join('') +
      `</p>`
    : '';
  const html =
    `<div style="background:#f4f1ea;padding:24px 12px;font-family:Arial,Helvetica,sans-serif">` +
    `<div style="max-width:480px;margin:0 auto;background:#fff;border-radius:14px;overflow:hidden;border:1px solid #ddd7ca">` +
    `<div style="height:7px;background:repeating-linear-gradient(-45deg,#d7263d 0 12px,#fff 12px 24px,#1e3a8a 24px 36px)"></div>` +
    `<div style="background:#0f1b2d;padding:18px 24px;color:#fff;font-size:18px">Cita<b style="color:#ff6b7f">Barber</b></div>` +
    `<div style="padding:24px">` +
    `<h1 style="margin:0 0 8px;font-size:22px;color:#101828">${esc(c.title)}</h1>` +
    (c.intro ? `<p style="margin:0 0 16px;color:#5d6573;font-size:15px;line-height:1.5">${esc(c.intro)}</p>` : '') +
    (rows ? `<table style="width:100%;border-collapse:collapse">${rows}</table>` : '') +
    buttons +
    `</div></div>` +
    `<p style="text-align:center;color:#8a8f9c;font-size:12px;margin:14px 0 0">${esc(c.footer ?? 'Aviso automático de CitaBarber')}</p></div>`;
  const text = [c.title, c.intro, ...(c.rows ?? []).map(([k, v]) => `${k}: ${v}`), ...(c.buttons ?? []).map((b) => `${b.label}: ${b.url}`)].filter(Boolean).join('\n');
  return { html, text };
}

/**
 * Envía un correo con la API de Resend (sin dependencias).
 * Nunca lanza error: un aviso fallido no debe romper la reserva.
 */
export async function mail(to: string | undefined, subject: string, card: MailCard): Promise<boolean> {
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
      body: JSON.stringify({ from: FROM, to, subject, ...render(card) }),
    });
    if (!res.ok) console.error('[mail]', res.status, await res.text());
    return res.ok;
  } catch (e) {
    console.error('[mail]', e);
    return false;
  }
}
