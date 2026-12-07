'use client';
import { useState } from 'react';

type Props = {
  onConfirm: (reason: string) => Promise<void>;
  label?: string;
  placeholder?: string;
  /** Abre el formulario directamente (por ejemplo, tras el gesto de deslizar). */
  defaultOpen?: boolean;
  /** Se llama al pulsar "Volver" cuando el formulario lo controla el padre. */
  onAbort?: () => void;
};

export function CancelForm({ onConfirm, label = 'Cancelar', placeholder = 'Motivo de la cancelación', defaultOpen = false, onAbort }: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  if (!open) return <button className="btn ghost danger" onClick={() => setOpen(true)}>{label}</button>;

  return (
    <form
      className="cancel"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try { await onConfirm(reason.trim()); } finally { setBusy(false); }
      }}
    >
      <input
        autoFocus
        placeholder={placeholder}
        aria-label={placeholder}
        value={reason}
        minLength={3}
        maxLength={200}
        required
        onChange={(e) => setReason(e.target.value)}
      />
      <button className="btn danger" disabled={busy}>{busy ? '…' : 'Confirmar'}</button>
      <button type="button" className="btn ghost" onClick={() => { setOpen(false); onAbort?.(); }}>Volver</button>
    </form>
  );
}
