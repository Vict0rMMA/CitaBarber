'use client';
import { useEffect, useRef, useState } from 'react';
import { useLive } from '@/lib/useLive';

/** Detecta una versión nueva de la app y la carga sola (si estás escribiendo, avisa con un botón). */
export function UpdateWatcher() {
  const first = useRef<string | null>(null);
  const [stale, setStale] = useState(false);

  const check = async () => {
    try {
      const { v } = await (await fetch('/api/version', { cache: 'no-store' })).json();
      if (!v) return;
      if (first.current === null) first.current = v;
      else if (v !== first.current) {
        const el = document.activeElement;
        const typing = el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement;
        if (typing || document.querySelector('.overlay')) setStale(true);
        else location.reload();
      }
    } catch { /* sin internet: se reintenta solo */ }
  };

  useEffect(() => { check(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useLive(check, 60_000);

  if (!stale) return null;
  return (
    <button className="update-bar" onClick={() => location.reload()}>
      Hay una versión nueva · <b>Actualizar</b>
    </button>
  );
}
