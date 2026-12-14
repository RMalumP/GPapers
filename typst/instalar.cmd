@echo off
chcp 65001 >nul
rem GPapers para Typst: instala el paquete gpapers (Typst) y la extensión de VS Code, solo para tu usuario y sin permisos de administrador.
set "P=%APPDATA%\typst\packages\local\gpapers\0.1.0"
if not exist "%~dp0gpapers\0.1.0\lib.typ" (
  echo No encuentro la carpeta gpapers. Descomprime el zip entero y ejecuta este archivo desde la carpeta descomprimida.
  pause
  exit /b 1
)
if not exist "%P%" mkdir "%P%"
xcopy /y /q /e "%~dp0gpapers\0.1.0\*" "%P%\" >nul
if errorlevel 1 (
  echo No se pudo copiar el paquete a %P%.
  pause
  exit /b 1
)
echo  Paquete de Typst instalado: #import "@local/gpapers:0.1.0": *
where code >nul 2>&1
if errorlevel 1 (
  echo.
  echo  No encuentro VS Code. Instalalo desde code.visualstudio.com y vuelve a ejecutar este archivo,
  echo  o en VS Code: Extensiones - ... - Instalar desde VSIX - gpapers-typst.vsix
) else (
  call code --install-extension "%~dp0gpapers-typst.vsix" --force >nul
  call code --install-extension myriad-dreamin.tinymist >nul
  echo  Extensiones de VS Code instaladas: GPapers para Typst y Tinymist (Typst con vista previa).
)
echo.
echo  Para empezar: en VS Code, Archivo - Abrir carpeta (la de tu documento de Word),
echo  Ctrl+Mayus+P - "GPapers: nuevo main.typ desde un documento de Word".
echo  Mas detalles en LEEME.txt.
echo.
pause
