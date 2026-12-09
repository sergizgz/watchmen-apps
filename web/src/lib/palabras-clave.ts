/** Lista fija de palabras clave "sospechosas", igual para todos los
 * examenes de todos los profesores. Cada profesor puede ampliarla con las
 * suyas desde Ajustes (tabla palabras_clave_personalizadas).
 *
 * "udm=50" es el parametro (no documentado oficialmente por Google, puede
 * cambiar) que activa el "Modo IA" dentro de una busqueda normal de
 * google.com: no hay ninguna palabra en la URL que lo delate, asi que es la
 * unica senal textual disponible para detectarlo. */
export const PALABRAS_CLAVE_FIJAS = [
  "chatgpt",
  "gemini",
  "claude",
  "copilot",
  "perplexity",
  "bing chat",
  "udm=50",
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
