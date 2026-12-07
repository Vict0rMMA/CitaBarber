'use client';
import { useRef, useState, type ReactNode } from 'react';

/**
 * Fila con gesto en móvil: desliza a la derecha = aceptar, a la izquierda = cancelar.
 * Los botones normales siguen visibles, así que el gesto es solo un atajo.
 */
export function SwipeRow({ children, onRight, onLeft, rightLabel = 'Aceptar', leftLabel = 'Cancelar' }: {
  children: ReactNode; onRight?: () => void; onLeft?: () => void; rightLabel?: string; leftLabel?: string;
}) {
  const [dx, setDx] = useState(0);
  const [drag, setDrag] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const locked = useRef(false);
  const LIMIT = 96;

  const clamp = (v: number) => Math.max(onLeft ? -LIMIT : 0, Math.min(onRight ? LIMIT : 0, v));

  return (
    <div className="swipe">
      <div className="swipe-bg" aria-hidden>
        <span className="l">{onRight ? `✓ ${rightLabel}` : ''}</span>
        <span className="r">{onLeft ? `${leftLabel} ✕` : ''}</span>
      </div>
      <div
        className={`swipe-card ${drag ? 'drag' : ''}`}
        style={{ transform: `translateX(${dx}px)` }}
        onTouchStart={(e) => { start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; locked.current = false; }}
        onTouchMove={(e) => {
          if (!start.current) return;
          const mx = e.touches[0].clientX - start.current.x;
          const my = e.touches[0].clientY - start.current.y;
          if (!locked.current) {
            if (Math.abs(my) > Math.abs(mx) && Math.abs(my) > 8) { start.current = null; return; } // es scroll vertical
            if (Math.abs(mx) > 10) locked.current = true;
          }
          if (locked.current) { setDrag(true); setDx(clamp(mx)); }
        }}
        onTouchEnd={() => {
          const v = dx;
          setDrag(false); setDx(0); start.current = null;
          if (v >= LIMIT * 0.7) onRight?.();
          else if (v <= -LIMIT * 0.7) onLeft?.();
        }}
      >
        {children}
      </div>
    </div>
  );
}
