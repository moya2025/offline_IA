// Lectura de formatos. Devuelve { trozos:[{lugar,texto}], avisos:[], pendienteOcr:[paginas], csl:[...] }
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { pathToFileURL } from 'node:url';
import JSZip from 'jszip'; import mammoth from 'mammoth'; import WordExtractor from 'word-extractor';
import { RAIZ, DATOS, nuevoId, ajustes } from './base.mjs';
import { bibtex, ris } from './citas.mjs';

const ext = n => path.extname(n).slice(1).toLowerCase();
const AUDIO = ['mp3', 'wav', 'm4a', 'ogg', 'opus', 'flac', 'aac', 'wma', 'amr'], VIDEO = ['mp4', 'mkv', 'mov', 'avi', 'webm', 'wmv', 'm4v', 'mpg', 'mpeg', '3gp'];
const IMAGEN = ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif', 'tif', 'tiff'];
const PLANO = ['txt', 'md', 'markdown', 'log', 'tex', 'py', 'js', 'ts', 'css', 'sql', 'yaml', 'yml', 'ini', 'r', 'java', 'c', 'cpp', 'sh'];
export const FORMATOS = { texto: ['pdf', 'docx', 'doc', 'odt', 'rtf', 'epub', 'pptx', 'odp', 'xlsx', 'ods', 'csv', 'tsv', 'html', 'htm', 'mhtml', 'xml', 'json', 'ipynb', 'eml', 'srt', 'vtt', ...PLANO], citas: ['bib', 'ris', 'nbib'], imagen: IMAGEN, audio: AUDIO, video: VIDEO, paquete: ['zip'] };

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ntilde: 'ñ', aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', Ntilde: 'Ñ', laquo: '«', raquo: '»', mdash: '—', ndash: '–', hellip: '…', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', iquest: '¿', iexcl: '¡', uuml: 'ü', ordm: 'º', ordf: 'ª' };
export const entidades = s => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => { if (e[0] === '#') { const n = /x/i.test(e[1]) ? parseInt(e.slice(2), 16) : +e.slice(1); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m; } return ENT[e] ?? m; });
export const deHtml = h => entidades(h.replace(/<(script|style|head|noscript|svg)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ')
  .replace(/<h([1-6])[^>]*>/gi, (_, n) => '\n\n' + '#'.repeat(+n) + ' ').replace(/<li[^>]*>/gi, '\n- ').replace(/<\/(p|div|h\d|li|tr|section|article|blockquote|table)>|<br\s*\/?>/gi, '\n').replace(/<\/t[dh]>/gi, ' | ').replace(/<[^>]+>/g, '')).replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
const deXml = (x, parrafo) => entidades(x.replace(parrafo, '\n').replace(/<[^>]+>/g, '')).replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
function texto(buf) {
  if (buf[0] === 0xff && buf[1] === 0xfe) return new TextDecoder('utf-16le').decode(buf);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { return new TextDecoder('windows-1252').decode(buf); }
}
function rtf(s) {
  s = s.replace(/\{\\\*?\\?(fonttbl|colortbl|stylesheet|info|pict|generator|listtable|listoverridetable|rsidtbl)[\s\S]*?\}\s*\}/g, '');
  return s.replace(/\\u(-?\d+)\s?(\\'[0-9a-f]{2}|\?)?/g, (_, n) => String.fromCharCode((+n + 65536) % 65536))
    .replace(/\\'([0-9a-f]{2})/gi, (_, h) => new TextDecoder('windows-1252').decode(Uint8Array.of(parseInt(h, 16))))
    .replace(/\\(par|line|sect|page)\b ?/g, '\n').replace(/\\tab\b ?/g, ' ').replace(/\\[a-z]+-?\d* ?/gi, '').replace(/[{}]/g, '').replace(/\\([\\{}])/g, '$1').trim();
}
const LIM_ZIP = 1.5e9, LIM_ENTRADA = 400e6;
async function abrirZip(buf) {
  const z = await JSZip.loadAsync(buf); let total = 0;
  for (const f of Object.values(z.files)) total += f._data?.uncompressedSize || 0;
  if (total > LIM_ZIP) throw new Error('El paquete ocupa demasiado al descomprimirse (más de 1,5 GB).');
  return z;
}
const orden = (a, b) => a.localeCompare(b, 'en', { numeric: true });

let pdfjs;
async function pdf(buf) {
  if (!pdfjs) {
    globalThis.DOMMatrix ??= class { constructor() { this.a = this.d = 1; this.b = this.c = this.e = this.f = 0; } };
    globalThis.Path2D ??= class { }; globalThis.ImageData ??= class { };
    const b = path.join(import.meta.dirname, 'vendor', 'pdfjs');
    const cw = console.warn; console.warn = () => { }; try { pdfjs = await import(pathToFileURL(path.join(b, 'pdf.min.mjs')).href); } finally { console.warn = cw; }
    pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(path.join(b, 'pdf.worker.min.mjs')).href;
  }
  const v = path.join(import.meta.dirname, 'vendor', 'pdfjs') + path.sep;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), verbosity: 0, isEvalSupported: false, cMapUrl: v + 'cmaps' + path.sep, cMapPacked: true, standardFontDataUrl: v + 'standard_fonts' + path.sep, useSystemFonts: false }).promise;
  const trozos = [], vacias = []; let meta = {};
  try { meta = (await doc.getMetadata()).info || {}; } catch { }
  for (let i = 1; i <= doc.numPages; i++) {
    const p = await doc.getPage(i), c = await p.getTextContent(); let t = '', y = null;
    for (const it of c.items) { if (it.str === undefined) continue; const ny = Math.round(it.transform[5]); if (y !== null && Math.abs(ny - y) > 2 && !t.endsWith('\n')) t += '\n'; t += it.str; if (it.hasEOL) t += '\n'; y = ny; }
    t = t.replace(/(\p{L})-\n(\p{Ll})/gu, '$1$2').replace(/([^\n.:;!?])\n(?=[\p{Ll}(])/gu, '$1 ').trim();
    if (t.replace(/\s/g, '').length < 25) vacias.push(i); else trozos.push({ lugar: `p. ${i}`, texto: t });
    p.cleanup();
  }
  const paginas = doc.numPages; await doc.destroy();
  return { trozos, pendienteOcr: vacias, meta: { titulo: meta.Title, autor: meta.Author }, paginas };
}

export function ejecutar(bin, args, { tiempo = 4 * 3600e3, cwd } = {}) {
  return new Promise((ok, mal) => {
    const p = spawn(bin, args, { windowsHide: true, cwd, stdio: ['ignore', 'pipe', 'pipe'] }); let out = '', err = '';
    const t = setTimeout(() => p.kill(), tiempo);
    p.stdout.on('data', d => out += d); p.stderr.on('data', d => err = (err + d).slice(-4000));
    p.on('error', e => { clearTimeout(t); mal(new Error(`No se pudo ejecutar ${path.basename(bin)}: ${e.message}`)); });
    p.on('close', c => { clearTimeout(t); c === 0 ? ok(out) : mal(new Error(`${path.basename(bin)} terminó con error ${c}: ${err.slice(-400)}`)); });
  });
}
const WIN = process.platform === 'win32';
export function buscarBin(nombre) {
  const n = WIN ? nombre + '.exe' : nombre, dir = path.join(RAIZ, 'motor');
  const ver = (d, prof) => { let l = []; try { l = fs.readdirSync(d, { withFileTypes: true }); } catch { return null; }
    for (const e of l) if (e.isFile() && e.name === n) return path.join(d, e.name);
    if (prof) for (const e of l) if (e.isDirectory()) { const r = ver(path.join(d, e.name), prof - 1); if (r) return r; } return null; };
  const r = ver(dir, 4); if (r) return r;
  for (const d of (process.env.PATH || '').split(path.delimiter)) if (d && fs.existsSync(path.join(d, n))) return path.join(d, n);
  return null;
}
export function modeloVoz() {
  const d = path.join(RAIZ, 'modelos', 'voz'); let l = []; try { l = fs.readdirSync(d).filter(x => x.endsWith('.bin')); } catch { }
  const a = ajustes().modeloVoz; return l.length ? path.join(d, l.includes(a) ? a : l.sort()[l.length - 1]) : null;
}
export async function transcribir(archivo, idioma = 'es') {
  const ff = buscarBin('ffmpeg'), wh = buscarBin('whisper-cli'), mod = modeloVoz();
  if (!wh || !mod) throw new Error('Para transcribir audio y vídeo falta añadir whisper al pendrive (mira el README).');
  const base = path.join(DATOS, 'temporal', nuevoId()), wav = base + '.wav';
  try {
    if (!ff) { if (ext(archivo) !== 'wav') throw new Error('Falta ffmpeg en el pendrive para leer este audio o vídeo.'); fs.copyFileSync(archivo, wav); }
    else await ejecutar(ff, ['-y', '-v', 'error', '-i', archivo, '-vn', '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', wav]);
    await ejecutar(wh, ['-m', mod, '-f', wav, '-l', idioma, '-oj', '-of', base, '-np']);
    const j = JSON.parse(fs.readFileSync(base + '.json', 'utf8'));
    return (j.transcription || []).map(s => ({ ms: s.offsets.from, texto: s.text.trim() })).filter(s => s.texto);
  } finally { for (const f of [wav, base + '.json']) fs.rmSync(f, { force: true }); }
}
const reloj = ms => { const s = Math.floor(ms / 1000), h = Math.floor(s / 3600); return (h ? h + ':' : '') + String(Math.floor(s / 60) % 60).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };

let ocrW;
export async function ocr(img) {
  if (!ocrW) ocrW = (async () => {
    const { createWorker } = (await import('tesseract.js')).default, lang = path.join(import.meta.dirname, 'vendor', 'ocr');
    return createWorker(['spa', 'eng'], 1, { langPath: lang, cachePath: lang, cacheMethod: 'none', gzip: true });
  })().catch(e => { ocrW = null; throw e; });
  const w = await ocrW; return (await w.recognize(img)).data.text.trim();
}
export const cerrarOcr = async () => { if (ocrW) { const w = await ocrW; ocrW = null; await w.terminate(); } };

export async function leer(archivo, nombre, prof = 0, avisar = () => { }) {
  const e = ext(nombre), buf = () => fs.readFileSync(archivo), R = (trozos, x = {}) => ({ trozos: trozos.filter(t => t.texto?.trim()), avisos: [], ...x });
  if (AUDIO.includes(e) || VIDEO.includes(e)) {
    avisar('Transcribiendo el audio (puede tardar tanto como dura la grabación)…');
    const t = [], avisos = []; let act = null, seg = [], fallo = null;
    try { seg = await transcribir(archivo, ajustes().idioma); } catch (er) { if (!VIDEO.includes(e)) throw er; fallo = er; avisos.push('Sin transcripción del audio: ' + er.message); }
    for (const s of seg) { if (!act || s.ms - act.ms > 60000) { act = { ms: s.ms, lugar: 'min ' + reloj(s.ms), texto: '' }; t.push(act); } act.texto += ' ' + s.texto; }
    if (VIDEO.includes(e)) {
      avisar('Leyendo el texto que aparece en pantalla…'); const dir = path.join(DATOS, 'temporal', nuevoId()); fs.mkdirSync(dir);
      try {
        await ejecutar(buscarBin('ffmpeg'), ['-v', 'error', '-i', archivo, '-vf', "select='eq(n,0)+gt(scene,0.25)',scale='min(1600,iw)':-2", '-fps_mode', 'vfr', '-frames:v', '40', path.join(dir, '%03d.png')]);
        let previo = ''; for (const f of fs.readdirSync(dir).sort()) { const x = await ocr(path.join(dir, f)); if (x.length > 40 && x !== previo) t.push({ lugar: 'pantalla ' + +f.slice(0, 3), texto: x }); previo = x; }
      } catch (er) { avisos.push('No se pudo leer el texto en pantalla: ' + er.message); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
      if (!t.length && fallo) throw fallo;
    }
    return R(t, { avisos });
  }
  if (IMAGEN.includes(e)) { avisar('Leyendo el texto de la imagen…'); const t = await ocr(archivo); return R([{ lugar: 'imagen', texto: t }], { avisos: t ? [] : ['La imagen no tiene texto legible. Escribe tú una descripción para poder aprenderla.'] }); }
  if (e === 'pdf') { const p = await pdf(buf()); return R(p.trozos, { pendienteOcr: p.pendienteOcr, meta: p.meta, avisos: p.pendienteOcr.length ? [`${p.pendienteOcr.length} de ${p.paginas} páginas son imagen escaneada.`] : [] }); }
  if (e === 'docx') { const r = await mammoth.convertToHtml({ buffer: buf() }, { convertImage: mammoth.images.imgElement(async () => ({ src: '' })) }); return R([{ lugar: '', texto: deHtml(r.value) }]); }
  if (e === 'doc') { const d = buf(); if (/^(MIME-Version|Date:|From:|Message-ID)/i.test(d.subarray(0, 40).toString('latin1')) || d.subarray(0, 300).toString('latin1').includes('<html')) return R([{ lugar: '', texto: correo(texto(d)) }]); const x = await new WordExtractor().extract(d); return R([{ lugar: '', texto: x.getBody() + '\n' + x.getFootnotes() }]); }
  if (e === 'rtf') return R([{ lugar: '', texto: rtf(buf().toString('latin1')) }]);
  if (['odt', 'odp', 'ods'].includes(e)) { const z = await abrirZip(buf()); return R([{ lugar: '', texto: deXml(await z.file('content.xml').async('string'), /<\/text:(p|h)>/g) }]); }
  if (e === 'pptx') { const z = await abrirZip(buf()), t = []; for (const n of Object.keys(z.files).filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort(orden)) { const i = n.match(/\d+/)[0], nota = z.file(`ppt/notesSlides/notesSlide${i}.xml`); t.push({ lugar: 'diap. ' + i, texto: deXml(await z.file(n).async('string'), /<\/a:p>/g) + (nota ? '\nNotas: ' + deXml(await nota.async('string'), /<\/a:p>/g) : '') }); } return R(t); }
  if (e === 'xlsx') {
    const z = await abrirZip(buf()), ss = z.file('xl/sharedStrings.xml'), comp = ss ? [...(await ss.async('string')).matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m => deXml(m[1], /$^/g)) : [], t = [];
    const hojas = [...(await z.file('xl/workbook.xml').async('string')).matchAll(/<sheet [^>]*name="([^"]*)"/g)].map(m => entidades(m[1]));
    let k = 0; for (const n of Object.keys(z.files).filter(n => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort(orden)) {
      const x = await z.file(n).async('string'); const filas = [...x.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)].slice(0, 5000).map(r => [...r[1].matchAll(/<c([^>]*)>([\s\S]*?)<\/c>/g)].map(c => { const v = c[2].match(/<v>([\s\S]*?)<\/v>/)?.[1]; return /t="s"/.test(c[1]) ? comp[+v] : /t="inlineStr"/.test(c[1]) ? deXml(c[2], /$^/g) : v ?? ''; }).join(' | '));
      t.push({ lugar: 'hoja ' + (hojas[k++] || k), texto: filas.join('\n') });
    } return R(t);
  }
  if (e === 'epub') { const z = await abrirZip(buf()), opfN = (await z.file('META-INF/container.xml').async('string')).match(/full-path="([^"]+)"/)[1], opf = await z.file(opfN).async('string'), man = {}, t = []; for (const m of opf.matchAll(/<item\s[^>]*>/g)) man[m[0].match(/\bid="([^"]+)"/)?.[1]] = m[0].match(/href="([^"]+)"/)?.[1]; let i = 0; for (const m of opf.matchAll(/<itemref[^>]*idref="([^"]+)"/g)) { const f = z.file(path.posix.join(path.posix.dirname(opfN), decodeURIComponent(man[m[1]] || ''))); if (f) t.push({ lugar: 'cap. ' + ++i, texto: deHtml(await f.async('string')) }); } return R(t); }
  if (e === 'zip') {
    if (prof >= 2) return R([], { avisos: ['Paquete dentro de paquete demasiado profundo: no se abre.'] });
    const z = await abrirZip(buf()), t = [], av = [], csl = [];
    for (const f of Object.values(z.files)) {
      if (f.dir || /(^|\/)(\.|__MACOSX)/.test(f.name)) continue;
      if (!todos.has(ext(f.name))) { av.push('Sin leer (formato no compatible): ' + f.name); continue; }
      if ((f._data?.uncompressedSize || 0) > LIM_ENTRADA) { av.push('Demasiado grande dentro del paquete: ' + f.name); continue; }
      const tmp = path.join(DATOS, 'temporal', nuevoId() + '.' + ext(f.name)); fs.writeFileSync(tmp, await f.async('nodebuffer'));
      try { avisar('Abriendo ' + f.name); const r = await leer(tmp, f.name, prof + 1, avisar); for (const x of r.trozos) t.push({ lugar: f.name + (x.lugar ? ', ' + x.lugar : ''), texto: x.texto }); av.push(...r.avisos.map(a => f.name + ': ' + a)); csl.push(...(r.csl || [])); if (r.pendienteOcr?.length) av.push(f.name + ': tiene páginas escaneadas; cárgalo suelto para leerlas.'); }
      catch (er) { av.push(f.name + ': ' + er.message); } finally { fs.rmSync(tmp, { force: true }); }
    } return R(t, { avisos: av, csl });
  }
  const s = texto(buf());
  if (e === 'bib') return R([], { csl: bibtex(s) }); if (e === 'ris' || e === 'nbib') return R([], { csl: ris(s) });
  if (['html', 'htm'].includes(e)) return R([{ lugar: '', texto: deHtml(s) }]);
  if (['eml', 'mhtml'].includes(e)) return R([{ lugar: '', texto: correo(s) }]);
  if (e === 'xml') return R([{ lugar: '', texto: deXml(s, /<\/[^>]+>/g) }]);
  if (e === 'ipynb') return R([{ lugar: '', texto: JSON.parse(s).cells.map(c => [].concat(c.source).join('')).join('\n\n') }]);
  if (['srt', 'vtt'].includes(e)) return R([{ lugar: 'subtítulos', texto: s.replace(/^WEBVTT.*$/m, '').replace(/^\d+\s*$/gm, '').replace(/^.*-->.*$/gm, '').replace(/<[^>]+>/g, '').replace(/\n+/g, ' ') }]);
  if (!todos.has(e) && s.slice(0, 2000).includes('\u0000')) throw new Error(`No sé leer archivos .${e}`);
  return R([{ lugar: '', texto: s }]);
}
function correo(s) {
  const lim = s.match(/boundary="?([^"\r\n;]+)/i)?.[1], partes = lim ? s.split('--' + lim) : [s];
  const p = partes.find(x => /content-type:\s*text\/html/i.test(x)) || partes.find(x => /content-type:\s*text\/plain/i.test(x)) || s;
  const i = p.search(/\r?\n\r?\n/); let c = p.slice(i < 0 ? 0 : i), cab = p.slice(0, Math.max(i, 0)); const b = /base64/i.test(cab), q = /quoted-printable/i.test(cab), cs = cab.match(/charset="?([\w-]+)/i)?.[1] || 'utf-8';
  if (b) c = new TextDecoder(cs).decode(Buffer.from(c, 'base64')); else if (q) c = new TextDecoder(cs).decode(Buffer.from(c.replace(/=\r?\n/g, '').replace(/=([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))), 'latin1'));
  return deHtml(c);
}
const todos = new Set(Object.values(FORMATOS).flat());
export const admite = n => todos.has(ext(n));

// Trozos de ~220 palabras que respetan párrafos y conservan la página o el minuto.
export function trocear(partes, tam = 220) {
  const sal = [];
  for (const p of partes) {
    let act = '', n = 0; const suelta = () => { if (act.trim()) sal.push({ lugar: p.lugar || '', texto: act.trim() }); act = ''; n = 0; };
    for (let par of p.texto.split(/\n{2,}|\n(?=#+ )/)) for (const fr of par.split(/\s+/).length > tam ? par.match(/[^.!?\n]+[.!?\n]*\s*/g) || [par] : [par]) {
      const k = fr.split(/\s+/).length; if (n && n + k > tam) suelta();
      if (k > tam * 2) { const w = fr.split(/\s+/); for (let i = 0; i < w.length; i += tam) { act = w.slice(i, i + tam).join(' '); suelta(); } } else { act += (act && par === fr ? '\n\n' : '') + fr; n += k; }
    } suelta();
  } return sal;
}
