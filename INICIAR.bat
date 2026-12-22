@echo off
chcp 65001 >nul
title IA Offline - IA sin internet
cd /d "%~dp0"
if not exist "motor\node.exe" goto falta
echo.
echo   Abriendo IA Offline en el navegador. No cierres esta ventana.
echo.
"motor\node.exe" --disable-warning=ExperimentalWarning "app\servidor.mjs"
if errorlevel 1 pause
exit /b
:falta
echo   Falta motor\node.exe. Copia la carpeta completa al pendrive.
pause
exit /b 1
