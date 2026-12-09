"use client";

import { useState } from "react";
import { cargarImagenParaPdf, ConstructorInforme } from "@/lib/pdf-informe";
import { GaleriaCapturas } from "../../../galeria-capturas";

export type EntradaTimeline = {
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
  nombreAlumno: string;
  hostname: string | null;
  appsDistintas: string[];
  alertasTotales: string[];
  entradas: EntradaTimeline[];
}) {
  // Las capturas se descargan todas antes de maquetar el PDF: addImage de
  // jsPDF necesita el base64 ya en mano, no una URL remota.
  const imagenes = await Promise.all(
    datos.entradas.map((e) => (e.captura_url ? cargarImagenParaPdf(e.captura_url) : null)),
  );

  const informe = new ConstructorInforme();
  informe.titulo("Informe Watchmen");

  informe.campo("Examen", datos.examenTitulo);
  informe.campo("Alumno", datos.nombreAlumno);
  informe.campo("Equipo", datos.hostname ?? "desconocido");
  informe.espacio(2);

  informe.subtitulo("Aplicaciones distintas detectadas");
  informe.parrafo(datos.appsDistintas.join(", ") || "Ninguna registrada");
  informe.espacio(4);

  informe.subtitulo("Alertas (palabras clave detectadas)");
  informe.parrafo(datos.alertasTotales.join(", ") || "Ninguna", {
    color: datos.alertasTotales.length > 0 ? [178, 34, 34] : undefined,
    negrita: datos.alertasTotales.length > 0,
  });
  informe.espacio(4);

  informe.subtitulo("Linea de tiempo");
  datos.entradas.forEach((entrada, indice) => {
    informe.entradaTimeline({
      hora: formatearHora(entrada.timestamp),
      url: entrada.url_activa,
      apps: entrada.apps_abiertas,
      hayAlerta: entrada.alertas.length > 0,
      imagen: imagenes[indice],
    });
  });

  informe.piePagina(new Date().toLocaleString("es-ES"));
  informe.guardar(`watchmen-${datos.nombreAlumno.replace(/\s+/g, "_")}.pdf`);
}

export function Timeline({
  examenTitulo,
  nombreAlumno,
  hostname,
  desconectadoEn,
  appsDistintas,
  alertasTotales,
  entradas,
}: {
  examenTitulo: string;
  nombreAlumno: string;
  hostname: string | null;
  desconectadoEn: string | null;
  appsDistintas: string[];
  alertasTotales: string[];
  entradas: EntradaTimeline[];
}) {
  const [entradaAmpliada, setEntradaAmpliada] = useState<EntradaTimeline | null>(null);
  const [expandidas, setExpandidas] = useState<Set<number>>(new Set());
  const [generandoPdf, setGenerandoPdf] = useState(false);

  async function manejarExportar() {
    setGenerandoPdf(true);
    try {
      await exportarPdf({ examenTitulo, nombreAlumno, hostname, appsDistintas, alertasTotales, entradas });
    } finally {
      setGenerandoPdf(false);
    }
  }

  return (
    <div>
      <div className="mb-6 rounded-lg border border-border-subtle bg-surface p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-xl uppercase tracking-wide text-foreground">{nombreAlumno}</h1>
            <p className="text-sm text-foreground-muted">
              {examenTitulo} · Equipo: {hostname ?? "desconocido"}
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

        {desconectadoEn && (
          <div className="mt-4 rounded-md bg-blood-strong/15 p-3 text-sm text-blood-strong">
            El alumno cerró el programa manualmente a las {formatearHora(desconectadoEn)}.
          </div>
        )}

        {alertasTotales.length > 0 && (
          <div className="mt-4 rounded-md bg-blood-strong/15 p-3 text-sm text-blood-strong">
            <strong>Alertas detectadas:</strong> {alertasTotales.join(", ")}
          </div>
        )}

        <div className="mt-4 text-sm text-foreground-muted">
          <strong className="text-foreground">Aplicaciones distintas usadas:</strong>{" "}
          {appsDistintas.join(", ") || "Ninguna registrada"}
        </div>
      </div>

      <ol className="space-y-3">
        {entradas.map((entrada, indice) => {
          const expandida = expandidas.has(indice);
          return (
            <li key={indice} className="flex gap-4 rounded-lg border border-border-subtle bg-surface p-4">
              <div className="w-24 shrink-0 text-xs text-foreground-muted">{formatearHora(entrada.timestamp)}</div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-foreground">{entrada.url_activa ?? "Sin URL registrada"}</p>
                {entrada.alertas.length > 0 && (
                  <p className="mt-1 text-xs font-medium text-blood-strong">
                    Alerta: {entrada.alertas.join(", ")}
                  </p>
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
