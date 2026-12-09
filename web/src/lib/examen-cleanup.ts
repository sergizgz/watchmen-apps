import type { SupabaseClient } from "@supabase/supabase-js";

/** Borra sesiones, registros (via cascade) y capturas en Storage de un
 * examen, sin tocar la fila de "examenes" en si. Compartido entre la accion
 * manual "Eliminar datos" del profesor y el borrado automatico por
 * caducidad (ver /api/cron/purgar-examenes-caducados). */
export async function borrarSesionesYCapturas(supabase: SupabaseClient, examenId: string): Promise<void> {
  const { data: sesiones } = await supabase
    .from("sesiones_alumnos")
    .select("id")
    .eq("examen_id", examenId);

  for (const sesion of sesiones ?? []) {
    const { data: archivos } = await supabase.storage.from("capturas").list(`${examenId}/${sesion.id}`);
    if (archivos && archivos.length > 0) {
      const rutas = archivos.map((archivo) => `${examenId}/${sesion.id}/${archivo.name}`);
      await supabase.storage.from("capturas").remove(rutas);
    }
  }

  // El ON DELETE CASCADE de registros.sesion_id limpia los registros.
  await supabase.from("sesiones_alumnos").delete().eq("examen_id", examenId);
}
