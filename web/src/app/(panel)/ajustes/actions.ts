"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function anadirPalabraClave(formData: FormData) {
  const palabra = String(formData.get("palabra") ?? "").trim().toLowerCase();
  if (!palabra) return;

  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return;

  await supabase.from("palabras_clave_personalizadas").insert({
    profesor_id: userData.user.id,
    palabra,
  });

  revalidatePath("/ajustes");
}

export async function eliminarPalabraClave(id: string) {
  const supabase = await createClient();
  await supabase.from("palabras_clave_personalizadas").delete().eq("id", id);
  revalidatePath("/ajustes");
}
