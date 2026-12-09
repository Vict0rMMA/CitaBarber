'use client';
import { useEffect } from 'react';

/**
 * Cuida la batería y la fluidez en celulares modestos:
 * - pausa las animaciones decorativas que están fuera de la pantalla;
 * - en equipos de pocos recursos (≤4 GB o ≤4 núcleos) las apaga del todo.
 */
export function Perf() {
  useEffect(() => {
    const n = navigator as Navigator & { deviceMemory?: number };
    if ((n.deviceMemory && n.deviceMemory <= 4) || (n.hardwareConcurrency && n.hardwareConcurrency <= 4)) document.documentElement.classList.add('lite');
    if (!('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('offscreen', !e.isIntersecting)), { rootMargin: '80px' });
    document.querySelectorAll('.band, .art, .hero-bg, .hero2').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return null;
}
