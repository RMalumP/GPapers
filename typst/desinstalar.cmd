@echo off
chcp 65001 >nul
rem Quita GPapers para Typst de este usuario.
if exist "%APPDATA%\typst\packages\local\gpapers\0.1.0" rmdir /s /q "%APPDATA%\typst\packages\local\gpapers\0.1.0"
where code >nul 2>&1
if not errorlevel 1 call code --uninstall-extension gpapers.gpapers >nul 2>&1
echo.
echo  GPapers para Typst se ha quitado (Tinymist se queda: quitalo desde VS Code si no lo usas).
echo.
pause
