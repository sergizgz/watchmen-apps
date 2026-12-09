"""Cliente HTTP hacia la API propia (Next.js en Vercel).

El .exe no lleva ninguna clave de Supabase: todo pasa por estos endpoints,
que son los unicos que conocen la clave de servicio (ver web/src/lib/
supabase/admin.ts en el panel). Ver el plan de arquitectura para el porque
de esta decision.
"""

from __future__ import annotations

import requests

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


def iniciar_sesion(base_url: str, examen_id: str, nombre_alumno: str, hostname: str) -> str:
    """Devuelve el sesion_id (reutilizado si el alumno ya estaba conectado)."""
    datos = _post(
        base_url,
        "/api/sesion/iniciar",
        {"examen_id": examen_id, "nombre_alumno": nombre_alumno, "hostname": hostname},
    )
    return datos["sesion_id"]


def enviar_registro(
    base_url: str,
    sesion_id: str,
    url_activa: str | None,
    apps_abiertas: list[str],
    captura_base64: str | None,
) -> bool:
    """Envia un registro periodico. Devuelve True si el examen sigue activo
    (si devuelve False, el llamador debe detener la monitorizacion)."""
    payload = {
        "sesion_id": sesion_id,
        "url_activa": url_activa,
        "apps_abiertas": apps_abiertas,
    }
    if captura_base64:
        payload["captura_base64"] = captura_base64

    datos = _post(base_url, "/api/registro", payload)
    return bool(datos.get("activo", False))


def desconectar_sesion(base_url: str, sesion_id: str) -> None:
    """Avisa de un cierre voluntario (el alumno le da a "Salir"). Best-effort:
    si falla (sin red, timeout...) no se reintenta ni se bloquea el cierre,
    el profesor seguira viendo la desconexion por el aviso de 25s sin datos."""
    try:
        _post(base_url, "/api/sesion/desconectar", {"sesion_id": sesion_id})
    except ErrorAPI:
        pass
