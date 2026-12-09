import { getAdminClient } from "@/lib/supabase/admin";
import { isRateLimited } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const sesionId = typeof body?.sesion_id === "string" ? body.sesion_id : null;

  if (!sesionId) {
    return Response.json({ error: "Falta sesion_id" }, { status: 400 });
  }

  // Por sesion, no por IP: en un aula todos los alumnos suelen compartir la
  // misma IP publica del centro. Un ping por ciclo (10s) + algun margen.
  if (isRateLimited(`ping:${sesionId}`, 15, 60_000)) {
    return Response.json({ error: "Demasiadas peticiones" }, { status: 429 });
  }

  const supabase = getAdminClient();

  const { data: sesion, error: sesionError } = await supabase
    .from("sesiones_alumnos")
    .select("id, examenes(activo)")
    .eq("id", sesionId)
    .maybeSingle();

  if (sesionError || !sesion) {
    return Response.json({ error: "Sesion no encontrada" }, { status: 404 });
  }

  const examen = Array.isArray(sesion.examenes) ? sesion.examenes[0] : sesion.examenes;

  await supabase
    .from("sesiones_alumnos")
    .update({ ultima_conexion: new Date().toISOString() })
    .eq("id", sesionId);

  return Response.json({ activo: examen?.activo ?? false });
}
