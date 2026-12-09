"use client";

import type { ReactNode } from "react";

/** Boton de submit que pide confirmacion nativa antes de enviar el
 * formulario que lo envuelve. Pensado para acciones destructivas o con
 * efecto sobre terceros (finalizar examen, borrar datos). */
export function ConfirmSubmitButton({
  mensaje,
  className,
  children,
}: {
  mensaje: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="submit"
      className={className}
      onClick={(evento) => {
        if (!confirm(mensaje)) {
          evento.preventDefault();
        }
      }}
    >
      {children}
    </button>
  );
}
