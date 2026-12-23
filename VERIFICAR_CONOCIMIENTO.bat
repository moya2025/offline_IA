@echo off
chcp 65001 >nul
cd /d "%~dp0"
title IA Offline - Verificar conocimiento
if not exist "motor\node.exe" (
  echo Falta el motor. Descomprime el ZIP completo.
  pause
  exit /b 1
)
"motor\node.exe" --disable-warning=ExperimentalWarning "herramientas\verificar_conocimiento.mjs" %*
pause
