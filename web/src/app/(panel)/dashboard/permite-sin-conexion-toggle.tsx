"use client";

/** Checkbox que envia el formulario que lo envuelve en cuanto cambia, para
 * editar el permiso de "seguir sin conexion" de un examen ya creado sin un
 * boton aparte. El nombre del campo coincide con el checkbox del formulario
 * de creacion para que el mismo parseo del servidor sirva en los dos sitios. */
export function PermiteSinConexionToggle({
  valorInicial,
  disabled,
}: {
  valorInicial: boolean;
  disabled?: boolean;
}) {
  return (
    <label className="flex items-center gap-1.5 text-xs text-foreground-muted">
      <input
        type="checkbox"
        name="permite_sin_conexion"
        defaultChecked={valorInicial}
        disabled={disabled}
        onChange={(evento) => evento.currentTarget.form?.requestSubmit()}
        className="h-3.5 w-3.5 accent-accent"
      />
      Permitir sin conexión
    </label>
  );
}
