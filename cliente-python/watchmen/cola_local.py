"""Cola local en disco, solo para examenes con "permitir sin conexion"
activado. Ademas del reintento en memoria de siempre, cada muestra capturada
se escribe tambien aqui (append, barato) para que un corte largo de red -- o
que el programa se cierre a medias, bien o mal -- no pierda nada: al volver a
abrir Watchmen, si hay algo pendiente se retoma solo, sin pedir nombre ni
codigo otra vez. Por eso se guarda tambien, junto a la cola, lo minimo de la
sesion (sesion_id, palabras clave, intervalo) necesario para seguir enviando
sin tener que volver a validar el examen."""

from __future__ import annotations

import json
import logging
import os
from pathlib import Path

NOMBRE_SESION = "sesion_actual.json"
NOMBRE_COLA = "cola_pendiente.jsonl"


def _directorio_datos() -> Path:
    base = os.environ.get("LOCALAPPDATA")
    directorio = Path(base) / "Watchmen" if base else Path.home() / ".watchmen"
    directorio.mkdir(parents=True, exist_ok=True)
    return directorio


def guardar_sesion(datos: dict) -> None:
    ruta = _directorio_datos() / NOMBRE_SESION
    try:
        ruta.write_text(json.dumps(datos), encoding="utf-8")
    except OSError:
        logging.exception("No se pudo guardar la sesion local")


def cargar_sesion() -> dict | None:
    ruta = _directorio_datos() / NOMBRE_SESION
    if not ruta.exists():
        return None
    try:
        return json.loads(ruta.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return None


def limpiar_si_vacia() -> None:
    """Borra la sesion guardada solo si no queda nada pendiente de enviar --
    si queda algo, se deja todo tal cual para poder retomarlo mas tarde."""
    if hay_pendientes():
        return
    for nombre in (NOMBRE_SESION, NOMBRE_COLA):
        (_directorio_datos() / nombre).unlink(missing_ok=True)


def encolar_muestra(muestra: dict) -> None:
    ruta = _directorio_datos() / NOMBRE_COLA
    try:
        with ruta.open("a", encoding="utf-8") as f:
            f.write(json.dumps(muestra) + "\n")
    except OSError:
        logging.exception("No se pudo guardar una muestra en la cola local")


def leer_pendientes() -> list[dict]:
    ruta = _directorio_datos() / NOMBRE_COLA
    if not ruta.exists():
        return []
    pendientes = []
    try:
        contenido = ruta.read_text(encoding="utf-8")
    except OSError:
        logging.exception("No se pudo leer la cola local")
        return []
    for linea in contenido.splitlines():
        if not linea.strip():
            continue
        try:
            pendientes.append(json.loads(linea))
        except json.JSONDecodeError:
            continue  # linea corrupta (p.ej. corte justo a mitad de escritura): se descarta
    return pendientes


def quitar_primeras(cantidad: int) -> None:
    """Borra del disco las `cantidad` muestras mas antiguas (ya enviadas con
    exito), dejando el resto de la cola intacta."""
    restantes = leer_pendientes()[cantidad:]
    ruta = _directorio_datos() / NOMBRE_COLA
    try:
        if restantes:
            ruta.write_text("\n".join(json.dumps(m) for m in restantes) + "\n", encoding="utf-8")
        else:
            ruta.unlink(missing_ok=True)
    except OSError:
        logging.exception("No se pudo actualizar la cola local")


def hay_pendientes() -> bool:
    ruta = _directorio_datos() / NOMBRE_COLA
    return ruta.exists() and ruta.stat().st_size > 0
