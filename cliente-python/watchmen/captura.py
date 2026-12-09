"""Recoleccion de datos de la sesion: captura de pantalla, ventanas abiertas
y URL del navegador en primer plano.

La deteccion de la URL (via UIAutomation leyendo la barra de direcciones) es
deliberadamente "best effort": varia segun version de navegador e idioma de
Windows, y esta decision ya se tomo conscientemente en el diseno (ver plan:
"solo deteccion, no prevencion" / fragilidad aceptada). Si falla, simplemente
no se envia url_activa en ese ciclo; no debe tirar el hilo de monitorizacion.
"""

from __future__ import annotations

import hashlib
import io

import mss
import pygetwindow as gw
import psutil
import uiautomation as auto
from PIL import Image

from watchmen.config import ANCHO_MAXIMO_CAPTURA, CALIDAD_JPEG, NAVEGADORES_SOPORTADOS


def capturar_pantalla_jpeg() -> bytes:
    """Captura TODOS los monitores en una sola imagen (evita puntos ciegos
    en un segundo monitor/portatil conectado)."""
    with mss.mss() as sct:
        monitor_virtual = sct.monitors[0]  # indice 0 = union de todos los monitores
        shot = sct.grab(monitor_virtual)
        imagen = Image.frombytes("RGB", shot.size, shot.bgra, "raw", "BGRX")

    if imagen.width > ANCHO_MAXIMO_CAPTURA:
        ratio = ANCHO_MAXIMO_CAPTURA / imagen.width
        nuevo_tamano = (ANCHO_MAXIMO_CAPTURA, int(imagen.height * ratio))
        imagen = imagen.resize(nuevo_tamano, Image.LANCZOS)

    buffer = io.BytesIO()
    imagen.save(buffer, format="JPEG", quality=CALIDAD_JPEG)
    return buffer.getvalue()


def hash_md5(datos: bytes) -> str:
    return hashlib.md5(datos).hexdigest()


def listar_ventanas_abiertas() -> list[str]:
    try:
        return [titulo for titulo in gw.getAllTitles() if titulo.strip()]
    except Exception:
        return []


def obtener_url_navegador_activo() -> str | None:
    """Si la ventana en primer plano es un navegador soportado, intenta leer
    el contenido de su barra de direcciones. Devuelve None si no aplica o si
    no se pudo leer (no lanza excepcion: es un dato opcional)."""
    try:
        ventana_activa = auto.GetForegroundControl()
        proceso = psutil.Process(ventana_activa.ProcessId)
        nombre_proceso = proceso.name().lower()

        if nombre_proceso not in NAVEGADORES_SOPORTADOS:
            return None

        # Busqueda poco profunda: en la mayoria de versiones de Chrome/Edge/
        # Firefox, la barra de direcciones es el primer EditControl que se
        # encuentra cerca de la raiz de la ventana (la barra de busqueda de
        # la propia pagina esta mucho mas abajo en el arbol).
        campo_direccion = ventana_activa.EditControl(searchDepth=8)
        if not campo_direccion.Exists(0, 0):
            return None

        valor = campo_direccion.GetValuePattern().Value
        return valor.strip() or None
    except Exception:
        return None
