@echo off
chcp 65001 >nul
title IA Offline - Descargar una IA mejor
cd /d "%~dp0"
"motor\node.exe" --disable-warning=ExperimentalWarning "herramientas\preparar.mjs" %*
pause
