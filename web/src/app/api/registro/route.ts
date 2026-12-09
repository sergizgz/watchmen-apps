import { getAdminClient } from "@/lib/supabase/admin";
import { isRateLimited } from "@/lib/rate-limit";

// Una muestra = una captura de pantalla comprimida (1920px, calidad 50 JPEG).
// Con esto de sobra para el uso real, y 6 muestras por lote se quedan muy
// por debajo del limite de tamano de peticion de Vercel.
const MAX_CAPTURA_BASE64_CHARS = 500_000;
const MAX_APPS_ABIERTAS = 100;
const MAX_MUESTRAS_POR_LOTE = 6;

type MuestraNormalizada = {
  timestamp: string | null;
  url_activa: string | null;
  apps_abiertas: string[];
  captura_base64: string | null;
};

function normalizarMuestra(bruta: unknown): MuestraNormalizada {
  const m = (bruta ?? {}) as Record<string, unknown>;
  const timestamp =
    typeof m.timestamp === "string" && !Number.isNaN(Date.parse(m.timestamp)) ? m.timestamp : null;
  const urlActiva = typeof m.url_activa === "string" ? m.url_activa.slice(0, 2000) : null;
  const appsAbiertas = Array.isArray(m.apps_abiertas)
    ? m.apps_abiertas.slice(0, MAX_APPS_ABIERTAS).map((a: unknown) => String(a).slice(0, 300))
    : [];
  const capturaBase64 =
    typeof m.captura_base64 === "string" ? m.captura_base64.slice(0, MAX_CAPTURA_BASE64_CHARS) : null;

  return { timestamp, url_activa: urlActiva, apps_abiertas: appsAbiertas, captura_base64: capturaBase64 };
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const sesionId = typeof body?.sesion_id === "string" ? body.sesion_id : null;

  if (!sesionId) {
    return Response.json({ error: "Falta sesion_id" }, { status: 400 });
  }

  // Por sesion, no por IP: en un aula todos los alumnos suelen compartir la
  // misma IP publica del centro, y un limite por IP los bloquearia entre si.
  // Un lote por minuto + margen para reintentos.
  if (isRateLimited(`registro:${sesionId}`, 5, 60_000)) {
    return Response.json({ error: "Demasiadas peticiones" }, { status: 429 });
  }

  const muestrasBrutas = Array.isArray(body?.muestras) ? body.muestras.slice(0, MAX_MUESTRAS_POR_LOTE) : [];
  if (muestrasBrutas.length === 0) {
    return Response.json({ error: "Falta al menos una muestra" }, { status: 400 });
  }
  const muestras = muestrasBrutas.map(normalizarMuestra);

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

  const filas = [];
  for (const muestra of muestras) {
    let capturaPath: string | null = null;
    if (muestra.captura_base64) {
      const sello = muestra.timestamp ? Date.parse(muestra.timestamp) : Date.now();
      capturaPath = `${sesion.examen_id}/${sesion.id}/${sello}.jpg`;
      const bytes = Buffer.from(muestra.captura_base64, "base64");
      const { error: uploadError } = await supabase.storage
        .from("capturas")
        .upload(capturaPath, bytes, { contentType: "image/jpeg", upsert: false });
      if (uploadError) {
        capturaPath = null; // no bloquea el registro si falla la subida de la imagen
      }
    }

    filas.push({
      sesion_id: sesionId,
      ...(muestra.timestamp ? { timestamp: muestra.timestamp } : {}),
      url_activa: muestra.url_activa,
      apps_abiertas: muestra.apps_abiertas,
      captura_url: capturaPath,
    });
  }

  const { error: insertError } = await supabase.from("registros").insert(filas);

  if (insertError) {
    return Response.json({ error: "No se pudo guardar el lote" }, { status: 500 });
  }

  await supabase
    .from("sesiones_alumnos")
    .update({ ultima_conexion: new Date().toISOString() })
    .eq("id", sesionId);

  return Response.json({ activo: examen?.activo ?? false });
}
