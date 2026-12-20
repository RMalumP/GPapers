@echo off
chcp 65001 >nul
rem GPaper para Word: copia el manifiesto a tu carpeta de usuario y lo registra en Word (solo para tu usuario, sin permisos de administrador).
set "D=%LOCALAPPDATA%\GPapersWord"
if not exist "%D%" mkdir "%D%"
copy /y "%~dp0manifest.xml" "%D%\manifest.xml" >nul
if errorlevel 1 (
  echo No encuentro manifest.xml. Descomprime el zip entero y ejecuta este archivo desde la carpeta descomprimida.
  pause
  exit /b 1
)
rem La cache de complementos de Office guarda el manifiesto viejo: si no se vacia, la pestana GPaper puede no salir o desaparecer al reabrir Word.
tasklist /fi "imagename eq WINWORD.EXE" | find /i "WINWORD.EXE" >nul && (
  echo Cierra Word del todo y pulsa una tecla para seguir.
  pause >nul
)
rem Solo los manifiestos guardados: la carpeta webview2 (los datos y sesiones de los complementos) no se toca.
set "W=%LOCALAPPDATA%\Microsoft\Office\16.0\Wef"
if exist "%W%" (
  for /d %%F in ("%W%\*") do if /i not "%%~nxF"=="webview2" rd /s /q "%%F" 2>nul
  del /q "%W%\*" 2>nul
)
reg add "HKCU\Software\Microsoft\Office\16.0\WEF\Developer" /v "6f0c2a4e-8d1b-4b7e-9a35-3c2f1e9d7a10" /t REG_SZ /d "%D%\manifest.xml" /f >nul
if errorlevel 1 (
  echo No se pudo registrar el complemento en Word.
  pause
  exit /b 1
)
echo.
echo  GPaper para Word esta instalado.
echo.
echo  1. Cierra Word del todo y vuelve a abrirlo.
echo  2. Pulsa el boton GPaper de la pestana Inicio.
echo     Si no lo ves: Inicio - Complementos - Mas complementos - Mis complementos - Complementos de desarrollador - GPaper.
echo.
pause
