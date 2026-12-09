'use client';
import { useEffect } from 'react';

/**
 * Cuida la batería y la fluidez en celulares modestos:
 * - pausa las animaciones decorativas que están fuera de la pantalla;
 */
export function Perf() {
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('offscreen', !e.isIntersecting)), { rootMargin: '80px' });
    document.querySelectorAll('.art').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return null;
}
