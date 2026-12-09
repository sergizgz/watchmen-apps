import { getAdminClient } from "@/lib/supabase/admin";
import { clientIp, isRateLimited } from "@/lib/rate-limit";

export async function POST(request: Request) {
  if (isRateLimited(`validar:${clientIp(request)}`, 60, 60_000)) {
    return Response.json({ error: "Demasiadas peticiones" }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const codigoAcceso = typeof body?.codigo_acceso === "string" ? body.codigo_acceso.trim() : null;

  // Sensible a mayusculas/minusculas a proposito: los codigos solo se generan
  // en mayusculas, asi que escribirlo en minuscula ya no coincide con ninguno
  // real y cae en el mismo "no existe" de mas abajo.
  if (!codigoAcceso || !/^[A-Za-z0-9]{6}$/.test(codigoAcceso)) {
    return Response.json({ error: "Codigo de examen invalido" }, { status: 400 });
  }

  const supabase = getAdminClient();
  const { data: examen, error } = await supabase
    .from("examenes")
    .select("id, activo")
    .eq("codigo_acceso", codigoAcceso)
    .maybeSingle();

  if (error) {
    return Response.json({ error: "Error interno" }, { status: 500 });
  }
  if (!examen) {
    return Response.json({ error: "No existe ningun examen con ese codigo" }, { status: 404 });
  }
  if (!examen.activo) {
    return Response.json({ error: "Este examen ya ha finalizado" }, { status: 403 });
  }

  return Response.json({ examen_id: examen.id });
}
