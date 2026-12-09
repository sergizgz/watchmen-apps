import { getAdminClient } from "@/lib/supabase/admin";
import { isRateLimited } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const sesionId = typeof body?.sesion_id === "string" ? body.sesion_id : null;

  if (!sesionId) {
    return Response.json({ error: "Falta sesion_id" }, { status: 400 });
  }

  if (isRateLimited(`desconectar:${sesionId}`, 5, 60_000)) {
    return Response.json({ error: "Demasiadas peticiones" }, { status: 429 });
  }

  const supabase = getAdminClient();
  await supabase
    .from("sesiones_alumnos")
    .update({ desconectado_en: new Date().toISOString() })
    .eq("id", sesionId);

  return Response.json({ ok: true });
}
