// Motor de lenguaje: Ollama, incluido en el pendrive. Se habla con él solo por 127.0.0.1 y con la nube apagada.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import net from 'node:net'; import http from 'node:http'; import { spawn, execFile } from 'node:child_process';
import { RAIZ, DATOS, ajustes, todo, uno, hacer } from './base.mjs';
export const estado = { fase: 'parado', tipo: '', modelo: '', detalle: '', url: '', ligero: false, ve: false, gpu: null };
const WIN = process.platform === 'win32', MOD = process.env.IA_MODELOS || path.join(RAIZ, 'modelos', 'ollama'), VISION = 'vision:500m';
const hay = l => l.find(f => f && fs.existsSync(f)), pausa = ms => new Promise(r => setTimeout(r, ms)), pon = o => Object.assign(estado, o);
// Conexión con el motor sin límite de espera: «fetch» corta a los cinco minutos, y leer un archivo largo sin tarjeta gráfica puede tardar más.
const pideA = (u, { method = 'GET', headers = {}, body, signal } = {}) => new Promise((ok, mal) => { const r = http.request(u, { method, signal, agent: false, headers: { ...headers, ...(body === undefined ? {} : { 'content-length': Buffer.byteLength(body) }) } }, res => { const todo = async () => { const l = []; for await (const c of res) l.push(c); return Buffer.concat(l).toString('utf8'); }; ok({ ok: res.statusCode < 300, status: res.statusCode, body: res, text: todo, json: async () => JSON.parse(await todo()) }); }); r.on('error', mal); r.end(body); });
const incluido = () => process.env.IA_OLLAMA || hay([path.join(RAIZ, 'motor', 'ollama', WIN ? 'ollama.exe' : 'bin/ollama')]);
let proc = null, turno = 0, gpu;
export async function hardware() {
  if (gpu === undefined) gpu = await new Promise(ok => execFile(hay([WIN && path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'nvidia-smi.exe')]) || 'nvidia-smi', ['--query-gpu=name,memory.total,driver_version', '--format=csv,noheader,nounits'], { timeout: 8000, windowsHide: true }, (e, o) => { const m = !e && o.split('\n').map(l => l.match(/^(.*?),\s*(\d+),\s*([\d.]+)/)).filter(Boolean).sort((a, b) => b[2] - a[2])[0]; ok(m ? { nombre: m[1].replace(/^NVIDIA\s*/i, '').trim(), vram: Math.round(m[2] / 1024), driver: m[3] } : null); }));
  return { ram: Math.round(os.totalmem() / 1.074e9), nucleos: os.availableParallelism(), gpu };
}
/* ---------- modelos ---------- */
export let modelos = [];
const json = async (u, ms = 5000, cuerpo) => { const r = await pideA(u, { signal: AbortSignal.timeout(ms), ...(cuerpo ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) } : {}) }); const j = await r.json(); if (!r.ok) throw new Error(j.error || 'error ' + r.status); return j; };
export const ocupa = m => m.gb * 1.12 + .5 + contexto() / 32768 * .6, cabe = m => ocupa(m) <= Math.max(gpu?.vram || 0, os.totalmem() / 1.074e9 * .7);
export async function lista(u = estado.url) {
  const j = await json(u + '/api/tags'), l = (j.models || []).filter(m => !m.remote_host && !m.remote_model && !/[:-]cloud$/.test(m.name) && !/embed/i.test(m.name)).map(m => ({ archivo: m.name, gb: +(m.size / 1e9).toFixed(2), ve: (m.capabilities || []).includes('vision') }));
  for (const m of l) if (!m.ve) try { m.ve = ((await json(u + '/api/show', 5000, { model: m.archivo })).capabilities || []).includes('vision'); } catch { } return modelos = l.sort((a, b) => a.gb - b.gb);
}
export const deTexto = () => modelos.filter(m => m.archivo !== VISION); const elegir = () => { const l = deTexto(), a = ajustes().modelo; return l.find(m => m.archivo === a) || l.filter(cabe).pop() || l[0]; };
// Modelos más grandes que merecen la pena según la tarjeta gráfica. Se descargan solo si la persona lo pide y pone su PIN.
export const MEJORES = [{ id: 'qwen3.5:9b', nombre: 'Qwen3.5 9B', gb: 6.6, pide: 8, para: 'Escribe mejor y ve imágenes con detalle.' }, { id: 'qwen3.5:4b-q4_K_M', nombre: 'Qwen3.5 4B con visión', gb: 3.4, pide: 5, para: 'Como el incluido, y además entiende fotos y vídeos mucho mejor.' }, { id: 'gpt-oss:20b', nombre: 'gpt-oss 20B', gb: 14, pide: 16, para: 'Razona mejor en encargos difíciles.' }, { id: 'qwen3.6:35b-a3b', nombre: 'Qwen3.6 35B A3B', gb: 24, pide: 24, para: 'El mejor para textos largos.' }];
/* ---------- arrancar ---------- */
const libre = () => new Promise((ok, mal) => { const s = net.createServer().on('error', mal).listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });
const local = u => { try { return ['127.0.0.1', 'localhost', '[::1]'].includes(new URL(u).hostname); } catch { return false; } };
// Dónde trabaja la IA de verdad: lo dice el propio motor al abrirse.
let donde = { lib: '', nombre: '', capas: null, gpu: 0, cpu: 0 }; function mira(l) { let m; if (l.includes('inference compute') && (m = l.match(/library="?([\w.-]+)/)) && !/^cpu$/i.test(m[1])) donde.lib ||= m[1], donde.nombre ||= l.match(/description="([^"]*)"/)?.[1] || l.match(/ name="?([^" ]*)/)?.[1] || ''; else if (m = l.match(/offloaded (\d+)\/(\d+) layers to GPU/)) donde.capas = [+m[1], +m[2]]; else if (m = l.match(/load_tensors:\s+(\S+) model buffer size =\s*([\d.]+) MiB/)) /^(CPU|AMX|BLAS)/i.test(m[1]) ? donde.cpu += +m[2] : donde.gpu += +m[2]; }
export const calentar = { texto: () => '' };   // lo que la IA lee siempre: se deja leído al arrancar
function lanza(bin, args, env) {
  const h = { vivo: true, err: '' }; let p; try { p = spawn(bin, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], cwd: path.dirname(bin), env: { ...process.env, ...env } }); } catch (e) { h.vivo = false; h.err = e.message; return h; }
  proc = h.p = p; let cola = ''; const g = d => { h.err = (h.err + d).slice(-6000); cola += d; const l = cola.split('\n'); cola = l.pop().slice(-2000); for (const x of l) mira(x); }; p.stdout.on('data', g); p.stderr.on('data', g); p.on('error', e => { h.vivo = false; h.err += e.message; });
  p.on('exit', c => { h.vivo = false; h.cod = c; if (proc === p) { proc = null; if (['listo', 'cargando'].includes(estado.fase) && h.listo) { pon({ fase: 'cargando', detalle: 'La IA se ha cerrado. La vuelvo a abrir…' }); setTimeout(() => arrancar().catch(() => { }), 1500); } } }); return h;
}
export async function arrancar() {
  await parar(); const mio = ++turno, sigo = () => mio === turno, a = ajustes(); if (a.motor === 'ninguno') return pon({ fase: 'sin IA', detalle: 'Modo sin IA. Todo lo demás funciona.' }); await hardware();
  let u = '', h = null;
  if (a.motorUrl) { if (!local(a.motorUrl)) return pon({ fase: 'error', detalle: 'Solo se admiten motores en este mismo ordenador (127.0.0.1).' }); u = a.motorUrl.replace(/\/+$/, '').replace(/\/v1$/, ''); }
  else if (a.motor === 'instalado') u = 'http://127.0.0.1:11434';
  else {
    const ex = incluido(); if (!ex) return pon({ fase: 'error', detalle: 'Falta la carpeta «motor/ollama». Descomprime otra vez el ZIP completo.' }); if (!fs.existsSync(path.join(MOD, 'blobs'))) return pon({ fase: 'error', detalle: 'Falta la carpeta «modelos/ollama». Descomprime otra vez el ZIP completo.' });
    const p = await libre(), casa = path.join(DATOS, 'motor'); u = 'http://127.0.0.1:' + p; pon({ fase: 'cargando', detalle: 'Abriendo la IA…' });
    // Todo se queda en el pendrive: la carpeta personal de este ordenador no se toca. Sin nube y sin buscar versiones nuevas.
    h = lanza(ex, ['serve'], { OLLAMA_HOST: '127.0.0.1:' + p, OLLAMA_MODELS: MOD, OLLAMA_NO_CLOUD: '1', OLLAMA_NOPRUNE: '1', OLLAMA_NUM_PARALLEL: '1', OLLAMA_MAX_LOADED_MODELS: '2', OLLAMA_FLASH_ATTENTION: '1', OLLAMA_KV_CACHE_TYPE: 'q8_0', OLLAMA_KEEP_ALIVE: '4h', OLLAMA_LOAD_TIMEOUT: '20m', HOME: casa, USERPROFILE: casa, ...(a.grafica ? {} : { CUDA_VISIBLE_DEVICES: '-1', OLLAMA_VULKAN: '0', GGML_VK_VISIBLE_DEVICES: '-1' }) });
  }
  donde = { lib: '', nombre: '', capas: null, gpu: 0, cpu: 0 }; let ok = false; for (let i = 0; i < 240 && sigo() && (!h || h.vivo); i++) { try { await json(u + '/api/version', 2000); ok = true; break; } catch { if (!h && i > 3) break; await pausa(500); } } if (!sigo()) return;
  if (!ok) return pon({ fase: 'error', detalle: h ? 'Windows no ha dejado abrir la IA (motor\\ollama\\ollama.exe): ' + (h.err.trim().split('\n').pop() || 'código ' + h.cod).slice(0, 200) : `No responde el Ollama de este ordenador (${u}). ¿Está abierto?` });
  await lista(u); const m = elegir(); if (!m) return pon({ fase: 'error', detalle: 'No hay ningún modelo en «modelos/ollama».' });
  pon({ fase: 'cargando', tipo: h ? 'incluido' : 'instalado', url: u, modelo: m.archivo, ligero: m.gb < 1.2, ve: m.ve || modelos.some(x => x.archivo === VISION), detalle: `Cargando la IA (${m.gb.toLocaleString('es-ES')} GB)${gpu && a.grafica ? ' en la NVIDIA' : ''}…` }); if (h) h.listo = true;
  // Se carga entera y lee sus instrucciones fijas antes de decir que está lista: así el primer mensaje no espera.
  try { await pedir([{ role: 'system', content: calentar.texto() }, { role: 'user', content: 'Hola' }], { max: 1, forzado: true }); } catch (e) { if (!sigo()) return; return pon({ fase: 'error', detalle: 'La IA no ha podido cargar: ' + e.message.slice(0, 220) }); }
  if (!sigo()) return; await dondeCorre(); pon({ fase: 'listo', detalle: '' }); return estado;
}
export async function dondeCorre() { if (estado.tipo === 'incluido') { estado.gpu = donde.capas ? Math.round(donde.capas[0] / Math.max(1, donde.capas[1]) * 100) : donde.gpu ? Math.round(donde.gpu / (donde.gpu + donde.cpu) * 100) : 0; estado.tarjeta = estado.gpu ? gpu?.nombre || donde.nombre : ''; return estado.gpu; } try { const m = (await json(estado.url + '/api/ps')).models?.find(x => x.name === estado.modelo); estado.gpu = m?.size ? Math.round(m.size_vram / m.size * 100) : 0; estado.tarjeta = gpu?.nombre || ''; } catch { } return estado.gpu; }
export async function parar() { turno++; const p = proc; proc = null; pon({ fase: 'parado', detalle: '', tipo: '', gpu: null }); if (p) { p.kill(); await new Promise(r => { p.once('exit', r); setTimeout(r, 4000); }); } }
export const contexto = () => ajustes().contexto || (gpu && ajustes().grafica && gpu.vram >= 6 ? 32768 : 16384);
export class SinMotor extends Error { }
export const fichas = t => Math.ceil(t.length / 3.3);   // estimación prudente para español
/* ---------- hablar ---------- */
export async function hablar(m, o = {}) { const t0 = Date.now(); let t1 = 0; const r = await pedir(m, { ...o, alLlegar: x => { t1 ||= Date.now(); o.alLlegar?.(x); } }), fin = Date.now(); return { ...r, ms: fin - t0, tps: r.tps || (t1 && fin - t1 > 400 ? +(fichas(r.texto) / ((fin - t1) / 1000)).toFixed(1) : 0) }; }
// Si el motor se cae antes de escribir nada, se levanta solo y se repite una vez.
async function pedir(m, o = {}) { let algo = false; try { return await pedirUna(m, { ...o, alLlegar: x => { algo = true; o.alLlegar?.(x); } }); } catch (e) { if (algo || o.senal?.aborted || !/unexpected EOF|has unexpectedly stopped|runner|socket hang up|aborted|ECONNRESET|ECONNREFUSED|terminated/i.test(e.message + (e.cause?.code || ''))) throw e; await pausa(2500); for (let i = 0; i < 400 && estado.fase === 'cargando' && !o.forzado && !o.senal?.aborted; i++) await pausa(500); return pedirUna(m, o); } }
async function pedirUna(messages, { max = 1600, temperatura, esquema, senal, alLlegar, alPensar, modelo = estado.modelo, piensa = false, ctx = contexto(), forzado, inicio } = {}) {
  if (estado.fase !== 'listo' && !forzado) throw new SinMotor(estado.detalle || 'La IA todavía no está lista.');
  const oss = /gpt-oss/i.test(modelo), a = ajustes(); if (inicio) messages = [...messages, { role: 'assistant', content: inicio }];
  const r = await pideA(estado.url + '/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, signal: senal, body: JSON.stringify({ model: modelo, messages, stream: true, ...(modelo === VISION ? {} : { think: oss ? (piensa ? 'medium' : 'low') : piensa }), keep_alive: modelo === VISION ? '3m' : '4h', ...(esquema ? { format: esquema } : {}), options: { num_ctx: ctx, num_predict: max + (oss ? 700 : piensa ? 2500 : 0), temperature: temperatura ?? Math.min(a.temperatura, estado.ligero ? .45 : 2), top_p: .85, top_k: 30, ...(a.hilos ? { num_thread: a.hilos } : {}), repeat_penalty: 1 } }) });
  if (!r.ok) { const t = await r.text(), e = new Error('La IA respondió con un error: ' + t.slice(0, 300)); e.desborda = /context|exceed/i.test(t); throw e; }
  let q = '', t = inicio || '', c = '', tps = 0; const d = new TextDecoder(); if (inicio) alLlegar?.(inicio);
  for await (const b of r.body) { q += d.decode(b, { stream: true }); const l = q.split('\n'); q = l.pop(); for (const x of l) if (x.trim()) { const j = JSON.parse(x); if (j.error) throw new Error(j.error); if (j.message?.thinking) alPensar?.(j.message.thinking); if (j.message?.content) { t += j.message.content; alLlegar?.(j.message.content); } if (j.done) { c = j.done_reason; if (j.eval_count > 12 && j.eval_duration) tps = +(j.eval_count / (j.eval_duration / 1e9)).toFixed(1); } } }
  return { texto: t.replace(/<think>[\s\S]*?<\/think>/g, '').trim(), cortado: c === 'length', tps };
}
export const enJson = async (messages, esquema, o = {}) => { const { texto } = await hablar(messages, { ...o, esquema, temperatura: o.temperatura ?? .2 }); const m = texto.match(/\{[\s\S]*\}/); if (!m) throw new Error('La IA no devolvió datos válidos.'); return JSON.parse(m[0]); };
// Describe una imagen. Usa el modelo principal si sabe ver; si no, el módulo de visión incluido.
export const quienVe = () => modelos.find(m => m.archivo === estado.modelo)?.ve ? estado.modelo : modelos.some(m => m.archivo === VISION) ? VISION : null;
export async function describir(b64, pregunta, { senal, max = 220 } = {}) {
  const m = quienVe(); if (!m || estado.fase !== 'listo') return null; const poco = m === VISION;
  const r = await pedir([{ role: 'user', content: poco ? 'Describe this image in detail: main subject, people, objects, colors, style and any visible text.' : pregunta || 'Describe esta imagen en español: qué se ve, personas, objetos, colores, estilo y texto visible. Solo lo que se ve.', images: [b64] }], { modelo: m, max, temperatura: .1, senal, ctx: poco ? 4096 : contexto() });
  if (!poco || !r.texto) return { texto: r.texto, modelo: m };
  const t = await pedir([{ role: 'system', content: 'Traduces al español descripciones de imágenes. Respondes solo con la traducción, clara y corta. No añades nada.' }, { role: 'user', content: r.texto }], { max: max + 60, temperatura: .1, senal }); return { texto: t.texto, modelo: m };
}
/* ---------- traer un modelo mejor: solo cuando la persona lo pide con su PIN ---------- */
export async function traer(id, alPaso, senal) {
  if (!estado.url) throw new Error('Abre antes la IA.'); const r = await pideA(estado.url + '/api/pull', { method: 'POST', headers: { 'content-type': 'application/json' }, signal: senal, body: JSON.stringify({ model: id, stream: true }) }); if (!r.ok) throw new Error((await r.text()).slice(0, 300)); let q = '', bien = false; const d = new TextDecoder();
  for await (const b of r.body) { q += d.decode(b, { stream: true }); const l = q.split('\n'); q = l.pop(); for (const x of l) if (x.trim()) { const j = JSON.parse(x); if (j.error) throw new Error(/connect|dial|lookup|proxy|EOF|timeout/i.test(j.error) ? 'No he podido conectar con ollama.com. Comprueba la conexión.' : j.error); if (j.status === 'success') bien = true; alPaso({ que: j.status, hecho: j.completed || 0, total: j.total || 0 }); } } if (!bien) throw new Error('La descarga se ha cortado. Si la repites, sigue por donde iba.'); await lista();
}
export async function quitar(id) { const r = await pideA(estado.url + '/api/delete', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: id }) }); if (!r.ok) throw new Error('No he podido quitar ese modelo.'); await lista(); }

// Chat sin límite: lo antiguo se resume y sigue guardado entero en el pendrive.
export function previstos(chat, sistema) { const c = uno('select * from chats where id=?', chat); const m = todo('select id,rol,texto from mensajes where chat=? and id>? order by id', chat, c.hasta); return { c, m, usados: fichas(sistema + c.resumen) + m.reduce((s, x) => s + fichas(x.texto) + 6, 0) }; }
export async function compactar(chat, sistema, { reserva = 1900, forzar = false } = {}) {
  const tope = Math.max(1200, Math.floor((contexto() - reserva) * .85)); let { c, m, usados } = previstos(chat, sistema); if (!forzar && usados <= tope) return false;
  let quedan = 0, i = m.length - 1; const meta = Math.floor(tope * (forzar ? .3 : .45)); while (i > 0 && quedan + fichas(m[i].texto) < meta) quedan += fichas(m[i--].texto);
  const viejos = m.slice(0, i + 1).filter(x => x.id !== m.at(-1).id); if (!viejos.length) return false; let resumen = c.resumen;
  for (let k = 0; k < viejos.length;) { let bl = '', cab = Math.floor(tope * .5) * 3.3; do { bl += `${viejos[k].rol === 'user' ? 'PERSONA' : viejos[k].rol === 'adjunto' ? 'ADJUNTO' : 'ASISTENTE'}: ${viejos[k].texto.slice(0, cab)}\n\n`; k++; } while (k < viejos.length && bl.length + viejos[k].texto.length < cab);
    try { resumen = (await hablar([{ role: 'system', content: 'Actualizas la memoria de una conversación larga. Conserva: objetivo, decisiones tomadas por la persona, datos y cifras exactos, claves de cita con su @, correcciones de estilo, y tareas pendientes. Distingue lo que decidió la persona de lo que solo se propuso. Escribe en español, en viñetas breves, máximo 350 palabras. No añadas nada nuevo.' }, { role: 'user', content: `MEMORIA ACTUAL:\n${resumen || '(vacía)'}\n\nCONVERSACIÓN QUE HAY QUE INCORPORAR:\n${bl}` }], { max: 800, temperatura: .2 })).texto; }
    catch (e) { if (e instanceof SinMotor) return false; resumen = (resumen + '\n' + viejos.map(v => '- ' + v.texto.slice(0, 160).replace(/\s+/g, ' ')).join('\n')).slice(-5000); break; } }
  hacer('update chats set resumen=?,hasta=?,compactado=compactado+1 where id=?', resumen, viejos.at(-1).id, chat); return true;
}
