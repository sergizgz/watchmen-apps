import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PALABRAS_CLAVE_FIJAS, detectarCoincidencias } from "@/lib/palabras-clave";
import { EquipoTimeline, type EntradaEquipo } from "./equipo-timeline";

export default async function EquipoPage({
  params,
}: {
  params: Promise<{ id: string; hostname: string }>;
}) {
  const { id: examenId, hostname: hostnameCodificado } = await params;
  const hostname = decodeURIComponent(hostnameCodificado);
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();

  const { data: examen } = await supabase.from("examenes").select("titulo").eq("id", examenId).maybeSingle();
  if (!examen) notFound();

  const { data: sesiones } = await supabase
    .from("sesiones_alumnos")
    .select("id, nombre_alumno")
    .eq("examen_id", examenId)
    .eq("hostname", hostname)
    .order("created_at", { ascending: true });

  if (!sesiones || sesiones.length === 0) notFound();

  const nombrePorSesion = new Map(sesiones.map((s) => [s.id, s.nombre_alumno]));

  const { data: registros } = await supabase
    .from("registros")
    .select("sesion_id, timestamp, url_activa, apps_abiertas, captura_url")
    .in("sesion_id", sesiones.map((s) => s.id))
    .order("timestamp", { ascending: true });

  const { data: palabrasPersonalizadas } = await supabase
    .from("palabras_clave_personalizadas")
    .select("palabra")
    .eq("profesor_id", userData.user!.id);

  const palabrasClave = [
    ...PALABRAS_CLAVE_FIJAS,
    ...(palabrasPersonalizadas ?? []).map((p) => p.palabra),
  ];

  const entradas: EntradaEquipo[] = await Promise.all(
    (registros ?? []).map(async (registro) => {
      let capturaUrl: string | null = null;
      if (registro.captura_url) {
        const { data } = await supabase.storage.from("capturas").createSignedUrl(registro.captura_url, 600);
        capturaUrl = data?.signedUrl ?? null;
      }
      const apps = (registro.apps_abiertas as string[] | null) ?? [];
      const alertas = [
        ...detectarCoincidencias(registro.url_activa, palabrasClave),
        ...apps.flatMap((app) => detectarCoincidencias(app, palabrasClave)),
      ];
      return {
        nombre_alumno: nombrePorSesion.get(registro.sesion_id) ?? "?",
        timestamp: registro.timestamp as string,
        url_activa: registro.url_activa,
        apps_abiertas: apps,
        captura_url: capturaUrl,
        alertas: Array.from(new Set(alertas)),
      };
    }),
  );

  return (
    <EquipoTimeline
      examenTitulo={examen.titulo}
      hostname={hostname}
      nombresDistintos={sesiones.map((s) => s.nombre_alumno)}
      entradas={entradas}
    />
  );
}
