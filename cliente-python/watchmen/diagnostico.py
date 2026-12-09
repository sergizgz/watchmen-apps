"""Registro en fichero de cualquier fallo no controlado.

Necesario porque el .exe se compila con --windowed (sin consola): sin esto,
una excepcion en un hilo secundario (el icono de bandeja, el hilo de red)
desaparece sin dejar rastro y no hay forma de diagnosticarla a distancia.
"""

from __future__ import annotations

import logging
import os
import threading
from typing import Callable


def configurar() -> str:
    carpeta = os.path.join(os.environ.get("LOCALAPPDATA") or os.path.expanduser("~"), "Watchmen")
    os.makedirs(carpeta, exist_ok=True)
    ruta_log = os.path.join(carpeta, "watchmen.log")
    logging.basicConfig(
        filename=ruta_log,
        level=logging.INFO,
        format="%(asctime)s %(levelname)s %(threadName)s: %(message)s",
    )
    return ruta_log


def hilo_con_registro(func: Callable[..., None]) -> Callable[..., None]:
    """Envuelve el target de un threading.Thread para que, si lanza una
    excepcion, quede registrada en el log en vez de perderse en silencio."""

    def envoltorio(*args, **kwargs) -> None:
        try:
            func(*args, **kwargs)
        except Exception:
            logging.exception("Fallo no controlado en el hilo %s", threading.current_thread().name)

    return envoltorio
