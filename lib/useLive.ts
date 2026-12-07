'use client';
import { useEffect, useRef } from 'react';

/** Ejecuta `fn` cada `ms` mientras la pestaña esté visible, y al volver a la pestaña o recuperar internet. */
export function useLive(fn: () => void, ms: number) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    const run = () => { if (document.visibilityState === 'visible') ref.current(); };
    const t = setInterval(run, ms);
    document.addEventListener('visibilitychange', run);
    window.addEventListener('online', run);
    window.addEventListener('focus', run);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', run);
      window.removeEventListener('online', run);
      window.removeEventListener('focus', run);
    };
  }, [ms]);
}
