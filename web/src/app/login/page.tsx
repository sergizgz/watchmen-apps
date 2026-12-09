import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-gray-50 px-4">
      <div className="mb-8 text-center">
        <h1 className="text-2xl font-bold text-gray-900">Watchmen</h1>
        <p className="text-sm text-gray-500">Panel del profesor</p>
      </div>
      <LoginForm />
    </main>
  );
}
