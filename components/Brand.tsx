import Link from 'next/link';

/** Logo definitivo (el mismo ícono de la app). */
export function Logo({ size = 40 }: { size?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/icon-192.png" width={size} height={size} alt="" aria-hidden className="logo" decoding="async" />;
}

export function Brand({ href = '/' }: { href?: string }) {
  return (
    <Link href={href} className="brand" aria-label="CitaBarber">
      <Logo />
      <span>Cita<b>Barber</b></span>
    </Link>
  );
}
