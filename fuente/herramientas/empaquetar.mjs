// Prepara la carpeta para el ZIP: los archivos de más de 95 MB se parten y app/partes.json dice cómo volver a unirlos.
// Uso: node empaquetar.mjs <carpeta completa> <carpeta de salida>
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const [, , DE, A] = process.argv, TAM = 95e6, L = []; const ver = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? ver(path.join(d, e.name)) : [path.join(d, e.name)]);
let YA = [], T0 = 0; try { const p = path.join(A, 'app', 'partes.json'); YA = JSON.parse(fs.readFileSync(p, 'utf8')); T0 = fs.statSync(p).mtimeMs; } catch { }
for (const f of ver(DE)) { const r = path.relative(DE, f).split(path.sep).join('/'), o = path.join(A, r), n = fs.statSync(f).size; if (/^datos\//.test(r) || r === 'app/partes.json') continue; fs.mkdirSync(path.dirname(o), { recursive: true });
  if (n <= TAM) { fs.rmSync(o, { force: true }); try { fs.linkSync(f, o); } catch { fs.copyFileSync(f, o); } continue; }
  const v = YA.find(x => x.archivo === r && x.bytes === n); if (v && fs.existsSync(`${o}.p${String(v.partes).padStart(2, '0')}`) && fs.statSync(f).mtimeMs < T0) { L.push(v); continue; }   // ya estaba partido
  const h = crypto.createHash('sha256'), s = fs.openSync(f, 'r'), b = Buffer.alloc(5e6); let k = 0, q = 0, d = null; for (; ;) { const m = fs.readSync(s, b, 0, Math.min(b.length, TAM - q), null); if (!m) break; if (!d) { d = fs.openSync(`${o}.p${String(++k).padStart(2, '0')}`, 'w'); } fs.writeSync(d, b, 0, m); h.update(b.subarray(0, m)); q += m; if (q === TAM) { fs.closeSync(d); d = null; q = 0; } } if (d) fs.closeSync(d); fs.closeSync(s); L.push({ archivo: r, bytes: n, partes: k, tam: TAM, sha256: h.digest('hex') }); console.log(r, k, 'partes'); }
fs.mkdirSync(path.join(A, 'app'), { recursive: true }); fs.writeFileSync(path.join(A, 'app', 'partes.json'), JSON.stringify(L, null, 1)); console.log(L.length, 'archivos partidos');
