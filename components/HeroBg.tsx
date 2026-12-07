/** Fondo animado del inicio: herramientas de barbería en línea fina que flotan despacio. Decorativo, solo transform. */
const ICONS: Record<string, React.ReactNode> = {
  scissors: (<><circle cx="18" cy="50" r="8" /><circle cx="34" cy="50" r="8" /><path d="M22 43 46 6M30 43 12 6" /></>),
  comb: (<><rect x="6" y="20" width="52" height="14" rx="3" /><path d="M12 34v16M20 34v16M28 34v16M36 34v16M44 34v16M52 34v16" /></>),
  clipper: (<><rect x="20" y="18" width="24" height="42" rx="10" /><rect x="22" y="6" width="20" height="12" rx="2" /><rect x="28" y="30" width="8" height="12" rx="3" /></>),
  razor: (<><rect x="4" y="40" width="32" height="10" rx="5" /><path d="M36 45 58 18v10L41 49" /></>),
  drop: (<><path d="M32 6C22 22 14 30 14 42a18 18 0 0 0 36 0C50 30 42 22 32 6Z" /></>),
};

const ITEMS = [
  { k: 'scissors', x: '60%', y: '2%', s: 84, r: -20, dx: 18, dy: 22, t: 16 },
  { k: 'comb', x: '40%', y: '90%', s: 76, r: 12, dx: -16, dy: 18, t: 19 },
  { k: 'clipper', x: '52%', y: '68%', s: 92, r: 18, dx: 14, dy: -20, t: 21 },
  { k: 'razor', x: '88%', y: '8%', s: 80, r: -14, dx: -20, dy: 16, t: 17 },
  { k: 'drop', x: '70%', y: '82%', s: 44, r: 0, dx: 10, dy: -18, t: 14 },
  { k: 'scissors', x: '92%', y: '74%', s: 68, r: 28, dx: -12, dy: -16, t: 20 },
  { k: 'comb', x: '2%', y: '78%', s: 70, r: -8, dx: 16, dy: -14, t: 18 },
  { k: 'razor', x: '30%', y: '88%', s: 56, r: 22, dx: -14, dy: -12, t: 15 },
];

export function HeroBg() {
  return (
    <div className="hero-bg" aria-hidden>
      <span className="hglow a" />
      <span className="hglow b" />
      <span className="hsheen" />
      {ITEMS.map((it, i) => (
        <svg
          key={i}
          className="fl"
          viewBox="0 0 64 64"
          width={it.s}
          height={it.s}
          style={{ left: it.x, top: it.y, ['--r' as string]: `${it.r}deg`, ['--dx' as string]: `${it.dx}px`, ['--dy' as string]: `${it.dy}px`, animationDuration: `${it.t}s`, animationDelay: `${-i * 2.3}s` }}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {ICONS[it.k]}
        </svg>
      ))}
    </div>
  );
}
