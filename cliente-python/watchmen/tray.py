"""Icono en la bandeja del sistema, visible mientras dura la monitorizacion.
Es la unica senal permanente al alumno de que Watchmen sigue activo."""

from __future__ import annotations

from typing import Callable

import pystray
from PIL import Image

from watchmen.recursos import ruta_recurso


def _cargar_imagen_icono() -> Image.Image:
    return Image.open(ruta_recurso("assets/watchmen.png"))


class IconoBandeja:
    def __init__(self, on_salir: Callable[[pystray.Icon, pystray.MenuItem], None]):
        self.icon = pystray.Icon(
            name="watchmen",
            icon=_cargar_imagen_icono(),
            title="Watchmen activo",
            menu=pystray.Menu(pystray.MenuItem("Salir", on_salir)),
        )

    def actualizar_estado(self, texto: str) -> None:
        """Cambia el tooltip del icono (lo que se ve al pasar el raton por
        encima en la bandeja). Seguro de llamar desde el hilo de
        monitorizacion: pystray gestiona internamente la sincronizacion con
        el hilo de la bandeja."""
        self.icon.title = texto

    def mostrar(self) -> None:
        """Bloqueante: se debe llamar desde un hilo dedicado."""
        self.icon.run()

    def detener(self) -> None:
        self.icon.stop()
