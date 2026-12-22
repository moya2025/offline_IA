import fs from 'node:fs'; import path from 'node:path'; import CSL from 'citeproc';
import { todo, sinTildes, VACIAS } from './base.mjs';
const dir = path.join(import.meta.dirname, 'vendor', 'csl');
export const ESTILOS = {
  apa: { nombre: 'APA 7', archivo: 'apa.csl', lista: 'Referencias' }, mla: { nombre: 'MLA 9', archivo: 'modern-language-association.csl', lista: 'Obras citadas' },
  chicago: { nombre: 'Chicago (autor-fecha)', archivo: 'chicago-author-date.csl', lista: 'Referencias' }, harvard: { nombre: 'Harvard', archivo: 'harvard-cite-them-right.csl', lista: 'Referencias' },
  iso690: { nombre: 'ISO 690 (español)', archivo: 'iso690-author-date-es.csl', lista: 'Bibliografía' }, ieee: { nombre: 'IEEE', archivo: 'ieee.csl', lista: 'Referencias' }, vancouver: { nombre: 'Vancouver', archivo: 'nlm-citation-sequence.csl', lista: 'Bibliografía' }
};
const cache = {}, lee = f => cache[f] ??= fs.readFileSync(path.join(dir, f), 'utf8');
// Las leyes se citan por su nombre: (Real Decreto 157/2022) y la referencia completa del BOE.
const comoLey = c => c.legal ? { ...c, author: [{ literal: c.legal.corto }] } : c;
export const biblioteca = () => Object.fromEntries(todo('select clave,csl from fuentes').map(f => { const c = JSON.parse(f.csl); c.id = f.clave; return [f.clave, c]; }));
const CITA = /\[((?:[^\[\]]*?)@[^\[\]]+)\]|(?<![\w@.])@([\p{L}\d_:-]*[\p{L}\d])/gu;
export const clavesEn = t => [...t.matchAll(CITA)].flatMap(m => m[1] ? [...m[1].matchAll(/@([\p{L}\d_:-]*[\p{L}\d])/gu)].map(x => x[1]) : [m[2]]);
const ETI = [[/^(?:pp?|págs?)\.?\s*/i, 'page'], [/^(?:caps?)\.?\s*/i, 'chapter'], [/^(?:párrs?|para)\.?\s*/i, 'paragraph'], [/^(?:secc?)\.?\s*/i, 'section'], [/^(?:vol)\.?\s*/i, 'volume'], [/^(?:fig)\.?\s*/i, 'figure']];
function item(s) {
  const m = s.match(/^\s*(.*?)(-?)@([\p{L}\d_:-]*[\p{L}\d])\s*,?\s*(.*)$/su); if (!m) return null;
  const it = { id: m[3] }; if (m[1].trim()) it.prefix = m[1].trim() + ' '; if (m[2]) it['suppress-author'] = true;
  let r = m[4].trim(); if (r) { const e = ETI.find(([x]) => x.test(r)); if (e) { it.locator = r.replace(e[0], ''); it.label = e[1]; } else if (/^\d+([-–]\d+)?$/.test(r)) { it.locator = r; it.label = 'page'; } else it.suffix = ', ' + r; } return it;
}
const limpiaHtml = h => h.replace(/<(?!\/?(i|b|sup|sub|em|strong|span)\b)[^>]+>/g, '');
// Sustituye las citas del texto y devuelve la bibliografía. Lo que no está en la biblioteca se marca, no se inventa.
export function componer(texto, estilo = 'apa', extra = {}) {
  const lib = Object.fromEntries(Object.entries({ ...biblioteca(), ...extra }).map(([k, c]) => [k, comoLey(c)])), E = ESTILOS[estilo] || ESTILOS.apa, faltan = new Set();
  const eng = new CSL.Engine({ retrieveLocale: l => lee(fs.existsSync(path.join(dir, `locales-${l}.xml`)) ? `locales-${l}.xml` : 'locales-en-US.xml'), retrieveItem: id => lib[id] }, lee(E.archivo), 'es-ES', true);
  const marcas = [], previas = [], res = {}, narra = {}; let n = 0;
  const cuerpo = texto.replace(CITA, (m, grupo, suelta) => {
    const items = grupo ? grupo.split(';').map(item).filter(Boolean) : [{ id: suelta }];
    const buenas = items.filter(i => lib[i.id] || (faltan.add(i.id), false));
    if (!buenas.length) return `⚠[cita sin fuente: ${items.map(i => i.id).join(', ')}]`;
    const id = 'c' + n++; if (suelta) narra[id] = suelta; const c = { citationID: id, citationItems: buenas, properties: { noteIndex: 0, ...(suelta ? { mode: 'composite' } : {}) } };
    for (const [i, t] of eng.processCitationCluster(c, previas.map(p => [p, 0]), [])[1]) res[previas[i] ?? id] = t;
    previas.push(id); marcas.push(id); return `\u0001${id}\u0002`;
  });
  const nums = ['ieee', 'vancouver'].includes(estilo), corto = id => { const l = (lib[id]?.author || []).map(x => x.family || x.literal); return l.length > 2 ? l[0] + ' et al.' : l.join(' y ') || lib[id]?.title || id; };
  const html = s => s.replace(/\u0001(\w+)\u0002/g, (_, i) => { let t = limpiaHtml(res[i] || '').replace('[NO_PRINTED_FORM]', nums ? corto(narra[i]) : '').trim(); for (const k in lib) if (lib[k].legal && t.includes(lib[k].legal.corto)) { const c = lib[k].legal.corto.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'); t = t.replace(new RegExp(c + '(?:,? \\d{4}[a-z]?(?!\\d)| \\(\\d{4}[a-z]?\\))'), lib[k].legal.corto); } return estilo === 'apa' ? t.replace(/,? (&#38;|&amp;) /g, ' y ') : t; });
  let bib = []; if (previas.length) { const b = eng.makeBibliography(); if (b) bib = b[1].map((x, i) => { const L = lib[b[0].entry_ids[i][0]]?.legal; return L ? (x.match(/<div class="csl-left-margin">([\s\S]*?)<\/div>/)?.[1] || (estilo === 'ieee' ? `[${i + 1}] ` : estilo === 'vancouver' ? `${i + 1}. ` : '')).trim().replace(/(.)$/, '$1 ') + L.texto : x; }).map(x => limpiaHtml(x.replace(/<div class="csl-left-margin">([\s\S]*?)<\/div>/, '$1 ')).trim()); }
  const es = s => estilo === 'apa' ? s.replace(/, (&#38;|&amp;) /g, ' y ') : s;
  return { texto: html(cuerpo), bibliografia: bib.map(es), titulo: E.lista, faltan: [...faltan], usadas: [...new Set(clavesEn(texto))].filter(k => lib[k]) };
}
export const referencia = (csl, estilo = 'apa') => componer('[@x]', estilo, { x: { ...csl, id: 'x' } }).bibliografia[0] || '';

const autor = s => { s = s.trim().replace(/[{}]/g, ''); if (s.includes(',')) { const [f, g] = s.split(/,\s*/); return { family: f, given: g || '' }; } const p = s.split(/\s+/); return p.length < 2 ? { literal: s } : { family: p.pop(), given: p.join(' ') }; };
const LATEX = [[/\\'\{?\\?([a-zA-Z])\}?/g, '\u0301'], [/\\~\{?([a-zA-Z])\}?/g, '\u0303'], [/\\"\{?([a-zA-Z])\}?/g, '\u0308'], [/\\`\{?([a-zA-Z])\}?/g, '\u0300']];
const latex = s => { for (const [r, c] of LATEX) s = s.replace(r, (_, l) => (l + c).normalize('NFC')); return s.replace(/\\&/g, '&').replace(/[{}]/g, '').replace(/\s+/g, ' ').trim(); };
const TB = { article: 'article-journal', book: 'book', inbook: 'chapter', incollection: 'chapter', inproceedings: 'paper-conference', conference: 'paper-conference', phdthesis: 'thesis', mastersthesis: 'thesis', techreport: 'report', misc: 'webpage', online: 'webpage' };
export function bibtex(s) {
  const sal = []; for (const e of s.split(/(?=@\w+\s*\{)/)) {
    const m = e.match(/^@(\w+)\s*\{\s*([^,]*),([\s\S]*)$/); if (!m || /^(string|comment|preamble)$/i.test(m[1])) continue; const f = {};
    const r = /(\w+)\s*=\s*(?:\{((?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*)\}|"([^"]*)"|(\w+))/g; let x; while (x = r.exec(m[3])) f[x[1].toLowerCase()] = x[2] ?? x[3] ?? x[4];
    if (!f.title) continue; const o = { type: TB[m[1].toLowerCase()] || 'document', title: latex(f.title) };
    if (f.author) o.author = latex(f.author.replace(/\{\\'\\i\}/g, 'í')).split(/\s+and\s+/i).map(autor); const y = (f.year || f.date || '').match(/\d{4}/); if (y) o.issued = { 'date-parts': [[+y[0]]] };
    for (const [a, b] of Object.entries({ journal: 'container-title', journaltitle: 'container-title', booktitle: 'container-title', volume: 'volume', number: 'issue', pages: 'page', publisher: 'publisher', school: 'publisher', doi: 'DOI', url: 'URL', isbn: 'ISBN', abstract: 'abstract' })) if (f[a]) o[b] = latex(f[a]).replace(/--/g, '-');
    if (/phd/i.test(m[1])) o.genre = 'Tesis doctoral'; if (/master/i.test(m[1])) o.genre = 'Trabajo de fin de máster'; sal.push(o);
  } return sal;
}
const TR = { JOUR: 'article-journal', BOOK: 'book', CHAP: 'chapter', THES: 'thesis', CONF: 'paper-conference', RPRT: 'report', ELEC: 'webpage', MGZN: 'article-magazine' };
export function ris(s) {
  const sal = []; let o = null; for (const l of s.split(/\r?\n/)) {
    const m = l.match(/^([A-Z][A-Z0-9])\s{1,2}-\s?(.*)$/); if (!m) continue; const [, k, v] = m; if (k === 'TY') { o = { type: TR[v.trim()] || 'document' }; continue; } if (!o) continue;
    if (k === 'ER') { if (o.title) sal.push(o); o = null; } else if (['TI', 'T1'].includes(k)) o.title = v; else if (['AU', 'A1'].includes(k)) (o.author ||= []).push(autor(v)); else if (['PY', 'Y1', 'DA'].includes(k)) { const y = v.match(/\d{4}/); if (y) o.issued ||= { 'date-parts': [[+y[0]]] }; }
    else if (['JO', 'T2', 'JF'].includes(k)) o['container-title'] ||= v; else if (k === 'VL') o.volume = v; else if (k === 'IS') o.issue = v; else if (k === 'SP') o.page = v; else if (k === 'EP' && o.page && v !== o.page) o.page += '-' + v; else if (k === 'PB') o.publisher = v; else if (k === 'DO') o.DOI = v; else if (k === 'UR') o.URL ||= v; else if (k === 'AB') o.abstract = v;
  } return sal;
}
export function claveLibre(csl, usadas) {
  if (csl.legal) { const [, t, num, a] = csl.legal.corto.match(/^(.*?)\s*(\d+)\/(\d{4})/) || []; if (num) { const k = t.split(/\s+/).map(w => w[0]).join('').toLowerCase() + num + '-' + a; if (!usadas.has(k)) { usadas.add(k); return k; } } }
  const a = csl.author?.[0], pal = sinTildes(a?.family || a?.literal || csl.title || 'fuente').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean); const b = (a?.family ? pal[0] : pal.find(w => w.length > 3 && !VACIAS.has(w)) || pal[0] || 'fuente').replace(/[^a-z0-9]/g, '') + (csl.issued?.['date-parts']?.[0]?.[0] || 'sf');
  let k = b, i = 0; while (usadas.has(k)) k = b + String.fromCharCode(98 + i++ % 25) + (i > 25 ? i : ''); usadas.add(k); return k;
}
