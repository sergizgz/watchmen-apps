"use server";

import { createClient } from "@/lib/supabase/server";
import { PALABRAS_CLAVE_FIJAS, detectarCoincidencias } from "@/lib/palabras-clave";
import type { EntradaParaInforme } from "@/lib/pdf-informe";

export type DatosAlumnoExportacion = {
  nombreAlumno: string;
  hostname: string | null;
  desconectadoEn: string | null;
  appsDistintas: string[];
  alertasTotales: string[];
  entradas: EntradaParaInforme[];
};

export type DatosExportacionExamen = {
  examenTitulo: string;
  alumnos: DatosAlumnoExportacion[];
};

/** Trae de una vez todo lo necesario para el PDF combinado del examen (resumen
 * + informe completo de cada alumno): una sola consulta de registros para
 * todas las sesiones y un solo lote de URLs firmadas para todas las capturas,
 * en vez de repetir por alumno lo que ya hace la pagina individual. Protegido
 * por RLS (createClient usa la sesion del profesor): si el examen no es suyo,
 * las consultas simplemente no devuelven filas. */
export async function obtenerDatosExportacion(examenId: string): Promise<DatosExportacionExamen | null> {
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return null;

  const { data: examen } = await supabase.from("examenes").select("titulo").eq("id", examenId).maybeSingle();
  if (!examen) return null;

  const { data: sesiones } = await supabase
    .from("sesiones_alumnos")
    .select("id, nombre_alumno, hostname, desconectado_en")
    .eq("examen_id", examenId)
    .order("nombre_alumno", { ascending: true });

  if (!sesiones || sesiones.length === 0) {
    return { examenTitulo: examen.titulo, alumnos: [] };
  }

  const { data: registros } = await supabase
    .from("registros")
    .select("sesion_id, timestamp, url_activa, apps_abiertas, captura_url")
    .in(
      "sesion_id",
      sesiones.map((s) => s.id),
    )
    .order("timestamp", { ascending: true });

  const { data: palabrasPersonalizadas } = await supabase
    .from("palabras_clave_personalizadas")
    .select("palabra")
    .eq("profesor_id", userData.user.id);

  const palabrasClave = [...PALABRAS_CLAVE_FIJAS, ...(palabrasPersonalizadas ?? []).map((p) => p.palabra)];

  const rutasCapturas = Array.from(
    new Set((registros ?? []).map((r) => r.captura_url).filter((r): r is string => !!r)),
  );
  const urlsFirmadas = new Map<string, string>();
  if (rutasCapturas.length > 0) {
    const { data: firmadas } = await supabase.storage.from("capturas").createSignedUrls(rutasCapturas, 600);
    for (const f of firmadas ?? []) {
      if (f.path && f.signedUrl) urlsFirmadas.set(f.path, f.signedUrl);
    }
  }

  const registrosPorSesion = new Map<string, NonNullable<typeof registros>>();
  for (const registro of registros ?? []) {
    const lista = registrosPorSesion.get(registro.sesion_id) ?? [];
    lista.push(registro);
    registrosPorSesion.set(registro.sesion_id, lista);
  }

  const alumnos: DatosAlumnoExportacion[] = sesiones.map((sesion) => {
    const entradas: EntradaParaInforme[] = (registrosPorSesion.get(sesion.id) ?? []).map((registro) => {
      const apps = (registro.apps_abiertas as string[] | null) ?? [];
      const alertas = Array.from(
        new Set([
          ...detectarCoincidencias(registro.url_activa, palabrasClave),
          ...apps.flatMap((app) => detectarCoincidencias(app, palabrasClave)),
        ]),
      );
      return {
        timestamp: registro.timestamp as string,
        url_activa: registro.url_activa,
        apps_abiertas: apps,
        captura_url: registro.captura_url ? (urlsFirmadas.get(registro.captura_url) ?? null) : null,
        alertas,
      };
    });

    return {
      nombreAlumno: sesion.nombre_alumno,
      hostname: sesion.hostname,
      desconectadoEn: sesion.desconectado_en,
      appsDistintas: Array.from(new Set(entradas.flatMap((e) => e.apps_abiertas))).sort(),
      alertasTotales: Array.from(new Set(entradas.flatMap((e) => e.alertas))),
      entradas,
    };
  });

  return { examenTitulo: examen.titulo, alumnos };
}
