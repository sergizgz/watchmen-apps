"use client";

import { useState } from "react";
import { cargarImagenParaPdf, ConstructorInforme } from "@/lib/pdf-informe";
import { GaleriaCapturas } from "../../../galeria-capturas";

export type EntradaEquipo = {
  nombre_alumno: string;
  timestamp: string;
  url_activa: string | null;
  apps_abiertas: string[];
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

async function exportarPdf(datos: {
  examenTitulo: string;
  hostname: string;
  nombresDistintos: string[];
  entradas: EntradaEquipo[];
}) {
  const imagenes = await Promise.all(
    datos.entradas.map((e) => (e.captura_url ? cargarImagenParaPdf(e.captura_url) : null)),
  );

  const informe = new ConstructorInforme();
  informe.titulo("Informe Watchmen · Equipo");

  informe.campo("Examen", datos.examenTitulo);
  informe.campo("Equipo", datos.hostname);
  informe.campo("Nombres distintos usados", datos.nombresDistintos.join(", "));
  informe.espacio(2);

  informe.subtitulo("Linea de tiempo combinada");
  let nombreAnterior: string | null = null;
  datos.entradas.forEach((entrada, indice) => {
    const cambioDeNombre = entrada.nombre_alumno !== nombreAnterior;
    nombreAnterior = entrada.nombre_alumno;
    informe.entradaTimeline({
      hora: formatearHora(entrada.timestamp),
      url: entrada.url_activa,
      apps: entrada.apps_abiertas,
      hayAlerta: entrada.alertas.length > 0,
      cabecera: cambioDeNombre ? `Conectado como "${entrada.nombre_alumno}"` : undefined,
      imagen: imagenes[indice],
    });
  });

  informe.piePagina(new Date().toLocaleString("es-ES"));
  informe.guardar(`watchmen-equipo-${datos.hostname.replace(/\s+/g, "_")}.pdf`);
}

export function EquipoTimeline({
  examenTitulo,
  hostname,
  nombresDistintos,
  entradas,
}: {
  examenTitulo: string;
  hostname: string;
  nombresDistintos: string[];
  entradas: EntradaEquipo[];
}) {
  const [entradaAmpliada, setEntradaAmpliada] = useState<EntradaEquipo | null>(null);
  const [expandidas, setExpandidas] = useState<Set<number>>(new Set());
  const [generandoPdf, setGenerandoPdf] = useState(false);

  const alertasTotales = Array.from(new Set(entradas.flatMap((e) => e.alertas)));

  async function manejarExportar() {
    setGenerandoPdf(true);
    try {
      await exportarPdf({ examenTitulo, hostname, nombresDistintos, entradas });
    } finally {
      setGenerandoPdf(false);
    }
  }

  return (
    <div>
      <div className="mb-6 rounded-lg border border-border-subtle bg-surface p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-xl uppercase tracking-wide text-foreground">Equipo: {hostname}</h1>
            <p className="text-sm text-foreground-muted">
              {examenTitulo} · Nombres distintos usados: {nombresDistintos.join(", ")}
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <GaleriaCapturas entradas={entradas} />
            <button
              type="button"
              onClick={manejarExportar}
              disabled={generandoPdf}
              className="shrink-0 rounded-md border border-border-subtle px-3 py-2 text-sm font-medium text-foreground hover:border-accent hover:text-accent disabled:opacity-50"
            >
              {generandoPdf ? "Generando…" : "Exportar PDF"}
            </button>
          </div>
        </div>

        <div className="mt-4 rounded-md bg-accent/10 p-3 text-sm text-accent">
          ⚠ Este equipo tuvo {nombresDistintos.length} conexiones distintas en este examen — probablemente el
          alumno se desconectó y volvió a entrar escribiendo su nombre de forma distinta. Debajo se marca cada
          cambio de nombre en la línea de tiempo.
        </div>

        {alertasTotales.length > 0 && (
          <div className="mt-4 rounded-md bg-blood-strong/15 p-3 text-sm text-blood-strong">
            <strong>Alertas detectadas:</strong> {alertasTotales.join(", ")}
          </div>
        )}
      </div>

      <ol className="space-y-3">
        {entradas.map((entrada, indice) => {
          const expandida = expandidas.has(indice);
          const cambioDeNombre = indice === 0 || entradas[indice - 1].nombre_alumno !== entrada.nombre_alumno;

          return (
            <li key={indice}>
              {cambioDeNombre && (
                <div className="mb-2 mt-4 flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-accent first:mt-0">
                  <span className="h-px flex-1 bg-accent/30" />
                  Conectado como &ldquo;{entrada.nombre_alumno}&rdquo;
                  <span className="h-px flex-1 bg-accent/30" />
                </div>
              )}
              <div className="flex gap-4 rounded-lg border border-border-subtle bg-surface p-4">
                <div className="w-24 shrink-0 text-xs text-foreground-muted">{formatearHora(entrada.timestamp)}</div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-foreground">{entrada.url_activa ?? "Sin URL registrada"}</p>
                  {entrada.alertas.length > 0 && (
                    <p className="mt-1 text-xs font-medium text-blood-strong">Alerta: {entrada.alertas.join(", ")}</p>
                  )}
                  <button
                    type="button"
                    className="mt-1 text-xs text-accent hover:underline"
                    onClick={() =>
                      setExpandidas((anterior) => {
                        const copia = new Set(anterior);
                        if (copia.has(indice)) {
                          copia.delete(indice);
                        } else {
                          copia.add(indice);
                        }
                        return copia;
                      })
                    }
                  >
                    {expandida ? "Ocultar apps abiertas" : `Ver apps abiertas (${entrada.apps_abiertas.length})`}
                  </button>
                  {expandida && (
                    <ul className="mt-2 list-inside list-disc text-xs text-foreground-muted">
                      {entrada.apps_abiertas.map((app, i) => (
                        <li key={i}>{app}</li>
                      ))}
                    </ul>
                  )}
                </div>

                {entrada.captura_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={entrada.captura_url}
                    alt="Captura de pantalla"
                    className="h-16 w-24 shrink-0 cursor-pointer rounded border border-border-subtle object-cover"
                    onClick={() => setEntradaAmpliada(entrada)}
                  />
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {entradaAmpliada?.captura_url && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setEntradaAmpliada(null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={entradaAmpliada.captura_url}
            alt="Captura ampliada"
            className="max-h-full max-w-full rounded shadow-lg"
          />
        </div>
      )}
    </div>
  );
}
