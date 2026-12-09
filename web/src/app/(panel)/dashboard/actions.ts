"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const ALFABETO_CODIGO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sin 0/O/1/I para evitar confusiones al dictarlo en clase

function generarCodigoAcceso(): string {
  let codigo = "";
  for (let i = 0; i < 6; i++) {
    codigo += ALFABETO_CODIGO[Math.floor(Math.random() * ALFABETO_CODIGO.length)];
  }
  return codigo;
}

export async function crearExamen(formData: FormData) {
  const titulo = String(formData.get("titulo") ?? "").trim();
  if (!titulo) return;

  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) redirect("/login");

  // Reintenta si el codigo generado ya existe (es unique), muy improbable
  // pero con 33^6 combinaciones no hay que descartarlo a la larga.
  for (let intento = 0; intento < 5; intento++) {
    const { error } = await supabase.from("examenes").insert({
      profesor_id: userData.user!.id,
      titulo,
      codigo_acceso: generarCodigoAcceso(),
    });
    if (!error) break;
    if (error.code !== "23505") break; // distinto de "codigo duplicado": no insistir
  }

  revalidatePath("/dashboard");
}

export async function finalizarExamen(examenId: string) {
  const supabase = await createClient();
  await supabase.from("examenes").update({ activo: false }).eq("id", examenId);
  revalidatePath("/dashboard");
}

async function borrarSesionesYCapturas(
  supabase: Awaited<ReturnType<typeof createClient>>,
  examenId: string,
): Promise<void> {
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

export async function eliminarDatosExamen(examenId: string) {
  const supabase = await createClient();
  await borrarSesionesYCapturas(supabase, examenId);
  await supabase.from("examenes").update({ activo: false }).eq("id", examenId);

  revalidatePath("/dashboard");
}

/** A diferencia de eliminarDatosExamen, esta tambien hace desaparecer la
 * tarjeta del examen de la lista (borra la fila de "examenes" entera). */
export async function eliminarExamen(examenId: string) {
  const supabase = await createClient();
  await borrarSesionesYCapturas(supabase, examenId);
  await supabase.from("examenes").delete().eq("id", examenId);

  revalidatePath("/dashboard");
}
