/** Insignia del reloj (las manecillas marcan las 23:55, "cinco minutos para
 * la medianoche"), con una grieta de sangre atravesandola. Icono propio,
 * no una reproduccion del logo con copyright del comic/pelicula. */
export function WatchmenBadge({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <circle cx="24" cy="24" r="21" fill="var(--accent)" stroke="#0b0b0c" strokeWidth="2.5" />

      {Array.from({ length: 12 }).map((_, i) => {
        const angulo = (i * 30 * Math.PI) / 180;
        const x1 = 24 + Math.sin(angulo) * 17;
        const y1 = 24 - Math.cos(angulo) * 17;
        const x2 = 24 + Math.sin(angulo) * 14;
        const y2 = 24 - Math.cos(angulo) * 14;
        return (
          <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#0b0b0c" strokeWidth="1.4" />
        );
      })}

      {/* manecilla de la hora, apuntando casi a las 12 */}
      <line x1="24" y1="24" x2="24" y2="10" stroke="#0b0b0c" strokeWidth="3" strokeLinecap="round" />
      {/* manecilla de los minutos, en las 11 (cinco para las doce) */}
      <line x1="24" y1="24" x2="15.5" y2="11.5" stroke="#0b0b0c" strokeWidth="2.4" strokeLinecap="round" />

      <circle cx="24" cy="24" r="2.4" fill="#0b0b0c" />

      <path
        d="M9 5 L19 19 L13 23 L25 39"
        stroke="var(--blood-strong)"
        strokeWidth="2.2"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
