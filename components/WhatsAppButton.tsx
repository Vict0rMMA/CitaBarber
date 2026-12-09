import { BARBER_WHATSAPP } from '@/lib/config';

/** Botón verde que abre el WhatsApp del barbero con un mensaje ya escrito. */
export function WhatsAppButton({ text = 'Hola Alejo, necesito ayuda con mi turno.', label = 'Hablar con Alejo por WhatsApp' }: { text?: string; label?: string }) {
  return (
    <a className="btn lg wa-btn" href={`https://wa.me/${BARBER_WHATSAPP}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">
      <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden><path d="M12.04 2a9.9 9.9 0 0 0-8.4 15.1L2 22l5-1.6A9.9 9.9 0 1 0 12.04 2Zm0 18.1c-1.5 0-2.9-.4-4.1-1.2l-.3-.2-3 .9.9-2.9-.2-.3a8.1 8.1 0 1 1 6.7 3.7Zm4.5-6.1c-.2-.1-1.5-.8-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.1 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.6.3-.6.6-.9 1.3-.9 2.1 0 .5.2 1.1.6 1.6.2.3 1.8 2.7 4.3 3.7 1.6.6 2.2.7 3 .6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.2-.2-.5-.3Z" /></svg>
      {label}
    </a>
  );
}
