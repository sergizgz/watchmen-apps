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

export function formatearHora(timestamp: string) {
  return new Date(timestamp).toLocaleString("es-ES", {
    timeZone: "Europe/Madrid",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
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

export type EntradaParaInforme = {
  timestamp: string;
  url_activa: string | null;
  apps_abiertas: string[];
  captura_url: string | null;
  alertas: string[];
};

/** Escribe la seccion de un alumno (cabecera + apps + alertas + linea de
 * tiempo con capturas) dentro de un ConstructorInforme ya existente, sin
 * guardarlo: lo usa tanto el export individual (documento nuevo) como el
 * export combinado del examen (una seccion por alumno en el mismo PDF). El
 * llamador decide cuando hace falta una pagina nueva antes de llamar a esto. */
export async function escribirInformeAlumno(
  informe: ConstructorInforme,
  datos: {
    examenTitulo: string;
    nombreAlumno: string;
    hostname: string | null;
    appsDistintas: string[];
    alertasTotales: string[];
    entradas: EntradaParaInforme[];
  },
) {
  // Las capturas se descargan todas antes de maquetar el PDF: addImage de
  // jsPDF necesita el base64 ya en mano, no una URL remota.
  const imagenes = await Promise.all(
    datos.entradas.map((e) => (e.captura_url ? cargarImagenParaPdf(e.captura_url) : null)),
  );

  informe.titulo("Informe Watchmen");

  informe.campo("Examen", datos.examenTitulo);
  informe.campo("Alumno", datos.nombreAlumno);
  informe.campo("Equipo", datos.hostname ?? "desconocido");
  informe.espacio(2);

  informe.subtitulo("Aplicaciones distintas detectadas");
  informe.parrafo(datos.appsDistintas.join(", ") || "Ninguna registrada");
  informe.espacio(4);

  informe.subtitulo("Alertas (palabras clave detectadas)");
  informe.parrafo(datos.alertasTotales.join(", ") || "Ninguna", {
    color: datos.alertasTotales.length > 0 ? COLOR_ALERTA : undefined,
    negrita: datos.alertasTotales.length > 0,
  });
  informe.espacio(4);

  informe.subtitulo("Linea de tiempo");
  datos.entradas.forEach((entrada, indice) => {
    informe.entradaTimeline({
      hora: formatearHora(entrada.timestamp),
      url: entrada.url_activa,
      apps: entrada.apps_abiertas,
      hayAlerta: entrada.alertas.length > 0,
      imagen: imagenes[indice],
    });
  });
}

export { ANCHO_UTIL };
