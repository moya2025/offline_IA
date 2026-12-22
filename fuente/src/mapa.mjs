// Mapa conceptual. Con modelo: tripletas concepto–relación–concepto. Sin modelo: términos frecuentes y coaparición.
import { norma, VACIAS, todo, hacer } from './base.mjs';
const MULETILLA = /^(trabajo|estudio|autor|autora|capitulo|pagina|ejemplo|resultados?|objetivos?|introduccion|conclusion(es)?|referencias|bibliografia|universidad|facultad|ano|anos|vez|caso|parte|study|paper|results?|figure|table|page|ficha|fuente|nivel|texto|datos?|titulo|resumen|hacer|decir|sirve|falta|faltan|aparece|usa|usar|propone|permite|incluye|ofrece)$/;
export function heuristico(texto, max = 18) {
  const orac = texto.replace(/^#+ .*/gm, m => m.replace(/#/g, '') + '.').split(/(?<=[.!?:;])\s+|\n+/), cuenta = new Map(), forma = new Map(), en = [];
  for (const o of orac) {
    const w = o.match(/[\p{L}\p{N}][\p{L}\p{N}'-]*/gu) || [], s = new Set();
    for (let i = 0; i < w.length; i++) for (let k = 1; k <= 3 && i + k <= w.length; k++) {
      const g = w.slice(i, i + k), n = g.map(norma); if (VACIAS.has(n[0]) || VACIAS.has(n[k - 1]) || n[0].length < 3 || n[k - 1].length < 3 || /^\d+$/.test(n[0]) || /^\d+$/.test(n[k - 1])) continue;
      if (k === 1 && (n[0].length < 5 || MULETILLA.test(n[0]) || /mente$/.test(n[0]))) continue; if (k > 1 && (MULETILLA.test(n[0]) && MULETILLA.test(n[k - 1]))) continue;
      const c = n.join(' '); cuenta.set(c, (cuenta.get(c) || 0) + 1); s.add(c); const f = g.join(' '); if (!forma.has(c) || (/^\p{Lu}/u.test(f) && i > 0)) forma.set(c, f);
    } en.push(s);
  }
  let cand = [...cuenta].map(([c, n]) => ({ c, n, p: n * (1 + .9 * (c.split(' ').length - 1)) })).filter(x => x.n >= (texto.length > 6000 ? 3 : 2)).sort((a, b) => b.p - a.p);
  const sel = []; for (const x of cand) { if (sel.length >= max) break; if (sel.some(y => (` ${y.c} `.includes(` ${x.c} `) && y.n >= x.n * .55) || (` ${x.c} `.includes(` ${y.c} `) && x.n < y.n * .4))) continue; if (sel.some(y => y.c.replace(/e?s$/, '') === x.c.replace(/e?s$/, ''))) continue; sel.push(x); }
  const rel = []; for (let i = 0; i < sel.length; i++) for (let j = i + 1; j < sel.length; j++) { const n = en.filter(s => s.has(sel[i].c) && s.has(sel[j].c)).length; if (n) rel.push({ a: forma.get(sel[i].c), b: forma.get(sel[j].c), etiqueta: 'aparece con', n }); }
  rel.sort((a, b) => b.n - a.n); const g = {}, r2 = rel.filter(r => { g[r.a] = (g[r.a] || 0) + 1; g[r.b] = (g[r.b] || 0) + 1; return g[r.a] <= 5 || g[r.b] <= 2; }).slice(0, max * 2);
  const mx = sel[0]?.p || 1; return { conceptos: sel.map(x => ({ nombre: forma.get(x.c), peso: +(x.p / mx).toFixed(2) })), relaciones: r2.map(({ n, ...r }) => r), modo: 'por frecuencia' };
}
export const ESQUEMA = { type: 'object', properties: { resumen: { type: 'string' }, relaciones: { type: 'array', minItems: 4, maxItems: 24, items: { type: 'object', properties: { a: { type: 'string' }, relacion: { type: 'string' }, b: { type: 'string' } }, required: ['a', 'relacion', 'b'] } } }, required: ['resumen', 'relaciones'] };
export function deTripletas(j) {
  const n = new Map(), rel = []; const pon = s => { const c = norma(s); if (!c || c.length > 60) return null; const o = n.get(c) || { nombre: s.trim(), k: 0 }; o.k++; n.set(c, o); return o.nombre; };
  for (const r of j.relaciones || []) { const a = pon(r.a || ''), b = pon(r.b || ''); if (a && b && norma(a) !== norma(b)) rel.push({ a, b, etiqueta: String(r.relacion || '').slice(0, 40) }); }
  const mx = Math.max(1, ...[...n.values()].map(x => x.k)); return { conceptos: [...n.values()].map(x => ({ nombre: x.nombre, peso: +(x.k / mx).toFixed(2) })), relaciones: rel, modo: 'por el modelo' };
}
export const yaConocidos = mapa => { const s = new Set(todo('select id from conceptos').map(c => c.id)); for (const c of mapa.conceptos) c.conocido = s.has(norma(c.nombre)); return mapa; };
export function guardarMapa(fuente, m) {
  for (const c of m.conceptos) { const id = norma(c.nombre); if (!id) continue; hacer('insert or ignore into conceptos values(?,?)', id, c.nombre); hacer('insert or replace into concepto_fuente values(?,?,?)', id, fuente, c.peso || .5); }
  const hay = new Set(m.conceptos.map(c => norma(c.nombre))); for (const r of m.relaciones) { const a = norma(r.a), b = norma(r.b); if (hay.has(a) && hay.has(b)) hacer('insert or replace into relaciones values(?,?,?,?)', a, b, r.etiqueta || '', fuente); }
}
export function mapaGlobal(fuente) {
  const f = fuente ? ' where fuente=?' : '', p = fuente ? [fuente] : [];
  const con = todo(`select c.id,c.nombre,sum(cf.peso) peso,count(*) fuentes,group_concat(cf.fuente) en from conceptos c join concepto_fuente cf on cf.concepto=c.id${f.replace('fuente', 'cf.fuente')} group by c.id order by fuentes desc, peso desc limit 90`, ...p), s = new Set(con.map(c => c.id));
  return { conceptos: con.map(c => ({ ...c, en: c.en.split(',') })), relaciones: todo(`select a,b,group_concat(distinct etiqueta) etiqueta,count(*) n from relaciones${f} group by a,b order by n desc`, ...p).filter(r => s.has(r.a) && s.has(r.b)).slice(0, 260) };
}
