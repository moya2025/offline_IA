@echo off
chcp 65001 >nul
title IA Offline
cd /d "%~dp0"
if not exist "motor\node.exe" goto falta
if not exist "app\servidor.mjs" goto falta
echo.
echo   Abriendo IA Offline en el navegador. No cierres esta ventana.
echo.
"motor\node.exe" --disable-warning=ExperimentalWarning "app\inicio.mjs"
if errorlevel 1 pause
exit /b
:falta
echo.
echo   Falta parte del programa.
echo   Pulsa el ZIP con el boton derecho, elige «Extraer todo» y abre
echo   INICIAR desde la carpeta que aparece.
echo.
pause
exit /b 1
