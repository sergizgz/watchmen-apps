# Watchmen - cliente del alumno

Cliente de escritorio (Windows) que el alumno ejecuta durante un examen.
Habla con la API del panel (en `../web`), nunca directamente con Supabase:
ver el plan de arquitectura para el porque de esta decision.

Solo funciona en Windows (usa `uiautomation`, que es especifico de Windows
para leer la barra de direcciones del navegador). No se puede ejecutar ni
probar en macOS/Linux.

## Desarrollo

Mas facil: doble clic en `watchmen.bat` (abre un menu para probar en vivo o
generar el .exe, sin escribir comandos). Lo de abajo es lo mismo a mano.

```bash
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python main.py
```

Para probar contra un entorno distinto al de produccion (p. ej. `next dev`
en local), antes de lanzarlo:

```bash
set WATCHMEN_API_BASE_URL=http://localhost:3000
python main.py
```

## Generar el .exe

```bash
pip install pyinstaller
pyinstaller --onefile --windowed --name Watchmen --icon assets\watchmen.ico --add-data "assets;assets" --collect-all customtkinter main.py
```

El ejecutable queda en `dist/Watchmen.exe`. `--collect-all customtkinter` es
necesario: sin el, el .exe arranca pero falla al no encontrar los temas/
fuentes de customtkinter. `--icon` pone el icono del propio .exe en el
explorador de Windows; `--add-data "assets;assets"` empaqueta dentro del
.exe la carpeta `assets/` (el icono que se usa en la ventana y en la
bandeja), que si no, no se encontraria en tiempo de ejecucion.

`--windowed` evita que se abra una consola detras de la ventana. El .exe no
esta firmado (ver plan): la primera vez que se ejecute en cada PC, Windows
SmartScreen mostrara un aviso -> "Mas informacion" -> "Ejecutar de todas
formas".

## Estructura

- `watchmen.ps1` / `watchmen.bat` - menu para probar en vivo o generar el .exe.
- `main.py` - orquesta el flujo completo.
- `watchmen/config.py` - URL de la API, intervalo, navegadores soportados.
- `watchmen/ui.py` - pantalla inicial (aviso + nombre + codigo).
- `watchmen/api_client.py` - llamadas HTTP a la API.
- `watchmen/captura.py` - captura de pantalla, ventanas abiertas, URL del navegador.
- `watchmen/monitor.py` - bucle periodico en segundo plano.
- `watchmen/tray.py` - icono en la bandeja del sistema.

## Limitaciones conocidas (aceptadas en el diseno)

- Deteccion de URL del navegador: "best effort" via UIAutomation. Puede no
  funcionar en todas las versiones/idiomas de Chrome, Edge o Firefox. Si
  falla, simplemente no se envia `url_activa` ese ciclo (no rompe nada mas).
- Si el alumno mata el proceso desde el Administrador de Tareas, no hay
  forma de impedirlo: el panel del profesor lo detecta (sesion en rojo a
  los 45s sin datos), no se previene activamente.
