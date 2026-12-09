"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { detectarCoincidencias } from "@/lib/palabras-clave";

export type SesionInicial = {
  sesion_id: string;
  nombre_alumno: string;
  hostname: string | null;
  ultima_conexion: string;
  desconectado_en: string | null;
  ultima_url: string | null;
  ultimas_apps: string[];
  ultima_captura_url: string | null;
};

type EstadoSesion = Omit<SesionInicial, "sesion_id">;

const UMBRAL_DESCONEXION_MS = 25_000; // ~2.5x el intervalo de captura (10s)

function formatearHora(timestamp: string) {
  return new Date(timestamp).toLocaleTimeString("es-ES", {
    timeZone: "Europe/Madrid",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function LiveGrid({
  examenId,
  sesionesIniciales,
  palabrasClave,
}: {
  examenId: string;
  sesionesIniciales: SesionInicial[];
  palabrasClave: string[];
}) {
  const supabase = useMemo(() => createClient(), []);
  const [sesiones, setSesiones] = useState<Map<string, EstadoSesion>>(
    () => new Map(sesionesIniciales.map(({ sesion_id, ...resto }) => [sesion_id, resto])),
  );
  const [urlsFirmadas, setUrlsFirmadas] = useState<Map<string, string>>(new Map());
  const [ahora, setAhora] = useState(() => Date.now());

  useEffect(() => {
    const intervalo = setInterval(() => setAhora(Date.now()), 5000);
    return () => clearInterval(intervalo);
  }, []);

  useEffect(() => {
    const canal = supabase
      .channel(`live-${examenId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "sesiones_alumnos", filter: `examen_id=eq.${examenId}` },
        (payload) => {
          const fila = payload.new as {
            id: string;
            nombre_alumno: string;
            hostname: string | null;
            ultima_conexion: string;
            desconectado_en: string | null;
          };
          setSesiones((anterior) => {
            const copia = new Map(anterior);
            const existente = copia.get(fila.id);
            copia.set(fila.id, {
              nombre_alumno: fila.nombre_alumno,
              hostname: fila.hostname,
              ultima_conexion: fila.ultima_conexion,
              desconectado_en: fila.desconectado_en,
              ultima_url: existente?.ultima_url ?? null,
              ultimas_apps: existente?.ultimas_apps ?? [],
              ultima_captura_url: existente?.ultima_captura_url ?? null,
            });
            return copia;
          });
        },
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "registros" },
        (payload) => {
          const fila = payload.new as {
            sesion_id: string;
            url_activa: string | null;
            apps_abiertas: string[] | null;
            captura_url: string | null;
          };
          setSesiones((anterior) => {
            if (!anterior.has(fila.sesion_id)) return anterior; // no es de este examen
            const copia = new Map(anterior);
            const existente = copia.get(fila.sesion_id)!;
            copia.set(fila.sesion_id, {
              ...existente,
              ultima_url: fila.url_activa ?? existente.ultima_url,
              ultimas_apps: fila.apps_abiertas ?? existente.ultimas_apps,
              ultima_captura_url: fila.captura_url ?? existente.ultima_captura_url,
            });
            return copia;
          });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(canal);
    };
  }, [supabase, examenId]);

  // Genera/renueva las URLs firmadas de las miniaturas cuando cambia la ruta.
  useEffect(() => {
    const rutasPendientes = Array.from(sesiones.values())
      .map((s) => s.ultima_captura_url)
      .filter((ruta): ruta is string => !!ruta && !urlsFirmadas.has(ruta));

    if (rutasPendientes.length === 0) return;

    (async () => {
      const nuevas = new Map(urlsFirmadas);
      for (const ruta of rutasPendientes) {
        const { data } = await supabase.storage.from("capturas").createSignedUrl(ruta, 300);
        if (data?.signedUrl) nuevas.set(ruta, data.signedUrl);
      }
      setUrlsFirmadas(nuevas);
    })();
  }, [sesiones, supabase, urlsFirmadas]);

  const listaOrdenada = Array.from(sesiones.entries()).sort((a, b) =>
    a[1].nombre_alumno.localeCompare(b[1].nombre_alumno),
  );

  // Agrupa por hostname: varias sesiones en el mismo equipo normalmente
  // significan que el alumno se desconecto y volvio a entrar escribiendo su
  // nombre de forma distinta, en vez de reconectar sobre la misma sesion.
  const porHostname = new Map<string, Array<[string, EstadoSesion]>>();
  const sinEquipo: Array<[string, EstadoSesion]> = [];
  for (const entrada of listaOrdenada) {
    const hostname = entrada[1].hostname;
    if (!hostname) {
      sinEquipo.push(entrada);
      continue;
    }
    const lista = porHostname.get(hostname) ?? [];
    lista.push(entrada);
    porHostname.set(hostname, lista);
  }

  const gruposMultiples: Array<[string, Array<[string, EstadoSesion]>]> = [];
  const individuales: Array<[string, EstadoSesion]> = [...sinEquipo];
  for (const [hostname, lista] of porHostname) {
    if (lista.length > 1) {
      gruposMultiples.push([hostname, lista.sort((a, b) => a[1].ultima_conexion.localeCompare(b[1].ultima_conexion))]);
    } else {
      individuales.push(lista[0]);
    }
  }

  if (listaOrdenada.length === 0) {
    return <p className="text-sm text-foreground-muted">Todavía no se ha conectado ningún alumno.</p>;
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {gruposMultiples.map(([hostname, lista]) => {
        const conectado = lista.some(
          ([, s]) => ahora - new Date(s.ultima_conexion).getTime() < UMBRAL_DESCONEXION_MS,
        );
        const sospechoso = lista.some(([, s]) => {
          const coincidenciasUrl = detectarCoincidencias(s.ultima_url, palabrasClave);
          const coincidenciasApps = s.ultimas_apps.flatMap((app) => detectarCoincidencias(app, palabrasClave));
          return coincidenciasUrl.length > 0 || coincidenciasApps.length > 0;
        });
        const masReciente = [...lista].sort((a, b) =>
          b[1].ultima_conexion.localeCompare(a[1].ultima_conexion),
        )[0][1];
        const urlMiniatura = masReciente.ultima_captura_url
          ? urlsFirmadas.get(masReciente.ultima_captura_url)
          : null;

        return (
          <div
            key={hostname}
            className="overflow-hidden rounded-lg border-2 border-accent/40 bg-surface"
          >
            <div className="flex h-32 items-center justify-center bg-surface-raised">
              {urlMiniatura ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={urlMiniatura} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="text-xs text-foreground-muted/60">Sin captura todavía</span>
              )}
            </div>
            <div className="p-3">
              <div className="flex items-center gap-2">
                <span className={"h-2.5 w-2.5 rounded-full " + (conectado ? "bg-green-500" : "bg-blood-strong")} />
                <span className="font-medium text-foreground">Equipo: {hostname}</span>
                {sospechoso && (
                  <span className="rounded-full bg-blood-strong/15 px-2 py-0.5 text-xs font-medium text-blood-strong">
                    Alerta
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs font-medium text-accent">
                ⚠ {lista.length} conexiones distintas — probable desconexión/reconexión
              </p>
              <ul className="mt-2 space-y-1">
                {lista.map(([sesionId, s]) => {
                  const estaConectado = ahora - new Date(s.ultima_conexion).getTime() < UMBRAL_DESCONEXION_MS;
                  const estado = estaConectado
                    ? "conectado"
                    : s.desconectado_en
                      ? `cerrado a las ${formatearHora(s.desconectado_en)}`
                      : `últ. vez ${formatearHora(s.ultima_conexion)}`;
                  return (
                    <li key={sesionId} className="flex items-center justify-between gap-2 text-xs">
                      <Link
                        href={`/examen/${examenId}/alumno/${sesionId}`}
                        className="truncate text-foreground hover:text-accent"
                      >
                        {s.nombre_alumno}
                      </Link>
                      <span className="shrink-0 text-foreground-muted">{estado}</span>
                    </li>
                  );
                })}
              </ul>
              <Link
                href={`/examen/${examenId}/equipo/${encodeURIComponent(hostname)}`}
                className="mt-2 inline-block text-xs text-accent hover:underline"
              >
                Ver línea de tiempo combinada de este equipo →
              </Link>
            </div>
          </div>
        );
      })}

      {individuales.map(([sesionId, sesion]) => {
        const conectado = ahora - new Date(sesion.ultima_conexion).getTime() < UMBRAL_DESCONEXION_MS;
        const coincidenciasUrl = detectarCoincidencias(sesion.ultima_url, palabrasClave);
        const coincidenciasApps = sesion.ultimas_apps.flatMap((app) =>
          detectarCoincidencias(app, palabrasClave),
        );
        const sospechoso = coincidenciasUrl.length > 0 || coincidenciasApps.length > 0;
        const urlMiniatura = sesion.ultima_captura_url ? urlsFirmadas.get(sesion.ultima_captura_url) : null;

        return (
          <Link
            key={sesionId}
            href={`/examen/${examenId}/alumno/${sesionId}`}
            className="block overflow-hidden rounded-lg border border-border-subtle bg-surface hover:border-accent"
          >
            <div className="flex h-32 items-center justify-center bg-surface-raised">
              {urlMiniatura ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={urlMiniatura} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="text-xs text-foreground-muted/60">Sin captura todavía</span>
              )}
            </div>
            <div className="p-3">
              <div className="flex items-center gap-2">
                <span className={"h-2.5 w-2.5 rounded-full " + (conectado ? "bg-green-500" : "bg-blood-strong")} />
                <span className="font-medium text-foreground">{sesion.nombre_alumno}</span>
                {sospechoso && (
                  <span className="rounded-full bg-blood-strong/15 px-2 py-0.5 text-xs font-medium text-blood-strong">
                    Alerta
                  </span>
                )}
              </div>
              {sesion.hostname && (
                <p className="mt-0.5 truncate text-[11px] text-foreground-muted/70">Equipo: {sesion.hostname}</p>
              )}
              <p className="mt-1 truncate text-xs text-foreground-muted">{sesion.ultima_url ?? "Sin URL registrada"}</p>
              {!conectado && sesion.desconectado_en && (
                <p className="mt-1 text-xs font-medium text-blood-strong">
                  Cerrado manualmente a las {formatearHora(sesion.desconectado_en)}
                </p>
              )}
            </div>
          </Link>
        );
      })}
    </div>
  );
}
