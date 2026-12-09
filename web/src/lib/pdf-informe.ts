import { jsPDF } from "jspdf";

const MARGEN = 14;
const ANCHO_PAGINA = 210;
const ALTO_UTIL = 282;
const ANCHO_UTIL = ANCHO_PAGINA - MARGEN * 2;
const ANCHO_IMAGEN_MM = 70;

export type ImagenCargada = { dataUrl: string; ancho: number; alto: number };

/** Descarga una captura (su URL firmada) y la deja lista para jsPDF: en
 * base64 (addImage no acepta una URL remota) y con sus dimensiones reales,
 * para poder escalarla manteniendo la proporcion. Si falla (red, URL
 * caducada...) devuelve null y ese hueco simplemente se queda sin imagen en
 * el PDF, no bloquea el resto de la exportacion. */
export async function cargarImagenParaPdf(url: string): Promise<ImagenCargada | null> {
  try {
    const respuesta = await fetch(url);
    if (!respuesta.ok) return null;
    const blob = await respuesta.blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const lector = new FileReader();
      lector.onload = () => resolve(lector.result as string);
      lector.onerror = () => reject(lector.error);
      lector.readAsDataURL(blob);
    });
    const { ancho, alto } = await new Promise<{ ancho: number; alto: number }>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve({ ancho: img.naturalWidth, alto: img.naturalHeight });
      img.onerror = () => reject(new Error("No se pudo leer la imagen"));
      img.src = dataUrl;
    });
    return { dataUrl, ancho, alto };
  } catch {
    return null;
  }
}

type Color = [number, number, number];

const COLOR_TITULO: Color = [26, 26, 26];
const COLOR_BANDA: Color = [230, 177, 60];
const COLOR_TEXTO: Color = [40, 40, 40];
const COLOR_TEXTO_SUAVE: Color = [120, 120, 120];
const COLOR_ALERTA: Color = [178, 34, 34];
const COLOR_RAYA: Color = [220, 220, 220];

/** Envuelve jsPDF para que el texto largo (URLs, listas de apps) se reparta en
 * tantas lineas como haga falta SIN que la siguiente pieza de contenido se
 * dibuje encima: jsPDF por si solo no avanza "y" por las lineas que generó un
 * texto envuelto, asi que aqui se calcula a mano cuanto ocupo cada bloque. */
export class ConstructorInforme {
  doc: jsPDF;
  private y: number;

  constructor() {
    this.doc = new jsPDF();
    this.y = 20;
  }

  private saltoDePaginaSiHaceFalta(alturaNecesaria: number) {
    if (this.y + alturaNecesaria > ALTO_UTIL) {
      this.doc.addPage();
      this.y = 20;
    }
  }

  /** Banda de titulo a todo el ancho, para que el informe no empiece como un
   * volcado de texto plano. */
  titulo(texto: string) {
    this.doc.setFillColor(...COLOR_BANDA);
    this.doc.rect(0, 0, ANCHO_PAGINA, 22, "F");
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(16);
    this.doc.setTextColor(...COLOR_TITULO);
    this.doc.text(texto, MARGEN, 14);
    this.y = 32;
  }

  subtitulo(texto: string) {
    this.saltoDePaginaSiHaceFalta(10);
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(12);
    this.doc.setTextColor(...COLOR_TITULO);
    this.doc.text(texto, MARGEN, this.y);
    this.y += 2;
    this.doc.setDrawColor(...COLOR_RAYA);
    this.doc.line(MARGEN, this.y, ANCHO_PAGINA - MARGEN, this.y);
    this.y += 6;
  }

  /** Parrafo de texto normal, con wrap manual correcto. */
  parrafo(
    texto: string,
    opciones: {
      x?: number;
      anchoMax?: number;
      tamano?: number;
      color?: Color;
      negrita?: boolean;
      interlineado?: number;
    } = {},
  ) {
    const {
      x = MARGEN,
      anchoMax = ANCHO_PAGINA - MARGEN - x,
      tamano = 10,
      color = COLOR_TEXTO,
      negrita = false,
      interlineado = tamano * 0.46,
    } = opciones;
    this.doc.setFont("helvetica", negrita ? "bold" : "normal");
    this.doc.setFontSize(tamano);
    this.doc.setTextColor(...color);
    const lineas = this.doc.splitTextToSize(texto, anchoMax) as string[];
    const alturaTotal = Math.max(lineas.length, 1) * interlineado;
    this.saltoDePaginaSiHaceFalta(alturaTotal);
    this.doc.text(lineas, x, this.y);
    this.y += alturaTotal;
  }

  /** Etiqueta en negrita seguida de su valor, en una sola "entrada" (puede
   * ocupar varias lineas si el valor es largo). */
  campo(etiqueta: string, valor: string) {
    this.parrafo(`${etiqueta}: ${valor}`, { tamano: 10.5 });
    this.y += 1.5;
  }

  entradaTimeline(datos: {
    hora: string;
    url: string | null;
    apps: string[];
    hayAlerta: boolean;
    cabecera?: string;
    imagen?: ImagenCargada | null;
  }) {
    this.saltoDePaginaSiHaceFalta(10);
    if (datos.cabecera) {
      this.doc.setFont("helvetica", "bold");
      this.doc.setFontSize(9.5);
      this.doc.setTextColor(...COLOR_BANDA);
      this.doc.text(datos.cabecera, MARGEN, this.y);
      this.y += 5;
    }

    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(9.5);
    this.doc.setTextColor(...(datos.hayAlerta ? COLOR_ALERTA : COLOR_TEXTO));
    this.doc.text(datos.hayAlerta ? `${datos.hora}  ⚠ ALERTA` : datos.hora, MARGEN, this.y);
    this.y += 4.3;

    this.parrafo(`URL: ${datos.url ?? "-"}`, { x: MARGEN + 4, tamano: 8.5, color: COLOR_TEXTO_SUAVE });
    if (datos.apps.length > 0) {
      this.parrafo(`Apps: ${datos.apps.join(", ")}`, { x: MARGEN + 4, tamano: 8.5, color: COLOR_TEXTO_SUAVE });
    }
    this.y += 2.5;

    if (datos.imagen) {
      const altoMm = ANCHO_IMAGEN_MM * (datos.imagen.alto / datos.imagen.ancho);
      this.saltoDePaginaSiHaceFalta(altoMm + 3);
      const formato = datos.imagen.dataUrl.startsWith("data:image/png") ? "PNG" : "JPEG";
      this.doc.addImage(datos.imagen.dataUrl, formato, MARGEN + 4, this.y, ANCHO_IMAGEN_MM, altoMm);
      this.y += altoMm + 3;
    }
  }

  espacio(mm = 4) {
    this.y += mm;
  }

  piePagina(generadoEn: string) {
    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(8);
    this.doc.setTextColor(...COLOR_TEXTO_SUAVE);
    this.doc.text(`Generado por Watchmen · ${generadoEn}`, MARGEN, 292);
  }

  guardar(nombre: string) {
    this.doc.save(nombre);
  }
}

export { ANCHO_UTIL };
