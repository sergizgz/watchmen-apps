"use client";

import { useState } from "react";
import { jsPDF } from "jspdf";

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

function exportarPdf(datos: {
  examenTitulo: string;
  nombreAlumno: string;
  hostname: string | null;
  appsDistintas: string[];
  alertasTotales: string[];
  entradas: EntradaTimeline[];
}) {
  const doc = new jsPDF();
  let y = 15;
  const salto = (lineas = 1) => {
    y += 6 * lineas;
    if (y > 280) {
      doc.addPage();
      y = 15;
    }
  };

  doc.setFontSize(16);
  doc.text("Informe Watchmen", 14, y);
  salto(1.5);

  doc.setFontSize(11);
  doc.text(`Examen: ${datos.examenTitulo}`, 14, y);
  salto();
  doc.text(`Alumno: ${datos.nombreAlumno}`, 14, y);
  salto();
  doc.text(`Equipo: ${datos.hostname ?? "desconocido"}`, 14, y);
  salto();
  doc.text(`Generado: ${new Date().toLocaleString("es-ES")}`, 14, y);
  salto(1.5);

  doc.setFontSize(12);
  doc.text("Aplicaciones distintas detectadas:", 14, y);
  salto();
  doc.setFontSize(10);
  doc.text(datos.appsDistintas.join(", ") || "Ninguna registrada", 14, y, { maxWidth: 180 });
  salto(1.5);

  doc.setFontSize(12);
  doc.text("Alertas (palabras clave detectadas):", 14, y);
  salto();
  doc.setFontSize(10);
  doc.text(datos.alertasTotales.join(", ") || "Ninguna", 14, y, { maxWidth: 180 });
  salto(1.5);

  doc.setFontSize(12);
  doc.text("Linea de tiempo:", 14, y);
  salto(1.5);

  doc.setFontSize(9);
  for (const entrada of datos.entradas) {
    const marca = entrada.alertas.length > 0 ? " [ALERTA]" : "";
    doc.text(`${formatearHora(entrada.timestamp)}${marca}`, 14, y);
    salto();
    doc.text(`URL: ${entrada.url_activa ?? "-"}`, 18, y, { maxWidth: 170 });
    salto();
    if (entrada.apps_abiertas.length > 0) {
      doc.text(`Apps: ${entrada.apps_abiertas.join(", ")}`, 18, y, { maxWidth: 170 });
      salto();
    }
    salto(0.5);
  }

  doc.save(`watchmen-${datos.nombreAlumno.replace(/\s+/g, "_")}.pdf`);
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
          <button
            type="button"
            onClick={() => exportarPdf({ examenTitulo, nombreAlumno, hostname, appsDistintas, alertasTotales, entradas })}
            className="shrink-0 rounded-md border border-border-subtle px-3 py-2 text-sm font-medium text-foreground hover:border-accent hover:text-accent"
          >
            Exportar PDF
          </button>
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
