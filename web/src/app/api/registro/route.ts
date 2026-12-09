import { getAdminClient } from "@/lib/supabase/admin";
import { isRateLimited } from "@/lib/rate-limit";

const MAX_CAPTURA_BASE64_CHARS = 3 * 1024 * 1024; // ~2.2MB de imagen decodificada
const MAX_APPS_ABIERTAS = 100;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const sesionId = typeof body?.sesion_id === "string" ? body.sesion_id : null;

  if (!sesionId) {
    return Response.json({ error: "Falta sesion_id" }, { status: 400 });
  }

  // Por sesion, no por IP: en un aula todos los alumnos suelen compartir la
  // misma IP publica del centro, y un limite por IP los bloquearia entre si.
  if (isRateLimited(`registro:${sesionId}`, 12, 60_000)) {
    return Response.json({ error: "Demasiadas peticiones" }, { status: 429 });
  }

  const urlActiva = typeof body?.url_activa === "string" ? body.url_activa.slice(0, 2000) : null;
  const appsAbiertas = Array.isArray(body?.apps_abiertas)
    ? body.apps_abiertas.slice(0, MAX_APPS_ABIERTAS).map((a: unknown) => String(a).slice(0, 300))
    : [];
  const capturaBase64 = typeof body?.captura_base64 === "string"
    ? body.captura_base64.slice(0, MAX_CAPTURA_BASE64_CHARS)
    : null;

  const supabase = getAdminClient();

  const { data: sesion, error: sesionError } = await supabase
    .from("sesiones_alumnos")
    .select("id, examen_id, examenes(activo)")
    .eq("id", sesionId)
    .maybeSingle();

  if (sesionError || !sesion) {
    return Response.json({ error: "Sesion no encontrada" }, { status: 404 });
  }

  const examen = Array.isArray(sesion.examenes) ? sesion.examenes[0] : sesion.examenes;

  let capturaPath: string | null = null;
  if (capturaBase64) {
    const timestamp = Date.now();
    capturaPath = `${sesion.examen_id}/${sesion.id}/${timestamp}.jpg`;
    const bytes = Buffer.from(capturaBase64, "base64");
    const { error: uploadError } = await supabase.storage
      .from("capturas")
      .upload(capturaPath, bytes, { contentType: "image/jpeg", upsert: false });
    if (uploadError) {
      capturaPath = null; // no bloquea el registro si falla la subida de la imagen
    }
  }

  const { error: insertError } = await supabase.from("registros").insert({
    sesion_id: sesionId,
    url_activa: urlActiva,
    apps_abiertas: appsAbiertas,
    captura_url: capturaPath,
  });

  if (insertError) {
    return Response.json({ error: "No se pudo guardar el registro" }, { status: 500 });
  }

  await supabase
    .from("sesiones_alumnos")
    .update({ ultima_conexion: new Date().toISOString() })
    .eq("id", sesionId);

  return Response.json({ activo: examen?.activo ?? false });
}
