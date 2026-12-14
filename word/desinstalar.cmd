@echo off
chcp 65001 >nul
rem Quita GPapers para Word de este usuario.
reg delete "HKCU\Software\Microsoft\Office\16.0\WEF\Developer" /v "6f0c2a4e-8d1b-4b7e-9a35-3c2f1e9d7a10" /f >nul 2>&1
if exist "%LOCALAPPDATA%\GPapersWord\manifest.xml" del "%LOCALAPPDATA%\GPapersWord\manifest.xml"
echo.
echo  GPapers para Word se ha quitado. Cierra Word y vuelve a abrirlo.
echo.
pause
