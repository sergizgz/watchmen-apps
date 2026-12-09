"""Pantalla inicial: aviso de monitorizacion + nombre + codigo de examen."""

from __future__ import annotations

from typing import Callable

import customtkinter as ctk

from watchmen.config import TEXTO_AVISO


class PantallaInicio(ctk.CTk):
    def __init__(self, on_comenzar: Callable[[str, str], None]):
        super().__init__()
        self.on_comenzar = on_comenzar

        self.title("Watchmen - Monitor de examen")
        self.geometry("440x480")
        self.resizable(False, False)

        ctk.CTkLabel(self, text="Watchmen", font=ctk.CTkFont(size=24, weight="bold")).pack(pady=(24, 2))
        ctk.CTkLabel(self, text="Monitor de examen", font=ctk.CTkFont(size=13)).pack(pady=(0, 16))

        ctk.CTkLabel(
            self, text=TEXTO_AVISO, wraplength=380, justify="left", font=ctk.CTkFont(size=12)
        ).pack(padx=24, pady=(0, 14))

        self.var_acepto = ctk.BooleanVar(value=False)
        ctk.CTkCheckBox(
            self, text="Entiendo y acepto", variable=self.var_acepto, command=self._actualizar_boton
        ).pack(pady=(0, 14))

        self.entry_nombre = ctk.CTkEntry(self, placeholder_text="Nombre completo")
        self.entry_nombre.pack(padx=32, pady=6, fill="x")

        self.entry_codigo = ctk.CTkEntry(self, placeholder_text="Codigo del examen")
        self.entry_codigo.pack(padx=32, pady=6, fill="x")

        self.label_error = ctk.CTkLabel(self, text="", text_color="#dc2626", wraplength=380)
        self.label_error.pack(pady=(8, 0))

        self.boton = ctk.CTkButton(self, text="Comenzar examen", state="disabled", command=self._comenzar)
        self.boton.pack(pady=18)

    def _actualizar_boton(self) -> None:
        if self.boton.cget("text") == "Comenzar examen":
            self.boton.configure(state="normal" if self.var_acepto.get() else "disabled")

    def mostrar_error(self, mensaje: str) -> None:
        self.label_error.configure(text=mensaje)
        self.boton.configure(state="normal" if self.var_acepto.get() else "disabled", text="Comenzar examen")

    def _comenzar(self) -> None:
        nombre = self.entry_nombre.get().strip()
        codigo = self.entry_codigo.get().strip()

        if not self.var_acepto.get():
            self.mostrar_error("Debes aceptar el aviso de monitorizacion para continuar.")
            return
        if not nombre or not codigo:
            self.mostrar_error("Rellena tu nombre y el codigo del examen.")
            return

        self.label_error.configure(text="")
        self.boton.configure(state="disabled", text="Comprobando...")
        self.on_comenzar(nombre, codigo)
