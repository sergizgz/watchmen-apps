import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { logout } from "@/app/login/actions";
import { WatchmenBadge } from "@/components/watchmen-badge";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();

  if (!data.user) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-border-subtle bg-surface">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link href="/dashboard" className="flex items-center gap-2">
            <WatchmenBadge className="h-8 w-8" />
            <span>
              <span className="font-display text-lg font-bold uppercase leading-none text-foreground">
                Watchmen
              </span>
              <span className="block text-[10px] leading-none text-foreground-muted">by Sergio Viver</span>
            </span>
          </Link>
          <nav className="flex items-center gap-4 text-sm">
            <Link href="/dashboard" className="text-foreground-muted hover:text-accent">
              Exámenes
            </Link>
            <Link href="/ajustes" className="text-foreground-muted hover:text-accent">
              Ajustes
            </Link>
            <span className="text-foreground-muted/60">{data.user.email}</span>
            <form action={logout}>
              <button type="submit" className="text-foreground-muted hover:text-blood-strong">
                Salir
              </button>
            </form>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
    </div>
  );
}
