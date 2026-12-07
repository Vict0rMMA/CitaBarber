import Link from 'next/link';

export function Brand({ href = '/' }: { href?: string }) {
  return (
    <Link href={href} className="brand" aria-label="CitaBarber">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.svg" width="34" height="34" alt="" />
      <span>Cita<b>Barber</b></span>
    </Link>
  );
}
