// Motor de lenguaje: arranca llama-server (o usa uno que ya tengas en este equipo) y habla con él solo por 127.0.0.1.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import net from 'node:net'; import crypto from 'node:crypto'; import { spawn, execFile } from 'node:child_process';
import { RAIZ, ajustes, todo, uno, hacer } from './base.mjs'; import { buscarBin } from './leer.mjs';
export const estado = { fase: 'parado', tipo: '', modelo: '', detalle: '', url: '', ligero: false };
let proc = null; const WIN = process.platform === 'win32', MOD = path.join(RAIZ, 'modelos');
/* ---------- modelo incluido: viene en partes y se une una sola vez, comprobando su huella ---------- */
export async function unirPartes() {
  for (const d of fs.existsSync(MOD) ? fs.readdirSync(MOD, { withFileTypes: true }) : []) {
    const f = d.isDirectory() && path.join(MOD, d.name, 'partes.json'); if (!f || !fs.existsSync(f)) continue; const j = JSON.parse(fs.readFileSync(f, 'utf8')), des = path.join(MOD, j.archivo);
    if (fs.existsSync(des) && fs.statSync(des).size === j.bytes) continue; Object.assign(estado, { fase: 'cargando', modelo: j.archivo, detalle: 'Montando el modelo incluido. Solo pasa la primera vez…' });
    const h = crypto.createHash('sha256'), o = fs.openSync(des + '.parte', 'w'); try { for (const n of j.partes) for await (const b of fs.createReadStream(path.join(MOD, d.name, n), { highWaterMark: 4 << 20 })) { h.update(b); fs.writeSync(o, b); } } finally { fs.closeSync(o); }
    if (h.digest('hex') !== j.sha256) { fs.rmSync(des + '.parte'); throw new Error('El modelo incluido está dañado. Vuelve a copiar la carpeta «modelos».'); } fs.renameSync(des + '.parte', des);
  }
}
export function modelos() { let l = []; try { l = fs.readdirSync(MOD); } catch { } return l.filter(f => /\.gguf$/i.test(f) && !/mmproj|-0000[2-9]-of/i.test(f)).map(f => ({ archivo: f, gb: +(fs.statSync(path.join(MOD, f)).size / 1e9).toFixed(2), motor: 'pendrive' })).sort((a, b) => a.gb - b.gb); }
let gpu; export async function hardware() {
  if (gpu === undefined) gpu = await new Promise(ok => execFile('nvidia-smi', ['--query-gpu=name,memory.total', '--format=csv,noheader,nounits'], { timeout: 6000, windowsHide: true }, (e, o) => { const m = !e && o.split('\n')[0].match(/^(.*),\s*(\d+)/); ok(m ? { nombre: m[1].trim(), vram: Math.round(m[2] / 1024) } : null); }));
  const lim = ajustes().limite || 999, ram = Math.min(lim, Math.round(os.totalmem() / 1.074e9)), v = Math.min(lim, gpu?.vram || 0), [m, tag, nota] = v >= 24 ? ['Qwen3.6 35B A3B', 'qwen3.6:35b-a3b', 'Cabe entero en tu tarjeta gráfica y solo activa una parte en cada palabra: rápido y escribe bien. Con Ollama.'] : v >= 16 ? ['gpt-oss 20B', 'gpt-oss:20b', 'Muy rápido para su tamaño: solo activa una parte en cada palabra. Con Ollama.'] : v >= 10 ? ['Qwen3.5 9B', 'qwen3.5:9b', 'Cabe entero en tu tarjeta gráfica. Con Ollama.'] : v >= 6 ? ['Qwen3.5 4B', 'qwen3.5:4b', 'El más rápido que escribe bien: cabe entero en tu tarjeta gráfica.'] : ram >= 7 ? ['Qwen3.5 4B', 'qwen3.5:4b', 'El más rápido que escribe bien. Corre en el navegador y usa la tarjeta gráfica si puede.'] : ['Qwen3 0.6B, el incluido', '', 'Este ordenador tiene poca memoria.'];
  return { ram: Math.round(os.totalmem() / 1.074e9), nucleos: os.cpus().length, gpu, recomendado: m, tag, nota };
}
// Memoria estimada: pesos + conversación + programa. Nunca se carga un modelo que pase del límite elegido.
// En el navegador, medido: 2,2 GB con un modelo de 0,4 GB y 4,8 GB con uno de 1,85 GB.
export const ocupa = m => m.motor === 'ollama' ? m.gb * 1.1 + .4 + ajustes().contexto / 16384 * .8 : 1.6 + m.gb * 1.75; export const cabe = m => ocupa(m) <= (ajustes().limite || os.totalmem() / 1.074e9 * .75 + (m.motor === 'ollama' ? gpu?.vram || 0 : 0)); export function elegir(l, a = ajustes().modelo) { const c = l.filter(cabe); return c.find(m => m.archivo === a) || c.pop(); }
const libre = () => new Promise((ok, mal) => { const s = net.createServer().on('error', mal).listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });
const local = u => { try { return ['127.0.0.1', 'localhost', '[::1]'].includes(new URL(u).hostname); } catch { return false; } }, pausa = ms => new Promise(r => setTimeout(r, ms));
const pon = o => Object.assign(estado, o), json = async (u, ms = 2500) => (await fetch(u, { signal: AbortSignal.timeout(ms) })).json();
/* ---------- Ollama: firmado por su fabricante, usa NVIDIA si la hay ---------- */
export let modelosOllama = [];
async function listaOllama(u) { const j = await json(u + '/api/tags', 5000); return modelosOllama = (j.models || []).filter(m => !m.remote_host && !m.remote_model && !/[:-]cloud$/.test(m.name) && !/embed/i.test(m.name)).map(m => ({ archivo: m.name, gb: +(m.size / 1e9).toFixed(2), motor: 'ollama' })).sort((a, b) => a.gb - b.gb); }
async function conOllama() {
  let u = 'http://127.0.0.1:11434'; try { if ((await listaOllama(u)).length) return usaOllama(u); } catch { }
  const ex = [WIN && path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Ollama', 'ollama.exe'), !WIN && '/usr/local/bin/ollama'].find(f => f && fs.existsSync(f)), dir = path.join(MOD, 'ollama'); if (!ex || !fs.existsSync(path.join(dir, 'manifests'))) return false;
  const p = await libre(); u = 'http://127.0.0.1:' + p; pon({ fase: 'cargando', detalle: 'Abriendo Ollama con el modelo del pendrive…' }); const h = lanza(ex, ['serve'], { OLLAMA_HOST: '127.0.0.1:' + p, OLLAMA_MODELS: dir, OLLAMA_NO_CLOUD: '1', OLLAMA_NUM_PARALLEL: '1', OLLAMA_FLASH_ATTENTION: '1', OLLAMA_KV_CACHE_TYPE: 'q8_0', OLLAMA_KEEP_ALIVE: '2h' });
  for (let i = 0; i < 60 && h.vivo; i++) { await pausa(500); try { if ((await listaOllama(u)).length) return usaOllama(u); break; } catch { } } await parar(); return false;
}
const usaOllama = u => { const m = elegir(modelosOllama); if (!m) return false; pon({ fase: 'listo', tipo: 'ollama', url: u, modelo: m.archivo, detalle: '', ligero: m.gb < 1.2 }); previa(); return true; };
// Lee de antemano las instrucciones fijas: el primer mensaje ya no espera por ellas.
const previa = () => setTimeout(() => hablar([{ role: 'system', content: calentar.texto() }, { role: 'user', content: 'Hola' }], { max: 1 }).catch(() => { }), 50);
/* ---------- llama.cpp del pendrive ---------- */
function lanza(bin, args, env = {}) { const h = { vivo: true, err: '' }; let p; try { p = spawn(bin, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], cwd: path.dirname(bin), env: { ...process.env, ...env } }); } catch (e) { h.vivo = false; h.err = e.message; return h; } proc = p; h.p = p; const g = d => h.err = (h.err + d).slice(-3000); p.stdout.on('data', g); p.stderr.on('data', g); p.on('error', e => { h.vivo = false; h.err += e.message; }); p.on('exit', c => { h.vivo = false; h.cod = c; if (proc === p) { proc = null; if (estado.fase === 'listo') { pon({ fase: 'cargando', detalle: 'La IA se ha cerrado. Reiniciando…' }); setTimeout(() => arrancar().catch(() => { }), 1500); } } }); return h; }
let fallos = 0; async function conLlama() {
  const m = elegir(modelos()), bin = buscarBin('llama-server'); if (!m || !bin || fallos >= 2) return false; const puerto = await libre(), a = ajustes(), lig = m.gb < 1.2; pon({ fase: 'cargando', tipo: 'llama', modelo: m.archivo, detalle: `Cargando ${m.gb.toLocaleString('es-ES')} GB desde el pendrive…`, url: 'http://127.0.0.1:' + puerto, ligero: lig });
  const h = lanza(bin, ['-m', path.join(MOD, m.archivo), '--host', '127.0.0.1', '--port', String(puerto), '-c', String(lig ? Math.min(8192, a.contexto) : a.contexto), '-np', '1', '--jinja', ...(a.hilos ? ['-t', String(a.hilos)] : [])], { LLAMA_ARG_OFFLINE: '1' });
  for (let i = 0; i < 1200 && h.vivo; i++) { try { if ((await fetch(estado.url + '/health', { signal: AbortSignal.timeout(2000) })).ok) { pon({ fase: 'listo', detalle: '' }); previa(); return true; } } catch { } await pausa(600); }
  fallos++; ultimo = /alloc|memory/i.test(h.err) ? 'faltaba memoria' : 'el sistema no lo ha abierto: ' + (h.err.trim().split('\n').pop() || 'código ' + h.cod).slice(0, 160); proc = null; return false;
}
/* ---------- motor dentro del navegador: Chrome y Edge ya están firmados, no hay nada que bloquear ---------- */
let ultimo = '', cola = [], esperan = [], trabajos = new Map(), visto = 0, nt = 0;
function conNavegador() { const l = modelos().filter(m => m.gb < 3.9), m = elegir(l); if (!m) return false; pon({ fase: 'cargando', tipo: 'navegador', url: '', modelo: m.archivo, ligero: m.gb < 1.2, detalle: 'Cargando la IA dentro del navegador. Deja esta pestaña abierta…' }); return true; }
export const calentar = { texto: () => '' };   // lo que la IA lee siempre: se deja leído al arrancar
export const navegador = {
  config: () => { if (estado.tipo === 'navegador') { pon({ fase: 'cargando', detalle: 'Cargando la IA dentro del navegador. Deja esta pestaña abierta…' }); visto = Date.now(); for (const [k, t] of trabajos) if (!cola.some(j => j.id === k)) t.mal(new Error('Se ha recargado la pestaña de la IA. Vuelve a preguntar.')); } return navegador.datos(); },
  datos: () => ({ activo: estado.tipo === 'navegador', modelo: estado.modelo, grafica: ajustes().grafica, hilos: ajustes().hilos, previo: calentar.texto(), contexto: Math.min(8192, ajustes().contexto) }),
  siguiente: (mod, s) => { visto = Date.now(); if (estado.tipo !== 'navegador' || mod !== estado.modelo) return { cambia: true }; if (estado.fase === 'cargando') pon({ fase: 'listo', detalle: '' }); return cola.length ? cola.shift() : new Promise(r => { const t = setTimeout(() => { esperan = esperan.filter(x => x !== f); r(null); }, 20000), f = j => { clearTimeout(t); r(j); }; esperan.push(f); s?.on('close', () => { if (esperan.includes(f)) { esperan = esperan.filter(x => x !== f); clearTimeout(t); r(null); } }); }); },
  devuelve: j => { if (j?.id) { const e = esperan.shift(); e ? e(j) : cola.unshift(j); } },
  estado: b => { visto = Date.now(); if (estado.tipo === 'navegador') pon(b.listo ? { fase: 'listo', detalle: '', gpu: !!b.gpu } : b.error ? { fase: 'error', detalle: 'La IA del navegador no ha podido cargar: ' + String(b.error).slice(0, 200) } : { fase: 'cargando', detalle: b.detalle }); },
  llega: (id, b) => { visto = Date.now(); const t = trabajos.get(id); if (!t) return { sigue: false }; if (b.error) t.mal(new Error(b.error)); else { if (b.texto) t.trozo(b.texto); if (b.fin) t.ok(b.corte || 'stop'); } return { sigue: !t.fuera }; }
};
function pideNavegador(c, senal, trozo) { if (Date.now() - visto > 90000) throw new SinMotor('La IA corre dentro del navegador: deja abierta una pestaña del programa.'); const id = 't' + ++nt; return new Promise((ok, mal) => { const t = { ok, mal, trozo, fuera: false }; trabajos.set(id, t); senal?.addEventListener('abort', () => { t.fuera = true; mal(Object.assign(new Error('Parado'), { name: 'AbortError' })); }, { once: true }); const j = { id, cuerpo: c }, e = esperan.shift(); e ? e(j) : cola.push(j); t.guardia = setInterval(() => { if (Date.now() - visto > 150000) { cola = cola.filter(x => x !== j); mal(new SinMotor('La pestaña donde corre la IA no responde. Vuelve a abrirla.')); } }, 10000); }).finally(() => { clearInterval(trabajos.get(id)?.guardia); setTimeout(() => trabajos.delete(id), 30000); }); }
export async function arrancar() {
  await parar(); ultimo = ''; fallos = 0; const a = ajustes(); if (a.motor === 'ninguno') return pon({ fase: 'sin IA', tipo: '', modelo: '', detalle: 'Modo manual. Todo lo demás funciona.' }); await hardware(); await unirPartes();
  if (a.motorUrl) { if (!local(a.motorUrl)) return pon({ fase: 'error', detalle: 'Solo se admiten motores en este mismo equipo (127.0.0.1).' }); const u = a.motorUrl.replace(/\/+$/, '').replace(/\/v1$/, ''); try { if ((await listaOllama(u)).length) return usaOllama(u); } catch { } try { const j = await json(u + '/v1/models', 5000); return pon({ fase: 'listo', tipo: 'llama', url: u, modelo: j.data?.some(m => m.id === a.modelo) ? a.modelo : j.data?.[0]?.id || '', detalle: '', ligero: false }); } catch { return pon({ fase: 'error', detalle: `No responde el motor de ${u}. ¿Está abierto?` }); } }
  pon({ fase: 'cargando', detalle: 'Buscando el mejor motor para este ordenador…' }); const M = { ollama: [conOllama], pendrive: [conLlama], navegador: [conNavegador] }[a.motor] || [conOllama, conNavegador];
  for (const f of M) { if (await f()) return estado; if (ultimo) break; } pon({ fase: modelos().length ? 'error' : 'sin modelo', tipo: '', detalle: modelos().length ? 'No ha arrancado ese motor' + (ultimo ? ': ' + ultimo : '') + '. Puedes elegir otro motor en Ajustes.' : 'No hay ningún modelo en la carpeta «modelos».' }); return estado;
}
export async function parar() { const p = proc; proc = null; pon({ fase: 'parado', detalle: '', tipo: '' }); if (p) { p.kill(); await new Promise(r => { p.once('exit', r); setTimeout(r, 4000); }); } }
export const contexto = () => estado.tipo === 'navegador' || estado.ligero ? Math.min(8192, ajustes().contexto) : ajustes().contexto;
export class SinMotor extends Error { }
export const fichas = t => Math.ceil(t.length / 3.3);   // estimación prudente para español
export async function hablar(m, o = {}) { const t0 = Date.now(); let t1 = 0; const r = await pedir(m, { ...o, alLlegar: x => { t1 ||= Date.now(); o.alLlegar?.(x); } }), fin = Date.now(); return { ...r, ms: fin - t0, tps: t1 && fin - t1 > 400 ? +(fichas(r.texto) / ((fin - t1) / 1000)).toFixed(1) : 0 }; }
async function pedir(messages, { max = 1600, temperatura, esquema, senal, alLlegar } = {}) {
  if (estado.fase !== 'listo') throw new SinMotor(estado.detalle || 'La IA todavía no está lista.');
  const cuerpo = { model: estado.modelo || 'local', messages, stream: true, max_tokens: max, temperature: temperatura ?? Math.min(ajustes().temperatura, estado.ligero ? .45 : 2), top_p: .9, chat_template_kwargs: { enable_thinking: false }, cache_prompt: true };
  if (esquema) cuerpo.response_format = { type: 'json_schema', json_schema: { name: 'salida', strict: true, schema: esquema } };
  if (estado.tipo === 'navegador') { let t = ''; const corte = await pideNavegador(cuerpo, senal, x => { t += x; alLlegar?.(x); }); return { texto: t.replace(/<think>[\s\S]*?<\/think>/g, '').trim(), cortado: corte === 'length' }; }
  if (estado.tipo === 'ollama') {
    const r = await fetch(estado.url + '/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, signal: senal, body: JSON.stringify({ model: estado.modelo, messages, stream: true, think: /gpt-oss/i.test(estado.modelo) ? 'low' : false, keep_alive: '2h', ...(esquema ? { format: esquema } : {}), options: { num_ctx: contexto(), num_predict: max + (/gpt-oss/i.test(estado.modelo) ? 700 : 0), temperature: cuerpo.temperature, top_p: .9 } }) });
    if (!r.ok) throw new Error('Ollama respondió con error: ' + (await r.text()).slice(0, 300)); let q = '', t = '', c = ''; const d = new TextDecoder(); for await (const b of r.body) { q += d.decode(b, { stream: true }); const l = q.split('\n'); q = l.pop(); for (const x of l) if (x.trim()) { const j = JSON.parse(x); if (j.error) throw new Error(j.error); if (j.message?.content) { t += j.message.content; alLlegar?.(j.message.content); } if (j.done) c = j.done_reason; } } return { texto: t.trim(), cortado: c === 'length' };
  }
  const r = await fetch(estado.url + '/v1/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo), signal: senal });
  if (!r.ok) { const t = await r.text(); const e = new Error('El motor respondió con error: ' + t.slice(0, 300)); e.desborda = /context|exceed/i.test(t); throw e; }
  let resto = '', todoT = '', corte = ''; const dec = new TextDecoder(); let pensando = false;
  for await (const b of r.body) {
    resto += dec.decode(b, { stream: true }); const l = resto.split('\n'); resto = l.pop();
    for (const x of l) { if (!x.startsWith('data:')) continue; const d = x.slice(5).trim(); if (d === '[DONE]') continue; let j; try { j = JSON.parse(d); } catch { continue; } if (j.error) throw new Error(j.error.message || 'Error del motor'); const c = j.choices?.[0]; if (c?.finish_reason) corte = c.finish_reason; let t = c?.delta?.content || ''; if (!t) continue;
      if (t.includes('<think>')) pensando = true; if (pensando) { if (t.includes('</think>')) { pensando = false; t = t.split('</think>').pop(); } else continue; } todoT += t; alLlegar?.(t); }
  } return { texto: todoT.trim(), cortado: corte === 'length' };
}
export const enJson = async (messages, esquema, o = {}) => { const { texto } = await hablar(messages, { ...o, esquema, temperatura: .2 }); const m = texto.match(/\{[\s\S]*\}/); if (!m) throw new Error('El modelo no devolvió datos válidos.'); return JSON.parse(m[0]); };

// Chat sin límite: lo antiguo se resume y sigue guardado entero en el pendrive.
export function previstos(chat, sistema) { const c = uno('select * from chats where id=?', chat); const m = todo('select id,rol,texto from mensajes where chat=? and id>? order by id', chat, c.hasta); return { c, m, usados: fichas(sistema + c.resumen) + m.reduce((s, x) => s + fichas(x.texto) + 6, 0) }; }
export async function compactar(chat, sistema, { reserva = 1900, forzar = false } = {}) {
  const tope = Math.floor((contexto() - reserva) * .85); let { c, m, usados } = previstos(chat, sistema); if (!forzar && usados <= tope) return false;
  let quedan = 0, i = m.length - 1; const meta = Math.floor(tope * (forzar ? .3 : .45)); while (i > 0 && quedan + fichas(m[i].texto) < meta) quedan += fichas(m[i--].texto);
  const viejos = m.slice(0, i + 1).filter(x => x.id !== m.at(-1).id); if (!viejos.length) return false; let resumen = c.resumen;
  for (let k = 0; k < viejos.length;) { let bl = '', cab = Math.floor(tope * .5) * 3.3; do { bl += `${viejos[k].rol === 'user' ? 'PERSONA' : viejos[k].rol === 'adjunto' ? 'ADJUNTO' : 'ASISTENTE'}: ${viejos[k].texto.slice(0, cab)}\n\n`; k++; } while (k < viejos.length && bl.length + viejos[k].texto.length < cab);
    try { resumen = (await hablar([{ role: 'system', content: 'Actualizas la memoria de una conversación larga. Conserva: objetivo, decisiones tomadas por la persona, datos y cifras exactos, claves de cita con su @, correcciones de estilo, y tareas pendientes. Distingue lo que decidió la persona de lo que solo se propuso. Escribe en español, en viñetas breves, máximo 350 palabras. No añadas nada nuevo.' }, { role: 'user', content: `MEMORIA ACTUAL:\n${resumen || '(vacía)'}\n\nCONVERSACIÓN QUE HAY QUE INCORPORAR:\n${bl}` }], { max: 800, temperatura: .2 })).texto; }
    catch (e) { if (e instanceof SinMotor) return false; resumen = (resumen + '\n' + viejos.map(v => '- ' + v.texto.slice(0, 160).replace(/\s+/g, ' ')).join('\n')).slice(-5000); break; } }
  hacer('update chats set resumen=?,hasta=?,compactado=compactado+1 where id=?', resumen, viejos.at(-1).id, chat); return true;
}
