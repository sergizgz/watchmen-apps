"use client";

import { useState } from "react";

export function CopyCodeButton({ codigo }: { codigo: string }) {
  const [copiado, setCopiado] = useState(false);

  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(codigo);
        setCopiado(true);
        setTimeout(() => setCopiado(false), 1500);
      }}
      className="font-mono text-2xl font-bold tracking-widest text-accent hover:text-accent-strong"
      title="Copiar código"
    >
      {codigo} {copiado ? "✓" : "⧉"}
    </button>
  );
}
