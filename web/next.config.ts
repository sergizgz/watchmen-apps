import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* Panel 100% autenticado y dinamico (examenes en vivo, timelines por
   * sesion): no hay contenido estatico que beneficiarse de un "shell"
   * prerenderizado, asi que Cache Components solo anadiria complejidad
   * (Suspense obligatorio en cada lectura de sesion) sin ninguna ventaja. */
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
