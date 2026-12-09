"""Bucle en segundo plano. Cada INTERVALO_SEGUNDOS captura datos en local y
manda un ping ligero (para que el profesor vea la conexion al segundo);
cada MUESTRAS_POR_LOTE ciclos, manda agrupadas las capturas de ese minuto
(URL + apps + pantalla) en una sola peticion. Vive en su propio hilo para no
bloquear la interfaz ni el icono de la bandeja."""

from __future__ import annotations

import base64
import logging
import threading
from datetime import datetime, timezone
from typing import Callable

import uiautomation as auto

from watchmen.api_client import ErrorAPI, enviar_lote, ping_sesion
from watchmen.captura import (
    capturar_pantalla_jpeg,
    hash_md5,
    listar_ventanas_abiertas,
    obtener_url_navegador_activo,
)
from watchmen.config import INTERVALO_SEGUNDOS, MUESTRAS_POR_LOTE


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
            lote: list[dict] = []
            while not self._detener.is_set():
                try:
                    lote.append(self._capturar_muestra())

                    if not self._hacer_ping():
                        break

                    if len(lote) >= MUESTRAS_POR_LOTE:
                        if self._intentar_enviar_lote(lote):
                            lote = []
                        else:
                            # Corte de red: se reintenta en el siguiente
                            # ciclo, pero sin dejar crecer el lote sin limite.
                            lote = lote[-MUESTRAS_POR_LOTE * 2 :]
                except Exception:
                    # Un fallo puntual (captura, red, etc.) no debe tirar el
                    # hilo: se registra para poder diagnosticarlo despues.
                    logging.exception("Fallo en un ciclo de monitorizacion")
                self._detener.wait(INTERVALO_SEGUNDOS)

    def _capturar_muestra(self) -> dict:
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
            pass  # si falla la captura, se sigue registrando el resto de datos

        return {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "url_activa": url_activa,
            "apps_abiertas": apps_abiertas,
            "captura_base64": captura_base64,
        }

    def _hacer_ping(self) -> bool:
        """Devuelve False si el examen ya ha finalizado (y el bucle debe
        detenerse); un fallo de red puntual no detiene nada, se reintenta en
        el siguiente ciclo."""
        try:
            activo = ping_sesion(self.base_url, self.sesion_id)
        except ErrorAPI:
            return True
        if not activo:
            self.detener()
            self.on_finalizado()
            return False
        return True

    def _intentar_enviar_lote(self, lote: list[dict]) -> bool:
        """Devuelve True si el envio tuvo exito (el buffer debe vaciarse)."""
        try:
            activo = enviar_lote(self.base_url, self.sesion_id, lote)
        except ErrorAPI:
            return False
        if not activo:
            self.detener()
            self.on_finalizado()
        return True
