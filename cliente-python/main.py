"""Punto de entrada del cliente Watchmen.

Flujo: pantalla de inicio -> validar examen + iniciar sesion contra la API
-> ocultar ventana y pasar a segundo plano (icono de bandeja + hilo de
monitorizacion) -> al finalizar el examen (o si el profesor lo cierra),
avisar y salir.
"""

from __future__ import annotations

import logging
import os
import socket
import threading
import tkinter.messagebox as messagebox

from watchmen.api_client import ErrorAPI, desconectar_sesion, iniciar_sesion, validar_examen
from watchmen.config import API_BASE_URL
from watchmen.diagnostico import configurar as configurar_diagnostico, hilo_con_registro
from watchmen.monitor import MonitorExamen
from watchmen.tray import IconoBandeja
from watchmen.ui import PantallaInicio


def main() -> None:
    ruta_log = configurar_diagnostico()
    logging.info("Watchmen iniciado (API_BASE_URL=%s)", API_BASE_URL)
    try:
        ventana = PantallaInicio(on_comenzar=lambda nombre, codigo: _manejar_comenzar(ventana, nombre, codigo))
        ventana.mainloop()
    except Exception:
        logging.exception("Fallo no controlado en el hilo principal")
        raise
    finally:
        logging.info("Watchmen terminado. Log en: %s", ruta_log)


def _manejar_comenzar(ventana: PantallaInicio, nombre: str, codigo: str) -> None:
    def trabajo() -> None:
        try:
            examen_id = validar_examen(API_BASE_URL, codigo)
            sesion_id, palabras_clave, intervalo_captura = iniciar_sesion(
                API_BASE_URL, examen_id, nombre, socket.gethostname()
            )
        except ErrorAPI as error:
            ventana.after(0, lambda: ventana.mostrar_error(str(error)))
            return

        ventana.after(
            0,
            lambda: _iniciar_monitorizacion(ventana, sesion_id, palabras_clave, intervalo_captura),
        )

    threading.Thread(target=hilo_con_registro(trabajo), daemon=True).start()


def _iniciar_monitorizacion(
    ventana: PantallaInicio, sesion_id: str, palabras_clave: list[str], intervalo_captura: int
) -> None:
    ventana.withdraw()  # la ventana sigue viva (hace falta su mainloop), solo se oculta

    def al_finalizar() -> None:
        ventana.after(0, lambda: _avisar_fin_y_salir(icono))

    monitor = MonitorExamen(
        API_BASE_URL, sesion_id, palabras_clave, intervalo_captura, on_finalizado=al_finalizar
    )
    monitor.iniciar()

    icono = IconoBandeja(on_salir=lambda icon, item: _salir(monitor, icono, sesion_id))
    logging.info("Arrancando icono de bandeja")
    threading.Thread(target=hilo_con_registro(icono.mostrar), daemon=True).start()


def _avisar_fin_y_salir(icono: IconoBandeja) -> None:
    messagebox.showinfo("Watchmen", "El examen ha finalizado. El programa se va a cerrar.")
    icono.detener()
    os._exit(0)


def _salir(monitor: MonitorExamen, icono: IconoBandeja, sesion_id: str) -> None:
    monitor.detener()
    icono.detener()
    logging.info("Cierre voluntario, avisando al servidor")
    desconectar_sesion(API_BASE_URL, sesion_id)
    os._exit(0)


if __name__ == "__main__":
    main()
