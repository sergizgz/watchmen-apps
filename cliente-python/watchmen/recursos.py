"""Resuelve rutas a archivos de la carpeta assets/, tanto en desarrollo
(python main.py) como empaquetado (.exe de PyInstaller --onefile, que
extrae los --add-data a una carpeta temporal referenciada en sys._MEIPASS)."""

from __future__ import annotations

import os
import sys


def ruta_recurso(relativa: str) -> str:
    base = getattr(sys, "_MEIPASS", None)
    if base is None:
        base = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    return os.path.join(base, relativa)
