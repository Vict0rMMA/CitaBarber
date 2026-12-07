import type { NextFree } from '@/lib/public';

/** Primeros turnos libres reales (se calcula en el servidor: aparece al instante, sin JavaScript). */
export function NextSlots({ data }: { data: NextFree }) {
  if (!data) return null;
  return (
    <div className="slots-now">
      <span>Próximos turnos libres · {data.label}</span>
      <div className="list">
        {data.times.map((t) => <a key={t} href="#reservar">{t}</a>)}
      </div>
    </div>
  );
}
