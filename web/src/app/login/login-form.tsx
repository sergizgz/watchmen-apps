"use client";

import { useActionState } from "react";
import { login } from "./actions";

export function LoginForm() {
  const [error, formAction, pending] = useActionState(login, null);

  return (
    <form
      action={formAction}
      className="w-full max-w-sm space-y-4 rounded-lg border border-border-subtle bg-surface p-6"
    >
      <div>
        <label htmlFor="email" className="block text-sm font-medium text-foreground-muted">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          className="mt-1 w-full rounded-md border border-border-subtle bg-surface-raised px-3 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
        />
      </div>

      <div>
        <label htmlFor="password" className="block text-sm font-medium text-foreground-muted">
          Contraseña
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className="mt-1 w-full rounded-md border border-border-subtle bg-surface-raised px-3 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
        />
      </div>

      {error && <p className="text-sm text-blood-strong">{error}</p>}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-md bg-accent px-4 py-2 text-sm font-semibold text-[#0b0b0c] hover:bg-accent-strong disabled:opacity-60"
      >
        {pending ? "Entrando..." : "Entrar"}
      </button>
    </form>
  );
}
