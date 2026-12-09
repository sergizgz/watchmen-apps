import os

# URL del panel/API en Vercel. Se puede sobreescribir con la variable de
# entorno WATCHMEN_API_BASE_URL para apuntar a un entorno de pruebas sin
# recompilar el .exe.
API_BASE_URL = os.environ.get("WATCHMEN_API_BASE_URL", "https://watchmen-nine.vercel.app")

INTERVALO_SEGUNDOS = 30

NAVEGADORES_SOPORTADOS = {"chrome.exe", "msedge.exe", "firefox.exe"}

ANCHO_MAXIMO_CAPTURA = 1920
CALIDAD_JPEG = 50

TEXTO_AVISO = (
    "Este examen esta supervisado. Mientras este programa se ejecute se "
    "registrara, cada 30 segundos:\n\n"
    "- La URL de la pagina activa en el navegador.\n"
    "- La lista de aplicaciones y ventanas abiertas.\n"
    "- Una captura de pantalla de todos tus monitores.\n\n"
    "Estos datos los vera unicamente el profesor de este examen."
)
