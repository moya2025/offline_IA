// Une el servidor en un solo archivo. Las librerías que leen tablas propias al arrancar usan su variante incrustada.
import { build } from 'esbuild'; import path from 'node:path'; import fs from 'node:fs';
const [, , salida] = process.argv;
await build({ entryPoints: ['src/servidor.mjs'], bundle: true, platform: 'node', format: 'esm', target: 'node24', external: ['tesseract.js', '@napi-rs/canvas'], minifySyntax: true, minifyWhitespace: true, legalComments: 'none', outfile: salida, logLevel: 'warning',
  banner: { js: "import{createRequire as __cr}from'node:module';const require=__cr(import.meta.url);import{fileURLToPath as __fu}from'node:url';import{dirname as __dn}from'node:path';const __filename=__fu(import.meta.url),__dirname=__dn(__filename);" },
  plugins: [{ name: 'tablas', setup(b) { b.onLoad({ filter: /binaryTrie\.node\.js$/ }, a => ({ contents: fs.readFileSync(a.path.replace('.node.js', '.browser.js'), 'utf8'), loader: 'js', resolveDir: path.dirname(a.path) })); } }] });
