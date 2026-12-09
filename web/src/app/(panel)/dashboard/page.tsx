import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import {
  actualizarIntervaloCaptura,
  actualizarPermiteSinConexion,
  crearExamen,
  eliminarDatosExamen,
  eliminarExamen,
  finalizarExamen,
} from "./actions";
import { CopyCodeButton } from "./copy-code-button";
import { ConfirmSubmitButton } from "../confirm-submit-button";
import { IntervaloCapturaSelect } from "./intervalo-captura-select";
import { PermiteSinConexionToggle } from "./permite-sin-conexion-toggle";
import { DIAS_VIDA_UTIL_EXAMEN, MAXIMO_EXAMENES_ACTIVOS } from "@/lib/examen-limites";

// Cuota gratuita de Supabase Storage. El bucket "capturas" es compartido por
// todos los profesores del centro, asi que este aviso no es solo "mis datos",
// es el consumo de todo el mundo contra el mismo limite.
const LIMITE_STORAGE_BYTES = 1024 ** 3; // 1 GB

function formatearBytes(bytes: number): string {
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(0)} MB`;
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
}

function textoCaducidad(createdAt: string): { texto: string; urgente: boolean } {
  const vencePor = new Date(createdAt).getTime() + DIAS_VIDA_UTIL_EXAMEN * 24 * 60 * 60 * 1000;
  const horasRestantes = (vencePor - Date.now()) / (1000 * 60 * 60);

  if (horasRestantes <= 0) {
    return { texto: "Caducado: se borrará en breve", urgente: true };
  }
  if (horasRestantes < 24) {
    return { texto: `Caduca en ${Math.ceil(horasRestantes)}h — exporta el PDF ya`, urgente: true };
  }
  return { texto: `Caduca en ${Math.ceil(horasRestantes / 24)} día(s)`, urgente: horasRestantes < 48 };
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error: errorParam } = await searchParams;
  const supabase = await createClient();
  const { data: examenes } = await supabase
    .from("examenes")
    .select(
      "id, titulo, codigo_acceso, activo, created_at, intervalo_captura_segundos, permite_sin_conexion, sesiones_alumnos(hostname)",
    )
    .order("created_at", { ascending: false });

  const { data: bytesUsados } = await supabase.rpc("almacenamiento_capturas");
  const bytes = bytesUsados ?? 0;
  const porcentaje = Math.min(100, (bytes / LIMITE_STORAGE_BYTES) * 100);

  const numExamenesActivos = (examenes ?? []).filter((e) => e.activo).length;
  const limiteAlcanzado = numExamenesActivos >= MAXIMO_EXAMENES_ACTIVOS;

  return (
    <div className="space-y-8">
      {errorParam === "limite_examenes" && (
        <div className="rounded-md bg-blood-strong/15 p-3 text-sm text-blood-strong">
          Ya tienes {MAXIMO_EXAMENES_ACTIVOS} exámenes activos, el máximo permitido a la vez. Finaliza o
          elimina uno para poder crear otro.
        </div>
      )}
      <section className="rounded-lg border border-border-subtle bg-surface p-5">
        <div className="mb-1 flex items-center justify-between text-sm">
          <span className="text-foreground-muted">
            Almacenamiento de capturas (compartido entre todos los profesores)
          </span>
          <span className="font-medium text-foreground">
            {formatearBytes(bytes)} de 1 GB ({porcentaje.toFixed(1)}%)
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-surface-raised">
          <div
            className={
              "h-full rounded-full " + (porcentaje > 85 ? "bg-blood-strong" : porcentaje > 60 ? "bg-accent" : "bg-accent/60")
            }
            style={{ width: `${porcentaje}%` }}
          />
        </div>
      </section>

      <section className="rounded-lg border border-border-subtle bg-surface p-5">
        <h2 className="mb-3 font-display text-lg uppercase tracking-wide text-foreground">
          Crear nuevo examen
        </h2>
        {limiteAlcanzado ? (
          <p className="text-sm text-foreground-muted">
            Ya tienes {MAXIMO_EXAMENES_ACTIVOS} exámenes activos (el máximo a la vez). Finaliza o elimina uno
            para poder crear otro.
          </p>
        ) : (
          <form action={crearExamen} className="flex flex-wrap items-center gap-2">
            <input
              name="titulo"
              required
              placeholder="Título del examen (ej. Examen Redes 2º DAM)"
              className="flex-1 rounded-md border border-border-subtle bg-surface-raised px-3 py-2 text-sm text-foreground placeholder:text-foreground-muted/60 focus:border-accent focus:outline-none"
            />
            <select
              name="intervalo_captura_segundos"
              defaultValue={60}
              className="rounded-md border border-border-subtle bg-surface-raised px-2 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
            >
              <option value={30}>Foto cada 30s</option>
              <option value={60}>Foto cada 1 min</option>
              <option value={120}>Foto cada 2 min</option>
            </select>
            <label className="flex items-center gap-1.5 text-sm text-foreground-muted">
              <input type="checkbox" name="permite_sin_conexion" className="h-3.5 w-3.5 accent-accent" />
              Permitir sin conexión
            </label>
            <button
              type="submit"
              className="rounded-md bg-accent px-4 py-2 text-sm font-semibold text-[#0b0b0c] hover:bg-accent-strong"
            >
              Crear
            </button>
          </form>
        )}
        <p className="mt-2 text-xs text-foreground-muted">
          Cada examen se borra automáticamente a los {DIAS_VIDA_UTIL_EXAMEN} días de crearse — exporta el PDF
          antes de que caduque.
        </p>
      </section>

      <section className="space-y-4">
        {(examenes ?? []).length === 0 && (
          <p className="text-sm text-foreground-muted">Todavía no has creado ningún examen.</p>
        )}

        {(examenes ?? []).map((examen) => {
          const sesiones = Array.isArray(examen.sesiones_alumnos) ? examen.sesiones_alumnos : [];
          const numAlumnos = sesiones.length;
          const hostnamesVistos = new Set<string>();
          let numEquipos = 0;
          for (const sesion of sesiones) {
            if (sesion.hostname) {
              if (hostnamesVistos.has(sesion.hostname)) continue;
              hostnamesVistos.add(sesion.hostname);
            }
            numEquipos += 1; // sin hostname (no deberia pasar): cuenta como su propio equipo
          }

          const caducidad = textoCaducidad(examen.created_at);

          return (
            <div
              key={examen.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border-subtle bg-surface p-5"
            >
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-display text-lg text-foreground">{examen.titulo}</h3>
                  <span
                    className={
                      "rounded-full px-2 py-0.5 text-xs font-medium " +
                      (examen.activo
                        ? "bg-accent/15 text-accent"
                        : "bg-foreground-muted/15 text-foreground-muted")
                    }
                  >
                    {examen.activo ? "Activo" : "Finalizado"}
                  </span>
                  <span
                    className={
                      "rounded-full px-2 py-0.5 text-xs font-medium " +
                      (caducidad.urgente ? "bg-blood-strong/15 text-blood-strong" : "bg-foreground-muted/15 text-foreground-muted")
                    }
                  >
                    {caducidad.texto}
                  </span>
                </div>
                <p className="text-sm text-foreground-muted">
                  {numEquipos} equipo(s) conectado(s) · {numAlumnos} alumno(s)
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <CopyCodeButton codigo={examen.codigo_acceso} />
                  <form action={actualizarIntervaloCaptura.bind(null, examen.id)}>
                    <IntervaloCapturaSelect valorInicial={examen.intervalo_captura_segundos} />
                  </form>
                  <form action={actualizarPermiteSinConexion.bind(null, examen.id)}>
                    <PermiteSinConexionToggle valorInicial={examen.permite_sin_conexion} />
                  </form>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  href={`/examen/${examen.id}`}
                  className="rounded-md border border-border-subtle px-3 py-2 text-sm font-medium text-foreground hover:border-accent hover:text-accent"
                >
                  Entrar a monitorizar
                </Link>

                {examen.activo && (
                  <form action={finalizarExamen.bind(null, examen.id)}>
                    <ConfirmSubmitButton
                      mensaje="¿Finalizar este examen? Los clientes de los alumnos se cerrarán."
                      className="rounded-md border border-accent/40 bg-accent/10 px-3 py-2 text-sm font-medium text-accent hover:bg-accent/20"
                    >
                      Finalizar examen
                    </ConfirmSubmitButton>
                  </form>
                )}

                <form action={eliminarDatosExamen.bind(null, examen.id)}>
                  <ConfirmSubmitButton
                    mensaje="¿Eliminar TODOS los datos de este examen (sesiones, registros y capturas)? Esta acción no se puede deshacer. El examen seguirá apareciendo en la lista."
                    className="rounded-md border border-blood-strong/40 bg-blood-strong/10 px-3 py-2 text-sm font-medium text-blood-strong hover:bg-blood-strong/20"
                  >
                    Eliminar datos
                  </ConfirmSubmitButton>
                </form>

                <form action={eliminarExamen.bind(null, examen.id)}>
                  <ConfirmSubmitButton
                    mensaje="¿Eliminar este examen por completo (datos y la propia tarjeta)? Esta acción no se puede deshacer."
                    className="rounded-md border border-blood-strong/60 bg-blood-strong/20 px-3 py-2 text-sm font-medium text-blood-strong hover:bg-blood-strong/30"
                  >
                    Eliminar examen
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
