"""Cliente HTTP hacia la API propia (Next.js en Vercel).

El .exe no lleva ninguna clave de Supabase: todo pasa por estos endpoints,
que son los unicos que conocen la clave de servicio (ver web/src/lib/
supabase/admin.ts en el panel). Ver el plan de arquitectura para el porque
de esta decision.
"""

from __future__ import annotations

import requests

from watchmen.config import INTERVALO_MINIMO_CAPTURA_PANTALLA

TIMEOUT_SEGUNDOS = 10


class ErrorAPI(Exception):
    """Error de negocio devuelto por la API (codigo invalido, examen
    finalizado, etc.), con el mensaje ya listo para mostrar al alumno."""


def _post(base_url: str, ruta: str, payload: dict) -> dict:
    try:
        respuesta = requests.post(f"{base_url}{ruta}", json=payload, timeout=TIMEOUT_SEGUNDOS)
    except requests.RequestException as exc:
        raise ErrorAPI("No se pudo conectar con el servidor. Comprueba tu conexion a internet.") from exc

    try:
        datos = respuesta.json()
    except ValueError:
        raise ErrorAPI("Respuesta inesperada del servidor.")

    if respuesta.status_code >= 400:
        raise ErrorAPI(datos.get("error", "Error desconocido"))

    return datos


def validar_examen(base_url: str, codigo_acceso: str) -> str:
    """Devuelve el examen_id si el codigo es valido y el examen esta activo."""
    datos = _post(base_url, "/api/examen/validar", {"codigo_acceso": codigo_acceso})
    return datos["examen_id"]


def iniciar_sesion(
    base_url: str, examen_id: str, nombre_alumno: str, hostname: str
) -> tuple[str, list[str], int, bool]:
    """Devuelve (sesion_id, palabras_clave, intervalo_captura_segundos,
    permite_sin_conexion) -- sesion_id se reutiliza si el alumno ya estaba
    conectado. Las palabras clave son las del profesor del examen (fijas +
    las suyas personalizadas) y se usan para decidir cuando vale la pena
    forzar una captura de pantalla fuera de turno. El intervalo y el permiso
    de seguir sin conexion los decide el profesor al crear el examen."""
    datos = _post(
        base_url,
        "/api/sesion/iniciar",
        {"examen_id": examen_id, "nombre_alumno": nombre_alumno, "hostname": hostname},
    )
    intervalo = datos.get("intervalo_captura_segundos")
    return (
        datos["sesion_id"],
        list(datos.get("palabras_clave") or []),
        int(intervalo) if intervalo else INTERVALO_MINIMO_CAPTURA_PANTALLA,
        bool(datos.get("permite_sin_conexion", False)),
    )


def ping_sesion(base_url: str, sesion_id: str) -> bool:
    """Aviso de vida minimo (sin datos): mantiene "ultima_conexion" al dia
    cada ciclo para que el profesor vea la conexion sin esperar al siguiente
    lote de capturas. Devuelve True si el examen sigue activo."""
    datos = _post(base_url, "/api/sesion/ping", {"sesion_id": sesion_id})
    return bool(datos.get("activo", False))


def enviar_lote(base_url: str, sesion_id: str, muestras: list[dict]) -> bool:
    """Envia de una vez las muestras (URL + apps + captura, cada una con su
    propio timestamp) acumuladas durante el ultimo minuto. Devuelve True si
    el examen sigue activo (si devuelve False, el llamador debe detener la
    monitorizacion)."""
    datos = _post(base_url, "/api/registro", {"sesion_id": sesion_id, "muestras": muestras})
    return bool(datos.get("activo", False))


def desconectar_sesion(base_url: str, sesion_id: str) -> None:
    """Avisa de un cierre voluntario (el alumno le da a "Salir"). Best-effort:
    si falla (sin red, timeout...) no se reintenta ni se bloquea el cierre,
    el profesor seguira viendo la desconexion por el aviso de 25s sin datos."""
    try:
        _post(base_url, "/api/sesion/desconectar", {"sesion_id": sesion_id})
    except ErrorAPI:
        pass
