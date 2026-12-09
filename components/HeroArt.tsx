/** Ilustración del inicio: tijeras que cortan, máquina de corte y pelitos cayendo. Solo usa transform/opacity. */
export function HeroArt() {
  const teeth = Array.from({ length: 9 }, (_, i) => 6 + i * 7);
  return (
    <svg className="hero-art" viewBox="34 0 330 420" aria-hidden focusable="false">
      <defs>
        <linearGradient id="steel" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8d97ab" />
          <stop offset=".45" stopColor="#f4f6fb" />
          <stop offset="1" stopColor="#9aa4b8" />
        </linearGradient>
        <linearGradient id="body" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#1c212c" />
          <stop offset=".35" stopColor="#3a4150" />
          <stop offset="1" stopColor="#0d1017" />
        </linearGradient>
      </defs>

      {/* máquina de corte */}
      <g className="clip-float">
        <g transform="translate(40 70) rotate(-9 60 150)">
          <g className="clip-buzz">
            <rect x="8" y="46" width="104" height="250" rx="46" fill="url(#body)" />
            <path d="M22 110 C 14 190, 22 250, 44 286" fill="none" stroke="#a3263a" strokeWidth="6" strokeLinecap="round" />
            <path d="M98 110 C 106 190, 98 250, 76 286" fill="none" stroke="#a3263a" strokeWidth="6" strokeLinecap="round" />
            <rect x="44" y="120" width="32" height="56" rx="9" fill="#a3263a" />
            <path d="M52 136h16M52 148h16M52 160h16" stroke="#7a1020" strokeWidth="3" strokeLinecap="round" />
            <rect x="50" y="276" width="20" height="6" rx="3" fill="#ffffff22" />
            <rect x="26" y="30" width="68" height="24" rx="6" fill="#0d1017" />
            <g className="clip-blade">
              <rect x="22" y="8" width="76" height="26" rx="4" fill="url(#steel)" />
              {teeth.map((x) => <rect key={x} x={22 + x - 2} y="0" width="5" height="12" rx="1.5" fill="#cfd6e4" />)}
            </g>
          </g>
        </g>
      </g>

      {/* tijeras */}
      <g className="sc-float">
        <g transform="translate(285 235)">
          <g className="sc-half a">
            <path d="M-9 10 L9 10 L3 -190 L-1 -190 Z" fill="url(#steel)" />
            <path d="M-7 6 L7 6 L-18 84 L-40 80 Z" fill="#c9d1e0" />
            <circle cx="-36" cy="112" r="30" fill="none" stroke="#a3263a" strokeWidth="11" />
          </g>
          <g className="sc-half b">
            <path d="M-9 10 L9 10 L1 -190 L-3 -190 Z" fill="url(#steel)" />
            <path d="M-7 6 L7 6 L40 80 L18 84 Z" fill="#c9d1e0" />
            <circle cx="36" cy="112" r="30" fill="none" stroke="#2f6bff" strokeWidth="11" />
          </g>
          <circle r="9" fill="#e9edf5" stroke="#8d97ab" strokeWidth="3" />
        </g>
      </g>

      {/* pelitos cayendo */}
      <g className="hairs" fill="none" stroke="#e9edf5" strokeLinecap="round" strokeWidth="3">
        <path className="h h1" d="M300 40 q8 6 0 14" />
        <path className="h h2" d="M330 52 q-8 6 0 14" />
        <path className="h h3" d="M278 56 q8 6 0 14" />
        <path className="h h4" d="M312 30 q-8 6 0 14" />
      </g>
    </svg>
  );
}
