"use client";

import { useEffect, useState } from "react";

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
 * desplazarse por toda la linea de tiempo una a una. Al ampliar una, se
 * puede pasar a la siguiente/anterior con las flechas del teclado o con los
 * botones laterales, como en cualquier visor de imagenes. */
export function GaleriaCapturas<T extends EntradaConCaptura>({ entradas }: { entradas: T[] }) {
  const [abierta, setAbierta] = useState(false);
  const [indiceAmpliado, setIndiceAmpliado] = useState<number | null>(null);
  const conCaptura = entradas.filter((e): e is T & { captura_url: string } => Boolean(e.captura_url));
  const ampliada = indiceAmpliado !== null ? conCaptura[indiceAmpliado] : null;

  const irASiguiente = () =>
    setIndiceAmpliado((i) => (i === null ? null : (i + 1) % conCaptura.length));
  const irAAnterior = () =>
    setIndiceAmpliado((i) => (i === null ? null : (i - 1 + conCaptura.length) % conCaptura.length));

  useEffect(() => {
    if (indiceAmpliado === null) return;
    function alPulsarTecla(evento: KeyboardEvent) {
      if (evento.key === "ArrowRight") irASiguiente();
      else if (evento.key === "ArrowLeft") irAAnterior();
      else if (evento.key === "Escape") setIndiceAmpliado(null);
    }
    window.addEventListener("keydown", alPulsarTecla);
    return () => window.removeEventListener("keydown", alPulsarTecla);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [indiceAmpliado, conCaptura.length]);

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
                  onClick={() => setIndiceAmpliado(indice)}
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
          onClick={() => setIndiceAmpliado(null)}
        >
          {conCaptura.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                irAAnterior();
              }}
              aria-label="Captura anterior"
              className="absolute left-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-2xl text-white hover:bg-white/20 sm:left-6"
            >
              ‹
            </button>
          )}

          <div className="max-w-full" onClick={(e) => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={ampliada.captura_url}
              alt="Captura ampliada"
              className="max-h-[85vh] max-w-full rounded shadow-lg"
            />
            <p className="mt-2 text-center text-sm text-white/80">
              {formatearHora(ampliada.timestamp)}
              {conCaptura.length > 1 && (
                <span className="ml-2 text-white/50">
                  {(indiceAmpliado ?? 0) + 1} / {conCaptura.length}
                </span>
              )}
            </p>
          </div>

          {conCaptura.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                irASiguiente();
              }}
              aria-label="Captura siguiente"
              className="absolute right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-2xl text-white hover:bg-white/20 sm:right-6"
            >
              ›
            </button>
          )}
        </div>
      )}
    </>
  );
}
