import { createClient } from "@/lib/supabase/server";
import { PALABRAS_CLAVE_FIJAS } from "@/lib/palabras-clave";
import { anadirPalabraClave, eliminarPalabraClave } from "./actions";

export default async function AjustesPage() {
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();

  const { data: palabras } = await supabase
    .from("palabras_clave_personalizadas")
    .select("id, palabra")
    .eq("profesor_id", userData.user!.id)
    .order("palabra", { ascending: true });

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-gray-900">Ajustes</h1>

      <section className="rounded-lg border border-gray-200 bg-white p-5">
        <h2 className="mb-2 font-semibold text-gray-900">Palabras clave fijas</h2>
        <p className="mb-3 text-sm text-gray-500">
          Se vigilan en todos tus exámenes automáticamente, no se pueden quitar.
        </p>
        <div className="flex flex-wrap gap-2">
          {PALABRAS_CLAVE_FIJAS.map((palabra) => (
            <span key={palabra} className="rounded-full bg-gray-100 px-3 py-1 text-sm text-gray-700">
              {palabra}
            </span>
          ))}
        </div>
      </section>

      <section className="rounded-lg border border-gray-200 bg-white p-5">
        <h2 className="mb-2 font-semibold text-gray-900">Tus palabras clave adicionales</h2>
        <p className="mb-3 text-sm text-gray-500">
          Se aplican a todos los exámenes que crees a partir de ahora.
        </p>

        <form action={anadirPalabraClave} className="mb-4 flex gap-2">
          <input
            name="palabra"
            required
            placeholder="Añadir palabra clave..."
            className="flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Añadir
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {(palabras ?? []).length === 0 && (
            <p className="text-sm text-gray-400">Todavía no has añadido ninguna.</p>
          )}
          {(palabras ?? []).map((p) => (
            <form key={p.id} action={eliminarPalabraClave.bind(null, p.id)}>
              <button
                type="submit"
                className="flex items-center gap-1 rounded-full bg-blue-50 px-3 py-1 text-sm text-blue-700 hover:bg-blue-100"
                title="Quitar"
              >
                {p.palabra} <span className="text-blue-400">×</span>
              </button>
            </form>
          ))}
        </div>
      </section>
    </div>
  );
}
