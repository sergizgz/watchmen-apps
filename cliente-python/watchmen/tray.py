"""Icono en la bandeja del sistema, visible mientras dura la monitorizacion.
Es la unica senal permanente al alumno de que Watchmen sigue activo."""

from __future__ import annotations

from typing import Callable

import pystray
from PIL import Image, ImageDraw


def _crear_imagen_icono() -> Image.Image:
    imagen = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    dibujo = ImageDraw.Draw(imagen)
    dibujo.ellipse((6, 6, 58, 58), fill=(37, 99, 235, 255))
    dibujo.ellipse((24, 24, 40, 40), fill=(255, 255, 255, 255))
    return imagen


class IconoBandeja:
    def __init__(self, on_salir: Callable[[pystray.Icon, pystray.MenuItem], None]):
        self.icon = pystray.Icon(
            name="watchmen",
            icon=_crear_imagen_icono(),
            title="Watchmen activo",
            menu=pystray.Menu(pystray.MenuItem("Salir", on_salir)),
        )

    def mostrar(self) -> None:
        """Bloqueante: se debe llamar desde un hilo dedicado."""
        self.icon.run()

    def detener(self) -> None:
        self.icon.stop()
