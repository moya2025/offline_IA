#!/bin/bash
# Compila el servidor y copia las piezas que funcionan sin red. Uso: ./construir.sh <carpeta del programa> [linux]
# Antes: npm ci, y tener a mano estas dos cosas.
#   CSL     clon de github.com/citation-style-language con las carpetas styles y locales
#   LIENZO  paquete @napi-rs/canvas-win32-x64-msvc de npm, descomprimido
set -e
if [ "$#" -lt 1 ]; then echo "Uso: $0 <carpeta del programa> [linux]" >&2; exit 2; fi
if [ -z "${CSL:-}" ]; then echo "Define CSL con la ruta al repositorio de estilos y locales CSL." >&2; exit 2; fi
S="$(realpath -m -- "$CSL")"
D="$(realpath -m -- "$1")/app"
if [ -n "${LIENZO:-}" ]; then LZ="$(realpath -m -- "$LIENZO")"; else LZ=""; fi
cd "$(dirname "$0")"
if [ -z "$LZ" ]; then LZ="$PWD/node_modules/@napi-rs/canvas-win32-x64-msvc"; fi
for f in apa modern-language-association chicago-author-date harvard-cite-them-right iso690-author-date-es ieee nlm-citation-sequence; do
  if [ ! -f "$S/styles/$f.csl" ]; then echo "Falta el estilo: $S/styles/$f.csl" >&2; exit 2; fi
done
for f in locales-es-ES.xml locales-en-US.xml; do
  if [ ! -f "$S/locales/$f" ]; then echo "Falta el locale: $S/locales/$f" >&2; exit 2; fi
done
if [ "${2:-}" != linux ] && [ ! -f "$LZ/package.json" ]; then echo "Define LIENZO con la ruta al paquete canvas para Windows descomprimido." >&2; exit 2; fi
rm -rf "$D/vendor/wllama"; mkdir -p "$D/vendor/letras" "$D/vendor/pdfjs" "$D/vendor/csl" "$D/vendor/ocr" "$D/vendor/7z" "$D/vendor/web" "$D/vendor/pdf" "$D/node_modules/@napi-rs"
node construir.mjs "$D/servidor.mjs"
cp src/voz-proceso.cjs src/extraer.cjs "$D/"; cp src/inicio.mjs "$D/" 2>/dev/null || true
npx esbuild src/ui.js --bundle --format=iife --target=es2022 --minify --outfile=/tmp/ui.js --log-level=warning
python3 - "$D" <<'P'
import sys;h=open('src/ui.html',encoding='utf8').read();h=h.replace('/*CSS*/',open('src/ui.css',encoding='utf8').read()).replace('/*JS*/',open('/tmp/ui.js',encoding='utf8').read().replace('</script','<\\/script'));open(sys.argv[1]+'/pantalla.html','w',encoding='utf8').write(h)
P
P=node_modules/pdfjs-dist; cp $P/legacy/build/pdf.min.mjs $P/legacy/build/pdf.worker.min.mjs "$D/vendor/pdfjs/"; cp -r $P/cmaps $P/standard_fonts $P/wasm "$D/vendor/pdfjs/"
cp node_modules/7z-wasm/7zz.umd.js node_modules/7z-wasm/7zz.wasm node_modules/7z-wasm/License.txt node_modules/7z-wasm/unRarLicense.txt "$D/vendor/7z/"
cp node_modules/chart.js/dist/chart.umd.min.js "$D/vendor/web/chart.js"; cp node_modules/mermaid/dist/mermaid.min.js "$D/vendor/web/mermaid.js"; cp node_modules/d3/dist/d3.min.js "$D/vendor/web/d3.js"; cp node_modules/p5/lib/p5.min.js "$D/vendor/web/p5.js"; cp node_modules/@tailwindcss/browser/dist/index.global.js "$D/vendor/web/tailwind.js"
cp /usr/share/fonts/truetype/liberation/Liberation{Sans,Serif,Mono}-{Regular,Bold,Italic,BoldItalic}.ttf /usr/share/fonts/truetype/crosextra/Carlito-*.ttf "$D/vendor/pdf/"
for f in apa modern-language-association chicago-author-date harvard-cite-them-right iso690-author-date-es ieee nlm-citation-sequence; do cp "$S/styles/$f.csl" "$D/vendor/csl/"; done; cp "$S/locales/locales-es-ES.xml" "$S/locales/locales-en-US.xml" "$D/vendor/csl/"
for l in spa eng; do cp node_modules/@tesseract.js-data/$l/4.0.0_best_int/$l.traineddata.gz "$D/vendor/ocr/"; done
for m in $(node -e "const s=new Set(),v=n=>{if(s.has(n))return;s.add(n);const p=require('./node_modules/'+n+'/package.json');Object.keys(p.dependencies||{}).forEach(v)};v('tesseract.js');console.log([...s].join(' '))"); do mkdir -p "$D/node_modules/$m"; cp -r node_modules/$m/. "$D/node_modules/$m/"; done
rm -rf "$D"/node_modules/tesseract.js/{dist,docs,examples,tests,benchmarks} "$D"/node_modules/tesseract.js-core/*.wasm.js; find "$D/node_modules" -name '*.map' -delete
rm -rf "$D/node_modules/@napi-rs"; mkdir -p "$D/node_modules/@napi-rs"; cp -r node_modules/@napi-rs/canvas "$D/node_modules/@napi-rs/canvas"; if [ "${2:-}" = linux ]; then cp -r node_modules/@napi-rs/canvas-linux-x64-gnu "$D/node_modules/@napi-rs/"; else cp -r "$LZ" "$D/node_modules/@napi-rs/canvas-win32-x64-msvc"; fi
F=node_modules/@fontsource-variable; L="$D/vendor/letras"; cp $F/archivo/files/archivo-latin-standard-normal.woff2 $L/archivo.woff2; cp $F/archivo/files/archivo-latin-standard-italic.woff2 $L/archivo-cursiva.woff2
cp $F/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-normal.woff2 $L/atkinson.woff2; cp $F/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-italic.woff2 $L/atkinson-cursiva.woff2
cp $F/nunito/files/nunito-latin-wght-normal.woff2 $L/nunito.woff2; cp $F/nunito/files/nunito-latin-wght-italic.woff2 $L/nunito-cursiva.woff2; cp $F/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2 $L/bricolage.woff2
cp $F/literata/files/literata-latin-wght-normal.woff2 $L/literata.woff2; cp $F/literata/files/literata-latin-wght-italic.woff2 $L/literata-cursiva.woff2
for f in archivo atkinson-hyperlegible-next nunito bricolage-grotesque literata; do cp $F/$f/LICENSE "$L/LICENCIA-$f.txt"; done
