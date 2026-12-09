import { getAdminClient } from "@/lib/supabase/admin";
import { borrarSesionesYCapturas } from "@/lib/examen-cleanup";
import { DIAS_VIDA_UTIL_EXAMEN } from "@/lib/examen-limites";

/** Invocado por el Vercel Schedule configurado en vercel.json (una vez al
 * dia). Borra sesiones/registros/capturas de cualquier examen con mas de
 * DIAS_VIDA_UTIL_EXAMEN dias desde su creacion, haya o no exportado ya el
 * profesor el PDF -- y lo marca como finalizado si no lo estaba, para que
 * deje de contar contra el limite de examenes activos. No borra la fila
 * "examenes" en si (igual que el boton manual "Eliminar datos": el profesor
 * sigue viendo que existio). Es idempotente: reejecutarlo sobre un examen ya
 * purgado simplemente no encuentra nada que borrar. */
export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  const supabase = getAdminClient();
  const limite = new Date(Date.now() - DIAS_VIDA_UTIL_EXAMEN * 24 * 60 * 60 * 1000).toISOString();

  const { data: examenesCaducados, error } = await supabase
    .from("examenes")
    .select("id")
    .lt("created_at", limite);

  if (error) {
    return Response.json({ error: "No se pudo consultar examenes caducados" }, { status: 500 });
  }

  for (const examen of examenesCaducados ?? []) {
    await borrarSesionesYCapturas(supabase, examen.id);
    await supabase.from("examenes").update({ activo: false }).eq("id", examen.id);
  }

  return Response.json({ examenes_purgados: examenesCaducados?.length ?? 0 });
}
