import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PALABRAS_CLAVE_FIJAS, detectarCoincidencias } from "@/lib/palabras-clave";
import { Timeline, type EntradaTimeline } from "./timeline";

export default async function AlumnoPage({
  params,
}: {
  params: Promise<{ id: string; sesionId: string }>;
}) {
  const { id: examenId, sesionId } = await params;
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();

  const { data: sesion } = await supabase
    .from("sesiones_alumnos")
    .select("id, nombre_alumno, hostname, desconectado_en")
    .eq("id", sesionId)
    .eq("examen_id", examenId)
    .maybeSingle();

  if (!sesion) notFound();

  const { data: examen } = await supabase.from("examenes").select("titulo").eq("id", examenId).maybeSingle();
  const examenTitulo = examen?.titulo;

  const { data: registros } = await supabase
    .from("registros")
    .select("timestamp, url_activa, apps_abiertas, captura_url")
    .eq("sesion_id", sesionId)
    .order("timestamp", { ascending: true });

  const { data: palabrasPersonalizadas } = await supabase
    .from("palabras_clave_personalizadas")
    .select("palabra")
    .eq("profesor_id", userData.user!.id);

  const palabrasClave = [
    ...PALABRAS_CLAVE_FIJAS,
    ...(palabrasPersonalizadas ?? []).map((p) => p.palabra),
  ];

  const entradas: EntradaTimeline[] = await Promise.all(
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
        timestamp: registro.timestamp as string,
        url_activa: registro.url_activa,
        apps_abiertas: apps,
        captura_url: capturaUrl,
        alertas: Array.from(new Set(alertas)),
      };
    }),
  );

  const appsDistintas = Array.from(new Set(entradas.flatMap((e) => e.apps_abiertas))).sort();
  const alertasTotales = Array.from(new Set(entradas.flatMap((e) => e.alertas)));

  return (
    <Timeline
      examenTitulo={examenTitulo ?? ""}
      nombreAlumno={sesion.nombre_alumno}
      hostname={sesion.hostname}
      desconectadoEn={sesion.desconectado_en}
      appsDistintas={appsDistintas}
      alertasTotales={alertasTotales}
      entradas={entradas}
    />
  );
}
