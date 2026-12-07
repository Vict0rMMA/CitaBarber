'use client';
import { useEffect } from 'react';

export type NoticeData = { ok: boolean; title?: string; text: string } | null;

/** Aviso con ícono y título; se cierra solo a los 9 s o al tocarlo. */
export function Notice({ value, onClose }: { value: NoticeData; onClose: () => void }) {
  useEffect(() => {
    if (!value) return;
    const t = setTimeout(onClose, value.ok ? 7000 : 12000);
    return () => clearTimeout(t);
  }, [value, onClose]);

  if (!value) return null;
  return (
    <div className={`notice ${value.ok ? 'ok' : 'err'}`} role={value.ok ? 'status' : 'alert'} onClick={onClose}>
      <span className="notice-icon" aria-hidden>
        {value.ok ? (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
        ) : (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M12 7v6M12 17h.01" /></svg>
        )}
      </span>
      <div className="notice-body">
        <strong>{value.title ?? (value.ok ? 'Listo' : 'Revisa esto')}</strong>
        <p>{value.text}</p>
      </div>
      <button type="button" className="notice-x" aria-label="Cerrar">×</button>
    </div>
  );
}
