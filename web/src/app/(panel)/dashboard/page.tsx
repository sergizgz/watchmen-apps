import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { crearExamen, eliminarDatosExamen, finalizarExamen } from "./actions";
import { CopyCodeButton } from "./copy-code-button";
import { ConfirmSubmitButton } from "../confirm-submit-button";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: examenes } = await supabase
    .from("examenes")
    .select("id, titulo, codigo_acceso, activo, created_at, sesiones_alumnos(count)")
    .order("created_at", { ascending: false });

  return (
    <div className="space-y-8">
      <section className="rounded-lg border border-gray-200 bg-white p-5">
        <h2 className="mb-3 font-semibold text-gray-900">Crear nuevo examen</h2>
        <form action={crearExamen} className="flex gap-2">
          <input
            name="titulo"
            required
            placeholder="Título del examen (ej. Examen Redes 2º DAM)"
            className="flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Crear
          </button>
        </form>
      </section>

      <section className="space-y-4">
        {(examenes ?? []).length === 0 && (
          <p className="text-sm text-gray-500">Todavía no has creado ningún examen.</p>
        )}

        {(examenes ?? []).map((examen) => {
          const numAlumnos = Array.isArray(examen.sesiones_alumnos)
            ? examen.sesiones_alumnos[0]?.count ?? 0
            : 0;

          return (
            <div
              key={examen.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-gray-200 bg-white p-5"
            >
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-gray-900">{examen.titulo}</h3>
                  <span
                    className={
                      "rounded-full px-2 py-0.5 text-xs font-medium " +
                      (examen.activo ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600")
                    }
                  >
                    {examen.activo ? "Activo" : "Finalizado"}
                  </span>
                </div>
                <p className="text-sm text-gray-500">{numAlumnos} alumno(s) conectado(s)</p>
                <div className="mt-1">
                  <CopyCodeButton codigo={examen.codigo_acceso} />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  href={`/examen/${examen.id}`}
                  className="rounded-md border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Entrar a monitorizar
                </Link>

                {examen.activo && (
                  <form action={finalizarExamen.bind(null, examen.id)}>
                    <ConfirmSubmitButton
                      mensaje="¿Finalizar este examen? Los clientes de los alumnos se cerrarán."
                      className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-700 hover:bg-amber-100"
                    >
                      Finalizar examen
                    </ConfirmSubmitButton>
                  </form>
                )}

                <form action={eliminarDatosExamen.bind(null, examen.id)}>
                  <ConfirmSubmitButton
                    mensaje="¿Eliminar TODOS los datos de este examen (sesiones, registros y capturas)? Esta acción no se puede deshacer."
                    className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-100"
                  >
                    Eliminar datos
                  </ConfirmSubmitButton>
                </form>
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
