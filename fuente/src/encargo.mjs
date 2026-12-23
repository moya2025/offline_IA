// Un encargo es un MD con lo que la persona quiere: qué hacer, con qué criterio y sobre qué texto.
const plano = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const TAREAS = [['analizar', 'Analizar', 'Qué dice, qué falla y qué falta', /analiz|revis|evalu/], ['mejorar', 'Mejorar', 'Por partes, y aceptas cada cambio', /mejor|corrig|correg|reescrib|puli/], ['aprender', 'Aprender', 'Leerlo y guardarlo en tu biblioteca', /aprend|guard|memoriz/], ['buscar', 'Buscar lo que falta', 'En internet, con tu PIN', /busc|investig|complet/], ['documento', 'Pasar a documento', 'Abrirlo en el editor, con sus apartados', /document|convert|export/]];
export function leeEncargo(t, nombre = 'encargo.md') {
  t = t.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'); const m = t.match(/^---\n([\s\S]*?)\n---\n?/), c = {}; if (m) for (const l of m[1].split('\n')) { const x = l.match(/^([\p{L}_-]+)\s*:\s*(.*)$/u); if (x) c[plano(x[1])] = x[2].replace(/\s+#.*$/, '').trim().replace(/^["'\[]|["'\]]$/g, ''); }
  const cuerpo = m ? t.slice(m[0].length) : t, q = plano(c.encargo || c.tareas || c.tarea || ''), tareas = TAREAS.filter(x => x[3].test(q)).map(x => x[0]), i = cuerpo.search(/^#{1,3}\s*(el\s+)?(material|texto|contenido)\s*$/im);
  let ins = '', mat = cuerpo; if (i >= 0) { ins = cuerpo.slice(0, i); mat = cuerpo.slice(i).replace(/^.*\n?/, ''); } ins = ins.replace(/^#{1,3}\s*(qu[eé] quiero|instrucciones|encargo)\s*$/gim, '').trim();
  return { nombre, tareas, instrucciones: ins, material: mat.trim(), consulta: c.buscar || c.tema || '', titulo: c.titulo || c.title || mat.match(/^#\s+(.{3,160})$/m)?.[1] || nombre.replace(/\.\w+$/, ''), nivel: c.nivel || '', norma: c.norma || '', esEncargo: !!(tareas.length || i >= 0 && ins) };
}
export function apartados(t) { const l = [{ nivel: 0, titulo: '', texto: '' }]; let v = false; for (const x of t.replace(/\r\n?/g, '\n').split('\n')) { if (/^\s*(```|~~~)/.test(x)) v = !v; const m = !v && x.match(/^(#{1,6})\s+(.+?)\s*#*$/); if (m) l.push({ nivel: m[1].length, titulo: m[2], texto: '' }); else l.at(-1).texto += x + '\n'; } return l.map(s => ({ ...s, texto: s.texto.trim() })).filter(s => s.titulo || s.texto); }
export function trozosDe(sec, max) { const sal = []; for (const s of sec) { if (s.texto.length <= max) { sal.push({ ...s }); continue; } let a = '', n = 0; const pon = () => { if (a) sal.push({ nivel: n ? 0 : s.nivel, titulo: n ? '' : s.titulo, de: s.titulo, texto: a }), n++, a = ''; }; for (const p of s.texto.split(/\n{2,}/)) { if (a && a.length + p.length > max) pon(); a += (a ? '\n\n' : '') + p; } pon(); } return sal; }
export const PLANTILLA = `---
encargo: analizar, mejorar        # analizar, mejorar, aprender, buscar o documento
titulo: Título del trabajo
nivel: 5.º de Primaria
buscar: arte pop educación primaria   # solo si quieres que busque en internet
---

# Qué quiero

Escribe aquí lo que debe hacer la IA, como se lo dirías a una persona.
Por ejemplo: revisa si los objetivos se corresponden con las actividades y acorta las frases largas.

# Material

Pega aquí el texto.
`;
// Palabras nuevas o quitadas entre dos versiones
export function difiere(a, b) { const p = s => s.match(/\s+|[^\s]+/g) || [], A = p(a), B = p(b), n = A.length, m = B.length; if (n * m > 4e6) return null; const T = new Uint16Array((n + 1) * (m + 1)), W = m + 1; for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i * W + j] = A[i] === B[j] ? T[(i + 1) * W + j + 1] + 1 : Math.max(T[(i + 1) * W + j], T[i * W + j + 1]); const x = [], y = []; let i = 0, j = 0; while (i < n || j < m) { if (i < n && j < m && A[i] === B[j]) { x.push([0, A[i++]]); y.push([0, B[j++]]); } else if (j < m && (i >= n || T[i * W + j + 1] >= T[(i + 1) * W + j])) y.push([1, B[j++]]); else x.push([1, A[i++]]); } return [x, y]; }
