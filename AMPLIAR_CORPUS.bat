@echo off
chcp 65001 >nul
title Pluma - Buscar documentos
cd /d "%~dp0"
"motor\node.exe" --disable-warning=ExperimentalWarning "herramientas\ampliar_corpus.mjs" %*
pause
