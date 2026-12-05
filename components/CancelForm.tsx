'use client';
import { useState } from 'react';

type Props = { onConfirm: (reason: string) => Promise<void> };

export function CancelForm({ onConfirm }: Props) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  if (!open) return <button className="btn ghost danger" onClick={() => setOpen(true)}>Cancelar</button>;

  return (
    <form
      className="cancel"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        await onConfirm(reason.trim());
        setBusy(false);
      }}
    >
      <input
        autoFocus
        placeholder="Motivo de la cancelación"
        value={reason}
        minLength={3}
        maxLength={200}
        required
        onChange={(e) => setReason(e.target.value)}
      />
      <button className="btn danger" disabled={busy}>{busy ? '…' : 'Confirmar'}</button>
      <button type="button" className="btn ghost" onClick={() => setOpen(false)}>Volver</button>
    </form>
  );
}
