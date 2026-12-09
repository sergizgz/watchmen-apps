import { WatchmenBadge } from "@/components/watchmen-badge";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4">
      <div className="mb-8 flex flex-col items-center text-center">
        <WatchmenBadge className="mb-4 h-16 w-16" />
        <h1 className="font-display text-4xl font-bold uppercase text-foreground">Watchmen</h1>
        <p className="mt-1 text-xs text-foreground-muted">by Sergio Viver</p>
        <p className="mt-4 text-sm italic text-accent">Quis custodiet ipsos custodes?</p>
        <p className="text-xs text-foreground-muted">Who watches the Watchmen?</p>
        <p className="mt-3 text-sm text-foreground-muted">Panel del profesor</p>
      </div>
      <LoginForm />
    </main>
  );
}
