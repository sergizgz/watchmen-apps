import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PALABRAS_CLAVE_FIJAS } from "@/lib/palabras-clave";
import { LiveGrid, type SesionInicial } from "./live-grid";
import { ExportarInformesButton } from "./exportar-informes-button";

export default async function ExamenPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: userData } = await supabase.auth.getUser();

  const { data: examen } = await supabase
    .from("examenes")
    .select("id, titulo, codigo_acceso, activo")
    .eq("id", id)
    .maybeSingle();

  if (!examen) notFound();

  const { data: sesiones } = await supabase
    .from("sesiones_alumnos")
    .select("id, nombre_alumno, hostname, ultima_conexion, desconectado_en")
    .eq("examen_id", id)
    .order("nombre_alumno", { ascending: true });

  const sesionesIniciales: SesionInicial[] = await Promise.all(
    (sesiones ?? []).map(async (sesion) => {
      const { data: registrosRecientes } = await supabase
        .from("registros")
        .select("url_activa, apps_abiertas, captura_url, timestamp")
        .eq("sesion_id", sesion.id)
        .order("timestamp", { ascending: false })
        .limit(20);

      const ultimo = registrosRecientes?.[0];
      const ultimaCaptura = registrosRecientes?.find((r) => r.captura_url);

      return {
        sesion_id: sesion.id,
        nombre_alumno: sesion.nombre_alumno,
        hostname: sesion.hostname,
        ultima_conexion: sesion.ultima_conexion,
        desconectado_en: sesion.desconectado_en,
        ultima_url: ultimo?.url_activa ?? null,
        ultimas_apps: (ultimo?.apps_abiertas as string[] | null) ?? [],
        ultima_captura_url: ultimaCaptura?.captura_url ?? null,
      };
    }),
  );

  const { data: palabrasPersonalizadas } = await supabase
    .from("palabras_clave_personalizadas")
    .select("palabra")
    .eq("profesor_id", userData.user!.id);

  const palabrasClave = [
    ...PALABRAS_CLAVE_FIJAS,
    ...(palabrasPersonalizadas ?? []).map((p) => p.palabra),
  ];

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl uppercase tracking-wide text-foreground">{examen.titulo}</h1>
          <p className="text-sm text-foreground-muted">
            Código: <span className="font-mono font-semibold text-accent">{examen.codigo_acceso}</span>
            {" · "}
            {examen.activo ? "Activo" : "Finalizado"}
          </p>
        </div>
        <ExportarInformesButton examenId={examen.id} examenTitulo={examen.titulo} />
      </div>

      <LiveGrid examenId={examen.id} sesionesIniciales={sesionesIniciales} palabrasClave={palabrasClave} />
    </div>
  );
}
