"""Bucle en segundo plano que, cada INTERVALO_SEGUNDOS, recoge los datos de
la sesion y los envia a la API. Vive en su propio hilo para no bloquear la
interfaz ni el icono de la bandeja."""

from __future__ import annotations

import base64
import logging
import threading
from typing import Callable

import uiautomation as auto

from watchmen.api_client import enviar_registro, ErrorAPI
from watchmen.captura import (
    capturar_pantalla_jpeg,
    hash_md5,
    listar_ventanas_abiertas,
    obtener_url_navegador_activo,
)
from watchmen.config import INTERVALO_SEGUNDOS


class MonitorExamen:
    def __init__(self, base_url: str, sesion_id: str, on_finalizado: Callable[[], None]):
        self.base_url = base_url
        self.sesion_id = sesion_id
        self.on_finalizado = on_finalizado
        self._hash_ultima_captura: str | None = None
        self._detener = threading.Event()
        self._hilo: threading.Thread | None = None

    def iniciar(self) -> None:
        self._hilo = threading.Thread(target=self._bucle, daemon=True)
        self._hilo.start()

    def detener(self) -> None:
        self._detener.set()

    def _bucle(self) -> None:
        # uiautomation usa COM: cada hilo que lo use debe inicializarlo (el
        # hilo principal de tkinter ya lo hace implicitamente, este no).
        with auto.UIAutomationInitializerInThread():
            while not self._detener.is_set():
                try:
                    self._ejecutar_ciclo()
                except Exception:
                    # Un fallo puntual (red, captura, etc.) no debe tirar el
                    # hilo: se reintenta en el siguiente ciclo. Se registra
                    # igualmente para poder diagnosticarlo despues.
                    logging.exception("Fallo en un ciclo de monitorizacion")
                self._detener.wait(INTERVALO_SEGUNDOS)

    def _ejecutar_ciclo(self) -> None:
        url_activa = obtener_url_navegador_activo()
        apps_abiertas = listar_ventanas_abiertas()

        captura_base64 = None
        try:
            jpeg = capturar_pantalla_jpeg()
            hash_actual = hash_md5(jpeg)
            if hash_actual != self._hash_ultima_captura:
                captura_base64 = base64.b64encode(jpeg).decode("ascii")
                self._hash_ultima_captura = hash_actual
        except Exception:
            pass  # si falla la captura, se sigue enviando el resto de datos

        try:
            activo = enviar_registro(self.base_url, self.sesion_id, url_activa, apps_abiertas, captura_base64)
        except ErrorAPI:
            return  # fallo de red puntual: se reintenta en el siguiente ciclo

        if not activo:
            self.detener()
            self.on_finalizado()
