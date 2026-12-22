// Revisión sin IA: coincidencias literales con la biblioteca, citas y afirmaciones sin respaldo.
import { todo, norma, contarPalabras } from './base.mjs'; import { clavesEn, biblioteca } from './citas.mjs';
const G = 8;
export function coincidencias(texto) {
  const w = [...texto.matchAll(/[\p{L}\p{N}]+/gu)].map(m => ({ n: norma(m[0]), i: m.index, f: m.index + m[0].length })), ind = new Map();
  for (let i = 0; i + G <= w.length; i++) { const k = w.slice(i, i + G).map(x => x.n).join(' '); (ind.get(k) || ind.set(k, []).get(k)).push(i); }
  if (!ind.size) return { porcentaje: 0, tramos: [] };
  const de = new Array(w.length).fill(null);
  for (const t of todo('select t.texto,t.lugar,f.clave,f.titulo from trozos t join fuentes f on f.id=t.fuente')) { const v = (t.texto.match(/[\p{L}\p{N}]+/gu) || []).map(norma); for (let i = 0; i + G <= v.length; i++) for (const p of ind.get(v.slice(i, i + G).join(' ')) || []) for (let j = p; j < p + G; j++) de[j] ||= t; }
  const tramos = []; for (let i = 0; i < w.length;) { if (!de[i]) { i++; continue; } let j = i; while (j < w.length && de[j] && de[j].clave === de[i].clave) j++;
    const a = w[i].i, b = w[j - 1].f, antes = texto.slice(Math.max(0, a - 4), a), desp = texto.slice(b, b + 90), ent = /["«“]\s*$/.test(antes) && /^[.,…]?\s*["»”]/.test(desp), cit = clavesEn(texto.slice(Math.max(0, a - 120), b + 90)).includes(de[i].clave);
    tramos.push({ texto: texto.slice(a, b), palabras: j - i, clave: de[i].clave, titulo: de[i].titulo, lugar: de[i].lugar, estado: ent && cit ? 'cita literal correcta' : ent ? 'entrecomillado sin cita' : cit ? 'literal citado sin comillas' : 'copia sin citar' }); i = j; }
  const mal = tramos.filter(t => t.estado !== 'cita literal correcta').reduce((s, t) => s + t.palabras, 0); return { porcentaje: Math.round(mal / Math.max(1, w.length) * 1000) / 10, tramos };
}
const AFIRMA = /\b(\d+([.,]\d+)?\s?%|estudios? (demuestra|muestra|indica|señala)n?|está demostrado|numerosos (autores|estudios)|varios autores|según (los )?(expertos|estudios|datos)|la mayoría de (los|las)|investigaciones recientes|en \d{4}\b)/i;
export function revisar(texto) {
  const lib = biblioteca(), c = coincidencias(texto), av = [];
  const citadas = [...new Set(clavesEn(texto))], sin = citadas.filter(k => !lib[k]); for (const k of sin) av.push({ nivel: 'grave', texto: `La cita @${k} no existe en tu biblioteca. Añade la fuente o quítala.` });
  for (const t of c.tramos) if (t.estado !== 'cita literal correcta') av.push({ nivel: t.estado === 'copia sin citar' ? 'grave' : 'medio', texto: `${t.estado[0].toUpperCase() + t.estado.slice(1)} (${t.palabras} palabras de ${t.clave}${t.lugar ? ', ' + t.lugar : ''}): «${t.texto.slice(0, 140)}${t.texto.length > 140 ? '…' : ''}»` });
  for (const p of texto.split(/\n{2,}/)) if (!p.startsWith('#') && AFIRMA.test(p) && !clavesEn(p).length) av.push({ nivel: 'medio', texto: `Afirmación sin cita: «${p.match(AFIRMA)[0]}» en «${p.slice(0, 90)}…»` });
  for (const k of citadas) if (/no citar/i.test(lib[k]?.title || '')) av.push({ nivel: 'grave', texto: `@${k} son notas internas y no se pueden citar. Cita el documento original.` });
  for (const k of citadas) if (lib[k] && (!lib[k].author || !lib[k].issued)) av.push({ nivel: 'medio', texto: `La ficha de @${k} no tiene ${!lib[k].author ? 'autor' : 'año'}. Complétala en Biblioteca.` });
  for (const m of texto.matchAll(/["«“]([^"»”]{40,})["»”]([^.\n]{0,60})/g)) { const cs = m[0] + m[2]; if (/@/.test(cs) && !/@[^\]]*?(p|pp|pág|párr|min)/i.test(cs)) av.push({ nivel: 'leve', texto: `Cita literal sin número de página: «${m[1].slice(0, 70)}…»` }); }
  return { palabras: contarPalabras(texto), citas: citadas.length, coincidencia: c.porcentaje, tramos: c.tramos, avisos: av };
}
