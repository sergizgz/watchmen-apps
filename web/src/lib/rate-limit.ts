import "server-only";

/**
 * Limitador de tasa en memoria, best-effort: suficiente para una API que
 * sirve a una o dos aulas (20-30 alumnos) y que no tiene otra barrera de
 * autenticacion delante. No es exacto entre instancias de funcion distintas,
 * pero con Fluid Compute reutilizando instancias cubre el caso real.
 */
const hits = new Map<string, number[]>();

export function isRateLimited(key: string, maxHits: number, windowMs: number): boolean {
  const now = Date.now();
  const timestamps = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  timestamps.push(now);
  hits.set(key, timestamps);
  return timestamps.length > maxHits;
}

export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "desconocida";
}
