"""Pantalla inicial: aviso de monitorizacion + nombre + codigo de examen."""

from __future__ import annotations

from typing import Callable

import customtkinter as ctk
from PIL import Image

from watchmen.config import TEXTO_AVISO
from watchmen.recursos import ruta_recurso

FONDO = "#0b0b0c"
SUPERFICIE = "#17171a"
BORDE = "#2b2b30"
TEXTO = "#e8e6df"
TEXTO_ATENUADO = "#9a9890"
ACENTO = "#f3c23d"
ACENTO_FUERTE = "#ffd969"

ctk.set_appearance_mode("dark")


class PantallaInicio(ctk.CTk):
    def __init__(self, on_comenzar: Callable[[str, str], None]):
        super().__init__()
        self.on_comenzar = on_comenzar

        self.title("Watchmen - by Sergio Viver")
        self.geometry("440x560")
        self.resizable(False, False)
        self.configure(fg_color=FONDO)
        try:
            self.iconbitmap(ruta_recurso("assets/watchmen.ico"))
        except Exception:
            pass  # el icono es cosmetico, no debe impedir arrancar

        insignia = ctk.CTkImage(
            light_image=Image.open(ruta_recurso("assets/watchmen.png")),
            dark_image=Image.open(ruta_recurso("assets/watchmen.png")),
            size=(64, 64),
        )
        ctk.CTkLabel(self, image=insignia, text="").pack(pady=(24, 4))

        ctk.CTkLabel(
            self, text="WATCHMEN", font=ctk.CTkFont(size=26, weight="bold"), text_color=TEXTO
        ).pack()
        ctk.CTkLabel(
            self, text="by Sergio Viver", font=ctk.CTkFont(size=11), text_color=TEXTO_ATENUADO
        ).pack(pady=(0, 10))
        ctk.CTkLabel(
            self,
            text="Quis custodiet ipsos custodes?",
            font=ctk.CTkFont(size=12, slant="italic"),
            text_color=ACENTO,
        ).pack()
        ctk.CTkLabel(
            self, text="Who watches the Watchmen?", font=ctk.CTkFont(size=11), text_color=TEXTO_ATENUADO
        ).pack(pady=(0, 14))

        ctk.CTkLabel(
            self,
            text=TEXTO_AVISO,
            wraplength=380,
            justify="left",
            font=ctk.CTkFont(size=12),
            text_color=TEXTO,
        ).pack(padx=24, pady=(0, 14))

        self.var_acepto = ctk.BooleanVar(value=False)
        ctk.CTkCheckBox(
            self,
            text="Entiendo y acepto",
            variable=self.var_acepto,
            command=self._actualizar_boton,
            fg_color=ACENTO,
            hover_color=ACENTO_FUERTE,
            checkmark_color=FONDO,
            text_color=TEXTO,
        ).pack(pady=(0, 14))

        self.entry_nombre = ctk.CTkEntry(
            self, placeholder_text="Nombre completo", fg_color=SUPERFICIE, border_color=BORDE, text_color=TEXTO
        )
        self.entry_nombre.pack(padx=32, pady=6, fill="x")

        self.entry_codigo = ctk.CTkEntry(
            self, placeholder_text="Codigo del examen", fg_color=SUPERFICIE, border_color=BORDE, text_color=TEXTO
        )
        self.entry_codigo.pack(padx=32, pady=6, fill="x")

        self.label_error = ctk.CTkLabel(self, text="", text_color="#c22323", wraplength=380)
        self.label_error.pack(pady=(8, 0))

        # No se usa state="disabled": en Windows, CTkButton pinta un patron
        # de rayas sobre el fondo al desactivarse, casi ilegible con un
        # color tan saturado como ACENTO. En su lugar, el botón se queda
        # siempre "normal" y se simula el aspecto inactivo con sus colores.
        self._enviando = False
        self.boton = ctk.CTkButton(
            self,
            text="Comenzar examen",
            command=self._comenzar,
            width=220,
            height=44,
            corner_radius=12,
            font=ctk.CTkFont(size=14, weight="bold"),
        )
        self.boton.pack(pady=18)
        self._estilo_boton(activo=False)

    def _estilo_boton(self, activo: bool) -> None:
        if activo:
            self.boton.configure(fg_color=ACENTO, hover_color=ACENTO_FUERTE, text_color=FONDO)
        else:
            self.boton.configure(fg_color=BORDE, hover_color=BORDE, text_color=TEXTO_ATENUADO)

    def _actualizar_boton(self) -> None:
        if not self._enviando:
            self._estilo_boton(activo=self.var_acepto.get())

    def mostrar_error(self, mensaje: str) -> None:
        self.label_error.configure(text=mensaje)
        self._enviando = False
        self.boton.configure(text="Comenzar examen")
        self._estilo_boton(activo=self.var_acepto.get())

    def _comenzar(self) -> None:
        if self._enviando:
            return

        nombre = self.entry_nombre.get().strip()
        codigo = self.entry_codigo.get().strip()

        if not self.var_acepto.get():
            self.mostrar_error("Debes aceptar el aviso de monitorizacion para continuar.")
            return
        if not nombre or not codigo:
            self.mostrar_error("Rellena tu nombre y el codigo del examen.")
            return

        self.label_error.configure(text="")
        self._enviando = True
        self.boton.configure(text="Comprobando...")
        self.on_comenzar(nombre, codigo)
