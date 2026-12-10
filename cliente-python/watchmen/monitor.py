"""Bucle en segundo plano. Cada INTERVALO_SEGUNDOS se registran URL y apps
abiertas (sin limite: esto no cambia aunque no haya foto nueva) y se manda un
ping ligero (para que el profesor vea la conexion al segundo). La foto de
pantalla en si se limita a intervalo_minimo_captura_pantalla como maximo (el
intervalo que eligio el profesor al crear el examen): un alumno cambia de
ventana constantemente durante un examen sin que eso sea nada sospechoso,
asi que "cualquier cambio" no sirve como motivo para saltarse el limite. La
unica excepcion es que la URL o alguna app coincida con una palabra clave
sospechosa (las del profesor del examen): en ese caso si vale la pena una
foto inmediata, sin esperar al proximo ciclo. Cada MUESTRAS_POR_LOTE ciclos
se manda agrupado todo lo anterior en una sola peticion. Vive en su propio
hilo para no bloquear la interfaz ni el icono de la bandeja.

Si el examen tiene "permite_sin_conexion" activado, ademas de reintentar en
memoria cada muestra se escribe tambien en la cola local en disco (ver
cola_local.py), y el envio por lotes se hace drenando esa cola en vez de un
buffer en memoria que se recorta si hay un corte largo. Si solo se mandara un
trozo de MUESTRAS_POR_LOTE por ciclo de 60s, un corte de red dejaria una
cola que ya no se vacia nunca mientras el examen sigue activo: entran 6
muestras nuevas por minuto (una por ciclo) al mismo ritmo que se manda un
trozo de 6, asi que el atasco se queda fijo en vez de reducirse. Por eso,
cuando hay mas pendientes de lo normal, se mandan varios trozos seguidos
(ver _drenar_varios_lotes_locales) hasta ponerse al dia, sin pasarse del
limite de peticiones por minuto de la API."""

from __future__ import annotations

import base64
import logging
import threading
import time
from datetime import datetime, timezone
from typing import Callable

import uiautomation as auto

from watchmen import cola_local
from watchmen.api_client import ErrorAPI, enviar_lote, ping_sesion
from watchmen.captura import (
    capturar_pantalla_jpeg,
    hash_md5,
    listar_ventanas_abiertas,
    obtener_url_navegador_activo,
)
from watchmen.config import INTERVALO_SEGUNDOS, MUESTRAS_POR_LOTE

ESPERA_CICLO_FINALIZANDO = 15  # segundos: al vaciar la cola tras el fin del examen, no hace falta esperar el ciclo normal

# La API limita a 5 peticiones/60s por sesion (ver /api/registro). En el
# ciclo normal (chequeo cada ~60s) se puede rafagar hasta este numero de
# trozos seguidos para ponerse al dia tras un corte, dejando margen. En
# "finalizando" el chequeo es cada ESPERA_CICLO_FINALIZANDO (15s), asi que
# ahi se manda como mucho 1 trozo por chequeo para no pasarse del limite
# sumando varios chequeos dentro de la misma ventana de 60s.
MAX_TROZOS_POR_RAFAGA = 4
MAX_TROZOS_POR_RAFAGA_FINALIZANDO = 1


def _coincide_palabra_clave(texto: str | None, palabras_clave: list[str]) -> bool:
    if not texto:
        return False
    texto_normalizado = texto.lower()
    return any(palabra.lower() in texto_normalizado for palabra in palabras_clave)


class MonitorExamen:
    def __init__(
        self,
        base_url: str,
        sesion_id: str,
        palabras_clave: list[str],
        intervalo_minimo_captura_pantalla: int,
        permite_sin_conexion: bool,
        on_finalizado: Callable[[], None],
        on_estado: Callable[[str], None] | None = None,
    ):
        self.base_url = base_url
        self.sesion_id = sesion_id
        self.palabras_clave = palabras_clave
        self.intervalo_minimo_captura_pantalla = intervalo_minimo_captura_pantalla
        self.permite_sin_conexion = permite_sin_conexion
        self.on_finalizado = on_finalizado
        self.on_estado = on_estado or (lambda texto: None)
        self._hash_ultima_captura: str | None = None
        self._ultima_captura_pantalla: float | None = None
        self._ultima_red_ok = True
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
            ciclos_sin_enviar = 0
            finalizando = False  # el examen ya acabo, solo queda vaciar la cola local pendiente
            while not self._detener.is_set():
                try:
                    if not finalizando:
                        muestra = self._capturar_muestra()
                        if self.permite_sin_conexion:
                            cola_local.encolar_muestra(muestra)
                        else:
                            lote.append(muestra)

                        if not self._hacer_ping_activo():
                            if self.permite_sin_conexion and cola_local.hay_pendientes():
                                finalizando = True
                            else:
                                self.detener()
                                self.on_finalizado()
                                break

                    ciclos_sin_enviar += 1
                    if finalizando or ciclos_sin_enviar >= MUESTRAS_POR_LOTE:
                        ciclos_sin_enviar = 0
                        if self.permite_sin_conexion:
                            maximo = MAX_TROZOS_POR_RAFAGA_FINALIZANDO if finalizando else MAX_TROZOS_POR_RAFAGA
                            vacia = self._drenar_varios_lotes_locales(maximo)
                            if finalizando and vacia:
                                cola_local.limpiar_si_vacia()
                                self.detener()
                                self.on_finalizado()
                                break
                        else:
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
                self.on_estado(self._texto_estado())
                self._detener.wait(ESPERA_CICLO_FINALIZANDO if finalizando else INTERVALO_SEGUNDOS)

    def _texto_estado(self) -> str:
        """Texto para el tooltip del icono de bandeja: dar al alumno/profesor
        una pista de si los datos estan llegando, sin depender de abrir el
        panel web para saberlo."""
        if not self._ultima_red_ok:
            if self.permite_sin_conexion:
                pendientes = len(cola_local.leer_pendientes())
                return f"Watchmen · sin conexión ({pendientes} capturas pendientes)"
            return "Watchmen · sin conexión, reintentando…"
        if self.permite_sin_conexion and cola_local.hay_pendientes():
            pendientes = len(cola_local.leer_pendientes())
            return f"Watchmen · enviando pendientes ({pendientes})"
        return "Watchmen activo · conectado"

    def _capturar_muestra(self) -> dict:
        url_activa = obtener_url_navegador_activo()
        apps_abiertas = listar_ventanas_abiertas()

        # La URL/apps se registran siempre cada ciclo (10s), sin limite: un
        # cambio de pantalla a algo con palabra clave queda registrado aqui
        # sin depender de si hay foto o no. La foto en si se limita al
        # intervalo que eligio el profesor para este examen, salvo que haya
        # un motivo real (palabra clave sospechosa) para saltarselo.
        hay_alerta = _coincide_palabra_clave(url_activa, self.palabras_clave) or any(
            _coincide_palabra_clave(app, self.palabras_clave) for app in apps_abiertas
        )

        ahora = time.monotonic()
        debe_intentar_captura = (
            hay_alerta
            or self._ultima_captura_pantalla is None
            or ahora - self._ultima_captura_pantalla >= self.intervalo_minimo_captura_pantalla
        )

        captura_base64 = None
        if debe_intentar_captura:
            try:
                jpeg = capturar_pantalla_jpeg()
                hash_actual = hash_md5(jpeg)
                if hash_actual != self._hash_ultima_captura:
                    captura_base64 = base64.b64encode(jpeg).decode("ascii")
                    self._hash_ultima_captura = hash_actual
                self._ultima_captura_pantalla = ahora
            except Exception:
                pass  # si falla la captura, se sigue registrando el resto de datos

        return {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "url_activa": url_activa,
            "apps_abiertas": apps_abiertas,
            "captura_base64": captura_base64,
        }

    def _hacer_ping_activo(self) -> bool:
        """Devuelve False si el servidor confirma que el examen ya ha
        finalizado; un fallo de red puntual no cuenta como finalizado, se
        reintenta en el siguiente ciclo. Quien llama decide que hacer con la
        respuesta (p.ej. si hay cola local pendiente, seguir vaciandola antes
        de detenerse del todo)."""
        try:
            activo = ping_sesion(self.base_url, self.sesion_id)
            self._ultima_red_ok = True
            return activo
        except ErrorAPI:
            self._ultima_red_ok = False
            return True

    def _intentar_enviar_lote(self, lote: list[dict]) -> bool:
        """Devuelve True si el envio tuvo exito (el buffer debe vaciarse)."""
        try:
            activo = enviar_lote(self.base_url, self.sesion_id, lote)
            self._ultima_red_ok = True
        except ErrorAPI:
            self._ultima_red_ok = False
            return False
        if not activo:
            self.detener()
            self.on_finalizado()
        return True

    def _drenar_varios_lotes_locales(self, maximo: int) -> bool:
        """Manda hasta `maximo` trozos seguidos de la cola local (en vez de
        uno solo) para poder ponerse al dia de verdad tras un corte: un solo
        trozo por chequeo nunca adelanta al ritmo de llegada de muestras
        nuevas. Para en cuanto la cola queda vacia o en cuanto un envio
        falla (seguimos sin red: no tiene sentido insistir ya mismo, se
        reintenta en el siguiente chequeo).

        El envio normal (sin backlog) no deja rastro en el log a proposito
        (seria una linea cada ~60s sin aportar nada); solo se registra aqui
        cuando hay algo que contar, para poder diagnosticar a distancia si
        la cola esta realmente bajando o solo pareciendolo."""
        pendientes_antes = len(cola_local.leer_pendientes())
        if pendientes_antes == 0:
            return True

        trozos_enviados = 0
        for _ in range(maximo):
            vacia = self._drenar_un_lote_local()
            if vacia:
                trozos_enviados += 1
                logging.info(
                    "Cola local vaciada: %d pendiente(s) al empezar, %d trozo(s) enviados",
                    pendientes_antes,
                    trozos_enviados,
                )
                return True
            if not self._ultima_red_ok:
                logging.info(
                    "Envio fallido (sin red) tras %d trozo(s); quedan %d pendiente(s)",
                    trozos_enviados,
                    len(cola_local.leer_pendientes()),
                )
                return False
            trozos_enviados += 1

        logging.info(
            "Rafaga de %d trozo(s) enviada; pasa de %d a %d pendiente(s)",
            trozos_enviados,
            pendientes_antes,
            len(cola_local.leer_pendientes()),
        )
        return False

    def _drenar_un_lote_local(self) -> bool:
        """Intenta mandar el siguiente trozo (hasta MUESTRAS_POR_LOTE) de la
        cola local en disco. Devuelve True si la cola queda vacia tras el
        intento (nada pendiente, se haya podido enviar o no habia nada que
        enviar)."""
        pendientes = cola_local.leer_pendientes()
        if not pendientes:
            return True
        trozo = pendientes[:MUESTRAS_POR_LOTE]
        try:
            enviar_lote(self.base_url, self.sesion_id, trozo)
            self._ultima_red_ok = True
        except ErrorAPI:
            self._ultima_red_ok = False
            return False  # seguimos sin red: se reintenta en el siguiente ciclo
        cola_local.quitar_primeras(len(trozo))
        return len(pendientes) <= len(trozo)
