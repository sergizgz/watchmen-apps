import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Cliente con la clave de servicio: ignora RLS por completo.
 * SOLO se usa dentro de las API routes que sirven al cliente Watchmen del
 * alumno (sin sesion de Supabase propia). Nunca importar desde codigo que
 * se ejecute en el navegador ni desde Server Components del panel del
 * profesor (esos usan server.ts, que respeta RLS).
 */
let _admin: SupabaseClient | null = null;

export function getAdminClient(): SupabaseClient {
  if (!_admin) {
    _admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { persistSession: false } },
    );
  }
  return _admin;
}
