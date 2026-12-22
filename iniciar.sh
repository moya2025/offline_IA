#!/bin/sh
# Mac y Linux: necesita Node.js 24 o superior instalado en el equipo.
cd "$(dirname "$0")" && exec node --disable-warning=ExperimentalWarning app/servidor.mjs
