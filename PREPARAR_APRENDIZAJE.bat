@echo off
chcp 65001 >nul
title IA Offline - Aprendizaje
cd /d "%~dp0"
echo Exporta exclusivamente correcciones autorizadas a datos\aprendizaje\dataset.
echo No entrena el modelo ni envia informacion.
choice /c SN /n /m "Crear dataset local? S/N: "
if errorlevel 2 exit /b 0
"motor\node.exe" --disable-warning=ExperimentalWarning "herramientas\preparar_aprendizaje.mjs"
pause
