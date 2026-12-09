# Script de ayuda para el cliente Watchmen: prepara el entorno, deja
# probar en vivo y genera el .exe, todo desde un menu.
#
# Para ejecutarlo (una sola vez por sesion de PowerShell, no hace falta
# cambiar la politica de ejecucion del sistema):
#
#   powershell -ExecutionPolicy Bypass -File .\watchmen.ps1
#
# O mas comodo todavia: haz doble clic en watchmen.bat.

Set-Location -Path $PSScriptRoot

$venvPython = ".\.venv\Scripts\python.exe"
$venvPip = ".\.venv\Scripts\pip.exe"
$venvPyinstaller = ".\.venv\Scripts\pyinstaller.exe"

function Preparar-Entorno {
    if (-not (Test-Path ".\.venv")) {
        Write-Host "Creando entorno virtual (.venv)..."
        python -m venv .venv
        if ($LASTEXITCODE -ne 0) { throw "No se pudo crear el entorno virtual. ¿Esta Python instalado y en el PATH?" }
    }

    Write-Host "Instalando dependencias (puede tardar la primera vez)..."
    & $venvPip install --no-cache-dir -r requirements.txt
    if ($LASTEXITCODE -ne 0) { throw "Fallo instalando las dependencias (requirements.txt)." }
}

function Probar-En-Vivo {
    Preparar-Entorno
    Write-Host ""
    Write-Host "Arrancando Watchmen. Cierra la ventana (o 'Salir' desde la bandeja) para volver a este menu."
    & $venvPython main.py
}

function Generar-Exe {
    Preparar-Entorno
    Write-Host "Instalando PyInstaller..."
    & $venvPip install --no-cache-dir pyinstaller
    if ($LASTEXITCODE -ne 0) { throw "Fallo instalando PyInstaller." }

    Write-Host "Generando el .exe (esto tarda un par de minutos)..."
    & $venvPyinstaller --onefile --windowed --name Watchmen --icon assets\watchmen.ico --add-data "assets;assets" --collect-all customtkinter main.py
    if ($LASTEXITCODE -ne 0) { throw "Fallo generando el .exe." }

    Write-Host ""
    Write-Host "Listo: dist\Watchmen.exe"
    Invoke-Item "dist"
}

while ($true) {
    Write-Host ""
    Write-Host "===== Watchmen - cliente del alumno ====="
    Write-Host "1) Probar en vivo (python main.py)"
    Write-Host "2) Generar el .exe"
    Write-Host "0) Salir"
    $opcion = Read-Host "Elige una opcion"

    try {
        switch ($opcion) {
            "1" { Probar-En-Vivo }
            "2" { Generar-Exe }
            "0" { exit }
            default { Write-Host "Opcion no valida." }
        }
    } catch {
        Write-Host ""
        Write-Host "ERROR: $($_.Exception.Message)" -ForegroundColor Red
    }
}
