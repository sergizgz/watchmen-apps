/** Lista fija de palabras clave "sospechosas", igual para todos los
 * examenes de todos los profesores. Cada profesor puede ampliarla con las
 * suyas desde Ajustes (tabla palabras_clave_personalizadas). */
export const PALABRAS_CLAVE_FIJAS = [
  "chatgpt",
  "gemini",
  "claude",
  "copilot",
  "perplexity",
  "bing chat",
  "whatsapp",
  "telegram",
  "messenger",
  "anydesk",
  "teamviewer",
  "chrome remote desktop",
];

export function detectarCoincidencias(
  texto: string | null | undefined,
  palabrasClave: string[],
): string[] {
  if (!texto) return [];
  const textoNormalizado = texto.toLowerCase();
  return palabrasClave.filter((palabra) => textoNormalizado.includes(palabra.toLowerCase()));
}
