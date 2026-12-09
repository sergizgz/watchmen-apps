"""Punto de entrada del cliente Watchmen.

Flujo: pantalla de inicio -> validar examen + iniciar sesion contra la API
-> ocultar ventana y pasar a segundo plano (icono de bandeja + hilo de
monitorizacion) -> al finalizar el examen (o si el profesor lo cierra),
avisar y salir.

Si al arrancar hay una sesion guardada en local con capturas sin enviar
(porque el examen tenia "permite sin conexion" activado y el programa se
cerro, bien o mal, antes de poder mandarlo todo), se salta la pantalla de
inicio y se retoma esa sesion directamente -- sin pedir nombre ni codigo de
nuevo -- para seguir intentando vaciar lo pendiente.
"""

from __future__ import annotations

import logging
import os
import socket
import threading
import tkinter.messagebox as messagebox

from watchmen import cola_local
from watchmen.api_client import ErrorAPI, desconectar_sesion, iniciar_sesion, validar_examen
from watchmen.config import API_BASE_URL, INTERVALO_MINIMO_CAPTURA_PANTALLA
from watchmen.diagnostico import configurar as configurar_diagnostico, hilo_con_registro
from watchmen.monitor import MonitorExamen
from watchmen.tray import IconoBandeja
from watchmen.ui import PantallaInicio


def main() -> None:
    ruta_log = configurar_diagnostico()
    logging.info("Watchmen iniciado (API_BASE_URL=%s)", API_BASE_URL)
    try:
        ventana = PantallaInicio(on_comenzar=lambda nombre, codigo: _manejar_comenzar(ventana, nombre, codigo))
        if cola_local.cargar_sesion() and cola_local.hay_pendientes():
            ventana.after(0, lambda: _reanudar_sesion_pendiente(ventana))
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
            sesion_id, palabras_clave, intervalo_captura, permite_sin_conexion = iniciar_sesion(
                API_BASE_URL, examen_id, nombre, socket.gethostname()
            )
        except ErrorAPI as error:
            ventana.after(0, lambda: ventana.mostrar_error(str(error)))
            return

        if permite_sin_conexion:
            cola_local.guardar_sesion(
                {
                    "sesion_id": sesion_id,
                    "nombre_alumno": nombre,
                    "palabras_clave": palabras_clave,
                    "intervalo_captura_segundos": intervalo_captura,
                }
            )

        ventana.after(
            0,
            lambda: _iniciar_monitorizacion(
                ventana, sesion_id, palabras_clave, intervalo_captura, permite_sin_conexion
            ),
        )

    threading.Thread(target=hilo_con_registro(trabajo), daemon=True).start()


def _reanudar_sesion_pendiente(ventana: PantallaInicio) -> None:
    sesion_guardada = cola_local.cargar_sesion()
    if not sesion_guardada:
        return
    num_pendientes = len(cola_local.leer_pendientes())
    if num_pendientes == 0:
        return

    nombre = sesion_guardada.get("nombre_alumno") or ""
    sufijo_nombre = f" ({nombre})" if nombre else ""
    messagebox.showinfo(
        "Watchmen",
        f"Se han detectado {num_pendientes} capturas sin enviar de un examen anterior{sufijo_nombre}, "
        "porque el programa se cerró sin conexión. Se están enviando ahora.",
    )
    _iniciar_monitorizacion(
        ventana,
        sesion_guardada["sesion_id"],
        list(sesion_guardada.get("palabras_clave") or []),
        int(sesion_guardada.get("intervalo_captura_segundos") or INTERVALO_MINIMO_CAPTURA_PANTALLA),
        True,
    )


def _iniciar_monitorizacion(
    ventana: PantallaInicio,
    sesion_id: str,
    palabras_clave: list[str],
    intervalo_captura: int,
    permite_sin_conexion: bool,
) -> None:
    ventana.withdraw()  # la ventana sigue viva (hace falta su mainloop), solo se oculta

    def al_finalizar() -> None:
        ventana.after(0, lambda: _avisar_fin_y_salir(icono))

    monitor = MonitorExamen(
        API_BASE_URL,
        sesion_id,
        palabras_clave,
        intervalo_captura,
        permite_sin_conexion,
        on_finalizado=al_finalizar,
    )

    icono = IconoBandeja(on_salir=lambda icon, item: _pedir_salir(ventana, monitor, icono, sesion_id))
    monitor.on_estado = icono.actualizar_estado
    monitor.iniciar()

    logging.info("Arrancando icono de bandeja")
    threading.Thread(target=hilo_con_registro(icono.mostrar), daemon=True).start()


def _avisar_fin_y_salir(icono: IconoBandeja) -> None:
    messagebox.showinfo("Watchmen", "El examen ha finalizado. El programa se va a cerrar.")
    icono.detener()
    os._exit(0)


def _pedir_salir(ventana: PantallaInicio, monitor: MonitorExamen, icono: IconoBandeja, sesion_id: str) -> None:
    if monitor.permite_sin_conexion and cola_local.hay_pendientes():
        num_pendientes = len(cola_local.leer_pendientes())
        ventana.after(
            0, lambda: _confirmar_salida_con_pendientes(ventana, monitor, icono, sesion_id, num_pendientes)
        )
    else:
        _cerrar_definitivamente(monitor, icono, sesion_id)


def _confirmar_salida_con_pendientes(
    ventana: PantallaInicio,
    monitor: MonitorExamen,
    icono: IconoBandeja,
    sesion_id: str,
    num_pendientes: int,
) -> None:
    seguir_cerrando = messagebox.askyesno(
        "Watchmen",
        f"Tienes {num_pendientes} capturas guardadas en este ordenador sin enviar al profesor. "
        "Se mandarán en cuanto vuelva la conexión mientras el programa siga abierto. "
        "¿Seguro que quieres cerrar de todas formas?",
    )
    if seguir_cerrando:
        _cerrar_definitivamente(monitor, icono, sesion_id)


def _cerrar_definitivamente(monitor: MonitorExamen, icono: IconoBandeja, sesion_id: str) -> None:
    monitor.detener()
    icono.detener()
    logging.info("Cierre voluntario, avisando al servidor")
    desconectar_sesion(API_BASE_URL, sesion_id)
    cola_local.limpiar_si_vacia()
    os._exit(0)


if __name__ == "__main__":
    main()
