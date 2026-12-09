import os

# URL del panel/API en Vercel. Se puede sobreescribir con la variable de
# entorno WATCHMEN_API_BASE_URL para apuntar a un entorno de pruebas sin
# recompilar el .exe.
API_BASE_URL = os.environ.get("WATCHMEN_API_BASE_URL", "https://watchmen-nine.vercel.app")

INTERVALO_SEGUNDOS = 10

# Cada ciclo (INTERVALO_SEGUNDOS) se captura en local y se manda un "ping"
# ligero para que el profesor vea la conexion al segundo. Las capturas en si
# (URL + apps + pantalla) se agrupan y se mandan juntas cada MUESTRAS_POR_LOTE
# ciclos (6 x 10s = 1 minuto), para no hacer una subida de pantalla por
# separado cada 10 segundos.
MUESTRAS_POR_LOTE = 6

NAVEGADORES_SOPORTADOS = {"chrome.exe", "msedge.exe", "firefox.exe"}

ANCHO_MAXIMO_CAPTURA = 1280
CALIDAD_JPEG = 35

# Aunque la URL/apps se registran cada INTERVALO_SEGUNDOS, la captura de
# pantalla en si solo se vuelve a intentar como maximo cada este tiempo (y
# ademas solo se sube si cambio respecto a la anterior). Con varios
# profesores compartiendo el mismo almacenamiento gratuito, esto evita que
# un examen largo con una pantalla muy activa agote la cuota. El profesor
# puede elegir otro intervalo al crear el examen (web): esto es solo el
# valor de respaldo si la API no devuelve ninguno.
INTERVALO_MINIMO_CAPTURA_PANTALLA = 60

TEXTO_AVISO = (
    "Este examen esta supervisado. Mientras este programa se ejecute se "
    "registrara, cada 10 segundos:\n\n"
    "- La URL de la pagina activa en el navegador.\n"
    "- La lista de aplicaciones y ventanas abiertas.\n"
    "- Una captura de pantalla de todos tus monitores.\n\n"
    "Estos datos los vera unicamente el profesor de este examen."
)
