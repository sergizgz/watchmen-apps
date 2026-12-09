"use client";

import { useState } from "react";

type EntradaConCaptura = {
  timestamp: string;
  captura_url: string | null;
  alertas: string[];
};

function formatearHora(timestamp: string) {
  return new Date(timestamp).toLocaleString("es-ES", {
    timeZone: "Europe/Madrid",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

/** Boton + modal: antes de exportar el PDF, permite repasar de un vistazo
 * todas las capturas de una sesion en una cuadricula, en vez de tener que
 * desplazarse por toda la linea de tiempo una a una. */
export function GaleriaCapturas<T extends EntradaConCaptura>({ entradas }: { entradas: T[] }) {
  const [abierta, setAbierta] = useState(false);
  const [ampliada, setAmpliada] = useState<T | null>(null);
  const conCaptura = entradas.filter((e): e is T & { captura_url: string } => Boolean(e.captura_url));

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierta(true)}
        className="shrink-0 rounded-md border border-border-subtle px-3 py-2 text-sm font-medium text-foreground hover:border-accent hover:text-accent"
      >
        Ver galería ({conCaptura.length})
      </button>

      {abierta && (
        <div className="fixed inset-0 z-50 flex flex-col bg-black/90 p-4">
          <div className="mb-4 flex shrink-0 items-center justify-between">
            <h2 className="font-display text-lg uppercase tracking-wide text-white">
              Galería de capturas ({conCaptura.length})
            </h2>
            <button
              type="button"
              onClick={() => setAbierta(false)}
              className="rounded-md border border-white/30 px-3 py-1.5 text-sm text-white hover:border-white"
            >
              Cerrar
            </button>
          </div>

          {conCaptura.length === 0 ? (
            <p className="text-sm text-white/70">No hay capturas registradas en esta sesión.</p>
          ) : (
            <div className="grid flex-1 grid-cols-2 gap-3 overflow-y-auto sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {conCaptura.map((entrada, indice) => (
                <button
                  key={indice}
                  type="button"
                  onClick={() => setAmpliada(entrada)}
                  className={`group relative overflow-hidden rounded-lg border text-left ${
                    entrada.alertas.length > 0 ? "border-blood-strong" : "border-white/20"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={entrada.captura_url}
                    alt="Captura de pantalla"
                    className="aspect-video w-full object-cover transition group-hover:opacity-80"
                  />
                  <div className="bg-black/70 px-2 py-1 text-[11px] text-white/90">
                    {formatearHora(entrada.timestamp)}
                    {entrada.alertas.length > 0 && <span className="ml-1 text-blood-strong">⚠</span>}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {ampliada?.captura_url && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4"
          onClick={() => setAmpliada(null)}
        >
          <div className="max-w-full">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={ampliada.captura_url}
              alt="Captura ampliada"
              className="max-h-[85vh] max-w-full rounded shadow-lg"
            />
            <p className="mt-2 text-center text-sm text-white/80">{formatearHora(ampliada.timestamp)}</p>
          </div>
        </div>
      )}
    </>
  );
}
