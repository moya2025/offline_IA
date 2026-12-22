#!/bin/bash
# Compila el servidor y copia las piezas que funcionan sin red. Uso: ./construir.sh <carpeta del programa>
set -e; cd "$(dirname "$0")"; D="$1/app"; mkdir -p "$D/vendor/letras" "$D/vendor/pdfjs" "$D/vendor/csl" "$D/vendor/ocr" "$D/node_modules"
npx esbuild src/servidor.mjs --bundle --platform=node --format=esm --target=node24 --external:tesseract.js --minify-syntax --outfile="$D/servidor.mjs" --log-level=warning --banner:js="import{createRequire as __cr}from'node:module';const require=__cr(import.meta.url);import{fileURLToPath as __fu}from'node:url';import{dirname as __dn}from'node:path';const __filename=__fu(import.meta.url),__dirname=__dn(__filename);"
npx esbuild src/ui.js --bundle --format=iife --target=es2022 --minify --outfile=/tmp/ui.js --log-level=warning
python3 - "$D" <<'P'
import sys;h=open('src/ui.html',encoding='utf8').read();h=h.replace('/*CSS*/',open('src/ui.css',encoding='utf8').read()).replace('/*JS*/',open('/tmp/ui.js',encoding='utf8').read().replace('</script','<\\/script'));open(sys.argv[1]+'/pantalla.html','w',encoding='utf8').write(h)
P
P=node_modules/pdfjs-dist; cp $P/legacy/build/pdf.min.mjs $P/legacy/build/pdf.worker.min.mjs "$D/vendor/pdfjs/"; mkdir -p "$D/vendor/wllama/wasm"; cp node_modules/@wllama/wllama/esm/index.min.js "$D/vendor/wllama/index.mjs"; cp node_modules/@wllama/wllama/esm/wasm/wllama.wasm "$D/vendor/wllama/wasm/"
cp -r $P/cmaps $P/standard_fonts $P/wasm "$D/vendor/pdfjs/"
S=/home/claude/citation-style-language; for f in apa modern-language-association chicago-author-date harvard-cite-them-right iso690-author-date-es ieee nlm-citation-sequence; do cp $S/styles/$f.csl "$D/vendor/csl/"; done; cp $S/locales/locales-es-ES.xml $S/locales/locales-en-US.xml "$D/vendor/csl/"
for l in spa eng; do cp node_modules/@tesseract.js-data/$l/4.0.0_best_int/$l.traineddata.gz "$D/vendor/ocr/"; done
for m in $(node -e "const s=new Set(),v=n=>{if(s.has(n))return;s.add(n);const p=require('./node_modules/'+n+'/package.json');Object.keys(p.dependencies||{}).forEach(v)};v('tesseract.js');console.log([...s].join(' '))"); do mkdir -p "$D/node_modules/$m"; cp -r node_modules/$m/. "$D/node_modules/$m/"; done
rm -rf "$D"/node_modules/tesseract.js/{dist,docs,examples,tests,benchmarks} "$D"/node_modules/tesseract.js-core/*.wasm.js; find "$D/node_modules" -name '*.map' -delete

F=node_modules/@fontsource-variable; L="$D/vendor/letras"; cp $F/archivo/files/archivo-latin-standard-normal.woff2 $L/archivo.woff2; cp $F/archivo/files/archivo-latin-standard-italic.woff2 $L/archivo-cursiva.woff2
cp $F/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-normal.woff2 $L/atkinson.woff2; cp $F/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-italic.woff2 $L/atkinson-cursiva.woff2
cp $F/nunito/files/nunito-latin-wght-normal.woff2 $L/nunito.woff2; cp $F/nunito/files/nunito-latin-wght-italic.woff2 $L/nunito-cursiva.woff2; cp $F/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2 $L/bricolage.woff2
cp $F/literata/files/literata-latin-wght-normal.woff2 $L/literata.woff2; cp $F/literata/files/literata-latin-wght-italic.woff2 $L/literata-cursiva.woff2
for f in archivo atkinson-hyperlegible-next nunito bricolage-grotesque literata; do cp $F/$f/LICENSE "$L/LICENCIA-$f.txt"; done
