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
      <h1 className="font-display text-xl uppercase tracking-wide text-foreground">Ajustes</h1>

      <section className="rounded-lg border border-border-subtle bg-surface p-5">
        <h2 className="mb-2 font-semibold text-foreground">Palabras clave fijas</h2>
        <p className="mb-3 text-sm text-foreground-muted">
          Se vigilan en todos tus exámenes automáticamente, no se pueden quitar.
        </p>
        <div className="flex flex-wrap gap-2">
          {PALABRAS_CLAVE_FIJAS.map((palabra) => (
            <span key={palabra} className="rounded-full bg-surface-raised px-3 py-1 text-sm text-foreground-muted">
              {palabra}
            </span>
          ))}
        </div>
      </section>

      <section className="rounded-lg border border-border-subtle bg-surface p-5">
        <h2 className="mb-2 font-semibold text-foreground">Tus palabras clave adicionales</h2>
        <p className="mb-3 text-sm text-foreground-muted">
          Se aplican a todos los exámenes que crees a partir de ahora.
        </p>

        <form action={anadirPalabraClave} className="mb-4 flex gap-2">
          <input
            name="palabra"
            required
            placeholder="Añadir palabra clave..."
            className="flex-1 rounded-md border border-border-subtle bg-surface-raised px-3 py-2 text-sm text-foreground placeholder:text-foreground-muted/60 focus:border-accent focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-md bg-accent px-4 py-2 text-sm font-semibold text-[#0b0b0c] hover:bg-accent-strong"
          >
            Añadir
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {(palabras ?? []).length === 0 && (
            <p className="text-sm text-foreground-muted/60">Todavía no has añadido ninguna.</p>
          )}
          {(palabras ?? []).map((p) => (
            <form key={p.id} action={eliminarPalabraClave.bind(null, p.id)}>
              <button
                type="submit"
                className="flex items-center gap-1 rounded-full bg-accent/10 px-3 py-1 text-sm text-accent hover:bg-accent/20"
                title="Quitar"
              >
                {p.palabra} <span className="text-accent/60">×</span>
              </button>
            </form>
          ))}
        </div>
      </section>
    </div>
  );
}
