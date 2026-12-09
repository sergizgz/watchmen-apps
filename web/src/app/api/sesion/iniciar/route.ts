import { getAdminClient } from "@/lib/supabase/admin";
import { clientIp, isRateLimited } from "@/lib/rate-limit";
import { PALABRAS_CLAVE_FIJAS } from "@/lib/palabras-clave";

export async function POST(request: Request) {
  if (isRateLimited(`sesion:${clientIp(request)}`, 60, 60_000)) {
    return Response.json({ error: "Demasiadas peticiones" }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const examenId = typeof body?.examen_id === "string" ? body.examen_id : null;
  const nombreAlumno = typeof body?.nombre_alumno === "string"
    ? body.nombre_alumno.trim().slice(0, 200)
    : null;
  const hostname = typeof body?.hostname === "string" ? body.hostname.slice(0, 200) : null;

  if (!examenId || !nombreAlumno) {
    return Response.json({ error: "Faltan datos" }, { status: 400 });
  }

  const supabase = getAdminClient();

  const { data: examen, error: examenError } = await supabase
    .from("examenes")
    .select("id, activo, profesor_id, intervalo_captura_segundos, permite_sin_conexion")
    .eq("id", examenId)
    .maybeSingle();

  if (examenError || !examen) {
    return Response.json({ error: "El examen no existe" }, { status: 404 });
  }
  if (!examen.activo) {
    return Response.json({ error: "Este examen ya ha finalizado" }, { status: 403 });
  }

  // Reutiliza la sesion si el alumno ya se habia conectado antes a este
  // examen (reconexion tras un cierre/fallo), en vez de crear una nueva fila.
  const { data: sesion, error: sesionError } = await supabase
    .from("sesiones_alumnos")
    .upsert(
      {
        examen_id: examenId,
        nombre_alumno: nombreAlumno,
        hostname,
        ultima_conexion: new Date().toISOString(),
        desconectado_en: null, // una reconexion anula cualquier desconexion previa
      },
      { onConflict: "examen_id,nombre_alumno" },
    )
    .select("id")
    .single();

  if (sesionError || !sesion) {
    return Response.json({ error: "No se pudo iniciar la sesion" }, { status: 500 });
  }

  const { data: personalizadas } = await supabase
    .from("palabras_clave_personalizadas")
    .select("palabra")
    .eq("profesor_id", examen.profesor_id);

  const palabrasClave = [
    ...PALABRAS_CLAVE_FIJAS,
    ...(personalizadas ?? []).map((fila) => fila.palabra),
  ];

  return Response.json({
    sesion_id: sesion.id,
    palabras_clave: palabrasClave,
    intervalo_captura_segundos: examen.intervalo_captura_segundos,
    permite_sin_conexion: examen.permite_sin_conexion,
  });
}
