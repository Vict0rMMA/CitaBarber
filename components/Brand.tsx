import Link from 'next/link';

/** Insignia: cuadrado redondeado con degradado y tijeras. */
export function Logo({ size = 38 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden className="logo">
      <defs>
        <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ff6b7d" /><stop offset="1" stopColor="#c81d34" /></linearGradient>
        <linearGradient id="lg2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".28" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#lg)" />
      <rect width="64" height="32" rx="16" fill="url(#lg2)" />
      <g fill="none" stroke="#fff" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 12 40 38M42 12 24 38" />
        <circle cx="21" cy="46" r="6.5" /><circle cx="43" cy="46" r="6.5" />
      </g>
      <circle cx="32" cy="27" r="2.4" fill="#c81d34" stroke="#fff" strokeWidth="1.6" />
    </svg>
  );
}

export function Brand({ href = '/' }: { href?: string }) {
  return (
    <Link href={href} className="brand" aria-label="CitaBarber">
      <Logo />
      <span>Cita<b>Barber</b></span>
    </Link>
  );
}
