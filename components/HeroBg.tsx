/** Fondo animado del inicio: luces suaves que se mueven despacio. Decorativo, solo transform. */
export function HeroBg() {
  return (
    <div className="hero-bg" aria-hidden>
      <span className="hglow a" />
      <span className="hglow b" />
      <span className="hsheen" />
    </div>
  );
}
