@echo off
chcp 65001 >nul
title IA Offline - Diagnostico
cd /d "%~dp0"
if not exist "motor\node.exe" (
  echo Falta el motor. Extrae el ZIP completo.
  pause
  exit /b 1
)
"motor\node.exe" --disable-warning=ExperimentalWarning "herramientas\probar_ia.mjs"
pause
