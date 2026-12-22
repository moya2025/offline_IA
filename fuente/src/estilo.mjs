// Voz del autor: mide cómo escribe una persona a partir de sus propios textos y lo convierte en instrucciones.
import { norma, contarPalabras, VACIAS } from './base.mjs';
const CONECT = ['sin embargo', 'no obstante', 'por lo tanto', 'por tanto', 'por ello', 'por eso', 'así que', 'de este modo', 'de esta manera', 'en este sentido', 'además', 'asimismo', 'también', 'en cambio', 'por otro lado', 'por otra parte', 'por un lado', 'es decir', 'o sea', 'por ejemplo', 'en definitiva', 'en conclusión', 'en resumen', 'finalmente', 'por último', 'en primer lugar', 'ahora bien', 'aunque', 'ya que', 'puesto que', 'debido a', 'pues', 'entonces', 'de hecho', 'en efecto', 'cabe destacar', 'pero', 'porque'];
const frases = t => t.replace(/\s+/g, ' ').match(/[^.!?…]+[.!?…]+["»”)]*/g)?.map(s => s.trim()).filter(s => contarPalabras(s) > 2) || [];
const media = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0, r1 = x => Math.round(x * 10) / 10;
export function medir(texto) {
  const f = frases(texto), L = f.map(contarPalabras), par = texto.split(/\n{2,}/).filter(p => contarPalabras(p) > 8), w = norma(texto).split(' '), N = Math.max(1, contarPalabras(texto)), k = r => (texto.match(r) || []).length / N * 100, m = media(L);
  const min = ' ' + texto.toLowerCase().replace(/[^\p{L}]+/gu, ' ') + ' ', con = CONECT.map(c => [c, min.split(` ${c} `).length - 1]).filter(x => x[1]).sort((a, b) => b[1] - a[1]);
  const yo = (min.match(/ (yo|mi|mis|me|creo|considero|pienso|he|quiero|opino|decidí|elegí) /g) || []).length, nos = (min.match(/ (nos|nuestro|nuestra|nuestros|nuestras|hemos|\p{L}+(amos|emos|imos)) /gu) || []).length, imp = (min.match(/ se (ha|han|puede|pueden|debe|\p{L}+(a|e|an|en|ó)) /gu) || []).length;
  let v = 0, n = 0; for (let i = 0; i + 100 <= w.length; i += 50) { v += new Set(w.slice(i, i + 100)).size / 100; n++; }
  const frec = {}; for (const x of w) if (x.length > 5 && !VACIAS.has(x)) frec[x] = (frec[x] || 0) + 1;
  const ini = {}; for (const s of f) { const x = s.split(' ').slice(0, 2).join(' ').toLowerCase(); ini[x] = (ini[x] || 0) + 1; }
  return { palabras: N, frase: r1(m), variacion: r1(Math.sqrt(media(L.map(x => (x - m) ** 2)))), cortas: Math.round(L.filter(x => x <= 10).length / Math.max(1, L.length) * 100), parrafo: Math.round(media(par.map(contarPalabras))), comas: r1(k(/,/g)), puntoycoma: r1(k(/;/g)), parentesis: r1(k(/\(/g)), rayas: r1(k(/[—–]/g)), preguntas: r1(f.filter(s => s.includes('?')).length / Math.max(1, f.length) * 100), vocabulario: Math.round((n ? v / n : new Set(w).size / w.length) * 100), persona: yo + nos + imp === 0 ? 'neutra' : yo >= nos && yo >= imp ? 'primera del singular' : nos >= imp ? 'primera del plural' : 'impersonal (se…)', conectores: con.slice(0, 8), propias: Object.entries(frec).filter(x => x[1] > 1).sort((a, b) => b[1] - a[1]).slice(0, 14).map(x => x[0]), inicios: Object.entries(ini).filter(x => x[1] > 1).sort((a, b) => b[1] - a[1]).slice(0, 5).map(x => x[0]) };
}
export function fragmentos(t, n = 3) { const p = t.split(/\n{2,}/).map(s => s.trim()).filter(s => { const k = contarPalabras(s); return k >= 35 && k <= 180 && !s.startsWith('#'); }); const d = Math.max(1, Math.floor(p.length / n)); return p.length ? Array.from({ length: Math.min(n, p.length) }, (_, i) => p[i * d]) : [t.split(/\s+/).slice(0, 150).join(' ')]; }
export function guia(perfil) {
  const m = JSON.parse(perfil.medidas), fr = JSON.parse(perfil.muestras).fragmentos;
  return `VOZ DE ${perfil.nombre.toUpperCase()} (medida en ${m.palabras} palabras suyas). Escribe con esta voz:
- Frases de unas ${Math.round(m.frase)} palabras de media, con variación (${m.variacion}); el ${m.cortas} % son cortas. Párrafos de unas ${m.parrafo || 80} palabras.
- Persona: ${m.persona}. Por cada 100 palabras: ${m.comas} comas, ${m.parentesis} paréntesis, ${m.puntoycoma} puntos y coma, ${m.rayas} rayas.${m.preguntas > 3 ? ' Usa preguntas a veces.' : ''}
- Conectores que usa: ${m.conectores.map(c => c[0]).join(', ') || 'casi ninguno'}. No metas otros que no usa.
- Conserva sus ideas y sus ejemplos. No añadas datos ni citas que no estén en el material.
Muestras de su escritura (imita el modo, no copies el contenido):
${fr.map(f => '«' + f.slice(0, 900) + '»').join('\n')}`;
}
export function comparar(texto, perfil) {
  const a = medir(texto), b = JSON.parse(perfil.medidas), dif = [];
  const c = (k, tol, alto, bajo) => { const d = a[k] - b[k]; if (Math.abs(d) > tol) dif.push(`${d > 0 ? alto : bajo} (${a[k]} frente a ${b[k]})`); return Math.min(1, Math.abs(d) / (tol * 3)); };
  const x = [c('frase', 4, 'Frases más largas que las suyas', 'Frases más cortas que las suyas'), c('variacion', 3.5, 'Ritmo más irregular', 'Ritmo demasiado uniforme'), c('comas', 1.8, 'Más comas', 'Menos comas'), c('vocabulario', 6, 'Vocabulario más variado', 'Vocabulario más repetido'), c('parrafo', 45, 'Párrafos más largos', 'Párrafos más cortos'), c('parentesis', .8, 'Más paréntesis', 'Menos paréntesis')];
  if (a.persona !== b.persona) { dif.push(`Persona distinta: ${a.persona} frente a ${b.persona}`); x.push(1); } else x.push(0);
  const suyos = new Set(b.conectores.map(y => y[0])), ajenos = a.conectores.filter(y => !suyos.has(y[0])).map(y => y[0]); if (ajenos.length) dif.push('Conectores que no usa: ' + ajenos.slice(0, 5).join(', ')); x.push(Math.min(1, ajenos.length / 5));
  return { parecido: Math.round((1 - media(x)) * 100), diferencias: dif, fiable: a.palabras >= 120 && b.palabras >= 600 };
}
