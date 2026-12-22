// Voz: escucha y habla sin internet. Reparte el trabajo al proceso de voz y guarda el estado de cada micrófono abierto.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { fork } from 'node:child_process';
import { RAIZ, DATOS, ajustes, todo, nuevoId } from './base.mjs';
const MOTOR = process.env.IA_VOZ || path.join(RAIZ, 'motor', 'voz'), MODELOS = process.env.IA_VOZ_MODELOS || path.join(RAIZ, 'modelos', 'voz');
export const estadoVoz = { fase: 'parada', detalle: '' };
export const voces = () => { try { return JSON.parse(fs.readFileSync(path.join(MODELOS, 'voces', 'voces.json'), 'utf8')); } catch { return []; } };
export const hayVoz = () => fs.existsSync(path.join(MOTOR, 'node_modules', 'sherpa-onnx-node')) && fs.existsSync(path.join(MODELOS, 'oido', 'encoder.int8.onnx'));
export const vozElegida = () => { const l = voces(); return (l.find(v => v.id === ajustes().voz) || l[0])?.id; };
// Palabras que debe reconocer a la primera: las del programa y las de tu biblioteca.
function palabras() { const fijas = ['Word', 'documento de Word', 'PowerPoint', 'Excel', 'PDF', 'HTML', 'arte pop', 'pop art', 'Andy Warhol', 'Roy Lichtenstein', 'Keith Haring', 'TFG', 'TFM', 'pendrive', 'serigrafía', 'mapa conceptual', 'biblioteca', 'Markdown', 'ZIP', 'archivo ZIP', 'artefacto', 'IA Offline'], l = new Set(fijas); try { for (const c of todo('select c.nombre n,count(*) k from conceptos c join concepto_fuente f on f.concepto=c.id group by c.id order by k desc limit 120')) if (/^[\p{L}\d .-]{4,32}$/u.test(c.n)) l.add(c.n); for (const f of todo('select csl from fuentes limit 400')) for (const a of JSON.parse(f.csl).author || []) if (a.family && /^[\p{L} -]{4,24}$/u.test(a.family)) l.add(a.family); } catch { } return [...l].slice(0, 320).map(x => fijas.includes(x) ? x : x + ' :1.3').join('\n') + '\n'; }
let p = null, abriendo = null, n = 0; const espera = new Map(), ses = new Map();
function abre() {
  if (p) return abriendo; if (!hayVoz()) return Promise.reject(new Error('Falta la voz en el pendrive (carpetas «motor/voz» y «modelos/voz»). Descomprime otra vez el ZIP completo.'));
  estadoVoz.fase = 'cargando'; const h = p = fork(path.join(import.meta.dirname, 'voz-proceso.cjs'), [MOTOR, MODELOS], { serialization: 'advanced', windowsHide: true, stdio: ['ignore', 'ignore', 'pipe', 'ipc'], execArgv: [], env: { ...process.env, IA_TMP: path.join(DATOS, 'temporal') } }); let err = ''; h.stderr.on('data', d => err = (err + d).slice(-1500));
  h.on('message', m => { if (m.t === 'ses') { const x = ses.get(m.id); if (!x) return; if (m.hablando !== undefined) x.hablando = m.hablando; if (m.provisional !== undefined) x.provisional = oido(m.provisional); if (m.firme !== undefined) { x.provisional = ''; if (m.firme) x.firmes.push(oido(m.firme)); } if (m.fin) x.fin?.(); return; } const e = espera.get(m.id); if (!e) return; if (m.t === 'avance') return e.avance?.(m.pct); if (m.t === 'parte') return e.partes.push({ ms: m.ms, texto: oido(m.texto) }); espera.delete(m.id); m.t === 'mal' ? e.mal(new Error(m.error)) : e.ok(m); });
  const cae = c => { if (p !== h) return; p = null; abriendo = null; Object.assign(estadoVoz, { fase: 'error', detalle: 'La voz se ha cerrado' + (err ? ': ' + err.trim().split('\n').pop().slice(0, 200) : c ? ` (código ${c})` : '') }); for (const e of espera.values()) e.mal(new Error(estadoVoz.detalle)); espera.clear(); for (const x of ses.values()) x.fin?.(); ses.clear(); }; h.on('exit', cae); h.on('error', e => { err += e.message; cae(); });
  return abriendo = pide({ t: 'prepara', palabras: palabras(), voz: vozElegida() }, {}, true).then(() => { Object.assign(estadoVoz, { fase: 'lista', detalle: '' }); });
}
function pide(m, { avance, senal } = {}, ya) { const id = 'v' + ++n, partes = []; uso = Date.now(); const f = () => new Promise((ok, mal) => { espera.set(id, { ok: r => ok({ ...r, partes }), mal, avance, partes }); senal?.addEventListener('abort', () => p?.send({ t: 'para', que: id }), { once: true }); p.send({ ...m, id }, e => { if (e) { espera.delete(id); mal(new Error('El proceso de voz no responde.')); } }); }); return ya ? f() : abre().then(f); }
export const preparar = () => abre().catch(e => { Object.assign(estadoVoz, { fase: 'error', detalle: e.message }); });
export const cerrarVoz = () => { const h = p; p = null; h?.kill(); };
// micrófono
// Palabras del tema que el oído confunde siempre igual.
export const oido = t => String(t || '').replace(/\b(arte\s+)pop[ií](?!\p{L})/giu, '$1pop y').replace(/\bpop\s?ar\b|\bpopart\b/gi, 'pop art').replace(/\b(?:Guar|War|Uar|Gwar)\s?(?:h|j|g)ol\b/gi, 'Warhol').replace(/\bLi(?:ch|c|j|s|tch|h)?t?(?:en|e)?n?stein\b/gi, m => m.length > 8 ? 'Lichtenstein' : m);
export async function abrirMicro(pausa) { const id = nuevoId(); await pide({ t: 'abre', ses: id, pausa: Math.min(3, Math.max(.3, +pausa || ajustes().pausa)) }); ses.set(id, { firmes: [], provisional: '', hablando: false, visto: Date.now() }); return id; }
export function audioMicro(id, b) { const x = ses.get(id); if (!x) throw new Error('El micrófono se ha cerrado. Vuelve a pulsarlo.'); x.visto = Date.now(); if (b.length > 1) p?.send({ t: 'audio', ses: id, pcm: new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~1))) }); const f = x.firmes; x.firmes = []; return { firmes: f, provisional: x.provisional, hablando: x.hablando }; }
export async function cerrarMicro(id) { const x = ses.get(id); if (!x || !p) return { firmes: [] }; await new Promise(ok => { const t = setTimeout(ok, 30000); x.fin = () => { clearTimeout(t); ok(); }; p.send({ t: 'cierra', ses: id }); }); ses.delete(id); return { firmes: x.firmes }; }
setInterval(() => { for (const [id, x] of ses) if (Date.now() - x.visto > 60000) { ses.delete(id); p?.send({ t: 'cierra', ses: id }); } }, 20000).unref();
// En ordenadores con poca memoria, la voz se cierra sola si no se usa.
let uso = Date.now(); if (os.totalmem() < 14e9) setInterval(() => { if (p && !ses.size && !espera.size && Date.now() - uso > 180000) { cerrarVoz(); Object.assign(estadoVoz, { fase: 'parada', detalle: '' }); abriendo = null; } }, 30000).unref();
export const aligera = () => { if (os.totalmem() < 10e9 && p && !ses.size && !espera.size) { cerrarVoz(); Object.assign(estadoVoz, { fase: 'parada', detalle: '' }); abriendo = null; } };
// archivos y habla
export const transcribirPcm = async (ruta, avance, senal) => (await pide({ t: 'archivo', ruta }, { avance, senal })).partes;
export const decir = async (texto, voz, ritmo) => Buffer.from((await pide({ t: 'habla', texto, voz: voz || vozElegida(), ritmo: ritmo || ajustes().ritmo })).wav);
// Lo que se lee en voz alta no lleva símbolos, claves de cita ni tablas.
const UNID = { '%': ' por ciento', '€': ' euros', '&': ' y ', '+': ' más ', '=': ' igual a ', '→': ', ', '·': ', ' };
export function paraDecir(t) { return t.replace(/```[\s\S]*?```/g, ' (hay un bloque de código en pantalla). ').replace(/^\s*\|.*\|\s*$/gm, '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\s*\[[^\]]*@[^\]]*\]/g, '').replace(/https?:\/\/\S+/g, 'un enlace').replace(/^:::.*$/gm, '').replace(/^#{1,6}\s*(.+?)\s*$/gm, '$1.').replace(/^\s*[-*•]\s+/gm, '').replace(/[*_`>#~|]/g, '').replace(/[%€&+=→·]/g, c => UNID[c]).replace(/\p{Extended_Pictographic}|\uFE0F/gu, '').replace(/([^.!?:;,\n])\n+/g, '$1. ').replace(/\s+/g, ' ').trim(); }
