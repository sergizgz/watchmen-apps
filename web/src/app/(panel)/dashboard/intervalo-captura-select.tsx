"use client";

/** Select que envia el formulario que lo envuelve en cuanto cambia de valor,
 * para editar el intervalo de captura de un examen ya creado sin un boton
 * aparte. */
export function IntervaloCapturaSelect({
  valorInicial,
  disabled,
}: {
  valorInicial: number;
  disabled?: boolean;
}) {
  return (
    <select
      name="intervalo_captura_segundos"
      defaultValue={valorInicial}
      disabled={disabled}
      onChange={(evento) => evento.currentTarget.form?.requestSubmit()}
      className="rounded-md border border-border-subtle bg-surface-raised px-2 py-1 text-xs text-foreground focus:border-accent focus:outline-none disabled:opacity-50"
    >
      <option value={30}>Foto cada 30s</option>
      <option value={60}>Foto cada 1 min</option>
      <option value={120}>Foto cada 2 min</option>
    </select>
  );
}
