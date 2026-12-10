"use client";

import { useState } from "react";
import { ConstructorInforme, escribirInformeAlumno, formatearHora } from "@/lib/pdf-informe";
import { obtenerDatosExportacion, type DatosAlumnoExportacion } from "./actions";

const COLOR_ALERTA: [number, number, number] = [178, 34, 34];

function estadoAlumno(alumno: DatosAlumnoExportacion): string {
  if (alumno.desconectadoEn) return `Cerró manualmente a las ${formatearHora(alumno.desconectadoEn)}`;
  const ultimaEntrada = alumno.entradas[alumno.entradas.length - 1];
  if (!ultimaEntrada) return "Sin actividad registrada";
  return `Última actividad: ${formatearHora(ultimaEntrada.timestamp)}`;
}

async function exportarInformesExamen(examenTitulo: string, alumnos: DatosAlumnoExportacion[]) {
  const informe = new ConstructorInforme();

  informe.titulo("Informe general del examen");
  informe.campo("Examen", examenTitulo);
  informe.campo("Generado el", new Date().toLocaleString("es-ES"));
  informe.campo("Alumnos", String(alumnos.length));
  informe.espacio(4);

  if (alumnos.length === 0) {
    informe.parrafo("Todavía no se ha conectado ningún alumno a este examen.");
  }

  alumnos.forEach((alumno) => {
    informe.subtitulo(alumno.nombreAlumno);
    informe.parrafo(`Equipo: ${alumno.hostname ?? "desconocido"}`, { tamano: 9 });
    informe.parrafo(estadoAlumno(alumno), { tamano: 9 });
    informe.parrafo(
      alumno.alertasTotales.length > 0 ? `Alertas: ${alumno.alertasTotales.join(", ")}` : "Sin alertas",
      {
        tamano: 9,
        color: alumno.alertasTotales.length > 0 ? COLOR_ALERTA : undefined,
        negrita: alumno.alertasTotales.length > 0,
      },
    );
    informe.espacio(4);
  });

  // El informe individual completo de cada alumno, uno por pagina, en el
  // mismo orden que el resumen de arriba.
  for (const alumno of alumnos) {
    informe.doc.addPage();
    await escribirInformeAlumno(informe, {
      examenTitulo,
      nombreAlumno: alumno.nombreAlumno,
      hostname: alumno.hostname,
      appsDistintas: alumno.appsDistintas,
      alertasTotales: alumno.alertasTotales,
      entradas: alumno.entradas,
    });
  }

  informe.piePagina(new Date().toLocaleString("es-ES"));
  informe.guardar(`watchmen-informes-${examenTitulo.replace(/\s+/g, "_")}.pdf`);
}

export function ExportarInformesButton({ examenId, examenTitulo }: { examenId: string; examenTitulo: string }) {
  const [estado, setEstado] = useState<"inactivo" | "cargando" | "generando">("inactivo");

  async function manejarClick() {
    setEstado("cargando");
    try {
      const datos = await obtenerDatosExportacion(examenId);
      if (!datos) return;
      setEstado("generando");
      await exportarInformesExamen(datos.examenTitulo, datos.alumnos);
    } finally {
      setEstado("inactivo");
    }
  }

  const textoBoton =
    estado === "cargando" ? "Recopilando datos…" : estado === "generando" ? "Generando PDF…" : "Exportar informes";

  return (
    <button
      type="button"
      onClick={manejarClick}
      disabled={estado !== "inactivo"}
      className="shrink-0 rounded-md border border-border-subtle px-3 py-2 text-sm font-medium text-foreground hover:border-accent hover:text-accent disabled:opacity-50"
    >
      {textoBoton}
    </button>
  );
}
