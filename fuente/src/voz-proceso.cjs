// Reconocimiento y síntesis de voz. Vive en su propio proceso: si algo falla aquí, el programa sigue abierto.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const [, , MOTOR, CARPETA] = process.argv, FM = 16000, V = 512, nucleos = Math.max(1, Math.min(8, Math.floor(os.availableParallelism() / 2)));
const s = require(path.join(MOTOR, 'node_modules', 'sherpa-onnx-node')); // La biblioteca de voz no entiende rutas con acentos en Windows: se trabaja desde su carpeta y con rutas cortas, que nunca los llevan.
process.chdir(CARPETA); const MODELOS = '.', corta = f => path.relative(CARPETA, f) || f;
let oido = null, calientes = ''; const voces = new Map(), sesiones = new Map();
const manda = m => { try { process.send(m); } catch { } };
function abreOido() { if (oido) return oido; const M = path.join(MODELOS, 'oido'), hot = path.join(process.env.IA_TMP || os.tmpdir(), 'palabras-' + process.pid + '.txt'); fs.writeFileSync(hot, calientes || 'Word\n');
  oido = new s.OfflineRecognizer({ featConfig: { sampleRate: FM, featureDim: 80 }, modelConfig: { transducer: { encoder: M + '/encoder.int8.onnx', decoder: M + '/decoder.int8.onnx', joiner: M + '/joiner.int8.onnx' }, tokens: M + '/tokens.txt', numThreads: nucleos, provider: 'cpu', modelType: 'nemo_transducer', modelingUnit: 'bpe', bpeVocab: M + '/bpe.vocab', debug: 0 }, decodingMethod: 'modified_beam_search', maxActivePaths: 4, hotwordsFile: corta(hot), hotwordsScore: 2 }); try { fs.rmSync(hot); } catch { } return oido; }
function entiende(x) { const r = abreOido(); if (x.length < FM * .25) { const y = new Float32Array(FM * .25 | 0); y.set(x); x = y; } const st = r.createStream(); st.acceptWaveform({ sampleRate: FM, samples: x }); r.decode(st); return (r.getResult(st).text || '').trim(); }
const nuevoVad = (pausa, max = 25) => new s.Vad({ sileroVad: { model: path.join(MODELOS, 'silero_vad.onnx'), threshold: .5, minSilenceDuration: pausa, minSpeechDuration: .2, windowSize: V, maxSpeechDuration: max }, sampleRate: FM, numThreads: 1, provider: 'cpu', debug: 0 }, max + 10);
function abreVoz(id) { if (voces.has(id)) return voces.get(id); const d = path.join(MODELOS, 'voces'), v = JSON.parse(fs.readFileSync(path.join(d, 'voces.json'), 'utf8')).find(x => x.id === id); if (!v) throw new Error('Esa voz no está en el pendrive.'); let t = [...voces.values()].find(x => x.modelo === v.modelo)?.t;
  t ||= new s.OfflineTts({ model: { vits: { model: path.join(d, v.modelo + '.onnx'), tokens: path.join(d, v.modelo + '.tokens.txt'), dataDir: path.join(d, 'espeak-ng-data'), noiseScale: .667, noiseScaleW: .8, lengthScale: 1 }, numThreads: Math.min(4, nucleos + 1), provider: 'cpu' }, maxNumSentences: 1 }); const r = { t, sid: v.sid || 0, modelo: v.modelo }; voces.set(id, r); return r; }
function wav(x, fm) { const b = Buffer.alloc(44 + x.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(fm, 24); b.writeUInt32LE(fm * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40); for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.max(-1, Math.min(1, x[i])) * 32767 | 0, 44 + i * 2); return b; }
const aFloat = p => { const f = new Float32Array(p.length); for (let i = 0; i < p.length; i++) f[i] = p[i] / 32768; return f; };
/* escucha en directo: el micrófono llega a trozos, sale texto provisional y texto firme en cada pausa */
class Sesion {
  constructor(id, pausa) { this.id = id; this.vad = nuevoVad(pausa); this.resto = new Float32Array(0); this.previo = []; this.dicho = []; this.n = 0; this.leido = 0; this.hablando = false; }
  audio(pcm) {
    let x = aFloat(pcm); if (this.resto.length) { const y = new Float32Array(this.resto.length + x.length); y.set(this.resto); y.set(x, this.resto.length); x = y; } let i = 0;
    for (; i + V <= x.length; i += V) { const w = x.slice(i, i + V); this.vad.acceptWaveform(w); const h = this.vad.isDetected(); if (h) { if (!this.hablando) { this.hablando = true; this.dicho = this.previo.slice(-14); this.n = this.dicho.length * V; this.leido = 0; manda({ t: 'ses', id: this.id, hablando: true }); } } this.previo.push(w); if (this.previo.length > 20) this.previo.shift(); if (this.hablando) { this.dicho.push(w); this.n += V; }
      while (!this.vad.isEmpty()) { const g = this.vad.front(false); this.vad.pop(); const t = entiende(this.junta() || g.samples); this.hablando = this.vad.isDetected(); this.dicho = []; this.n = 0; this.leido = 0; manda({ t: 'ses', id: this.id, firme: t, hablando: this.hablando }); } }
    this.resto = x.slice(i);
  }
  junta() { if (!this.n) return null; const y = new Float32Array(this.n); let o = 0; for (const w of this.dicho) { y.set(w, o); o += V; } return y; }
  provisional() { if (!this.hablando || this.n - this.leido < FM * .45 || this.n < FM * .5) return; this.leido = this.n; const t = entiende(this.junta()); if (t) manda({ t: 'ses', id: this.id, provisional: t, hablando: true }); }
  cierra() { this.vad.flush(); while (!this.vad.isEmpty()) { const g = this.vad.front(false); this.vad.pop(); manda({ t: 'ses', id: this.id, firme: entiende(this.junta() || g.samples) }); this.dicho = []; this.n = 0; } manda({ t: 'ses', id: this.id, fin: true }); }
}
let tic = null; const luego = () => { tic ||= setTimeout(() => { tic = null; for (const x of sesiones.values()) try { x.provisional(); } catch { } }, 60); };
/* archivos largos: se parten por las pausas y cada parte lleva su minuto */
async function archivo(m) {
  const fd = fs.openSync(m.ruta, 'r'), total = fs.fstatSync(fd).size / 2, vad = nuevoVad(.35, 22), b = Buffer.alloc(V * 2 * 64); let leido = 0, u = 0, resto = Buffer.alloc(0); const antes = FM / 2; for (let i = 0; i < antes; i += V) vad.acceptWaveform(new Float32Array(V));   // medio segundo de silencio: así no se pierde la primera palabra
  const saca = () => { while (!vad.isEmpty()) { const g = vad.front(false), ini = g.start; vad.pop(); const t = entiende(g.samples); if (t) manda({ t: 'parte', id: m.id, ms: Math.max(0, Math.round((ini - FM / 2) / FM * 1000)), texto: t }); } };
  try { for (; ;) { const n = fs.readSync(fd, b, 0, b.length, null); if (!n) break; const c = Buffer.concat([resto, b.subarray(0, n)]), k = Math.floor(c.length / 2 / V) * V; for (let i = 0; i < k; i += V) { const f = new Float32Array(V); for (let j = 0; j < V; j++) f[j] = c.readInt16LE((i + j) * 2) / 32768; vad.acceptWaveform(f); } resto = c.subarray(k * 2); leido += k; saca(); if (Date.now() - u > 400) { u = Date.now(); manda({ t: 'avance', id: m.id, pct: Math.round(leido / total * 100) }); await new Promise(setImmediate); if (cancelados.has(m.id)) break; } } vad.flush(); saca(); } finally { fs.closeSync(fd); }
}
const cancelados = new Set();
process.on('message', async m => {
  try {
    if (m.t === 'prepara') { calientes = m.palabras || ''; abreOido(); if (m.voz) abreVoz(m.voz).t.generate({ text: 'Hola.', sid: 0, speed: 1, enableExternalBuffer: false }); manda({ t: 'ok', id: m.id }); }
    else if (m.t === 'abre') { sesiones.set(m.ses, new Sesion(m.ses, m.pausa || .8)); abreOido(); manda({ t: 'ok', id: m.id }); }
    else if (m.t === 'audio') { const x = sesiones.get(m.ses); if (x) { x.audio(m.pcm); luego(); } }
    else if (m.t === 'cierra') { const x = sesiones.get(m.ses); sesiones.delete(m.ses); x?.cierra(); }
    else if (m.t === 'archivo') { await archivo(m); manda({ t: 'ok', id: m.id }); }
    else if (m.t === 'para') cancelados.add(m.que);
    else if (m.t === 'habla') { const v = abreVoz(m.voz), a = v.t.generate({ text: m.texto, sid: v.sid, speed: m.ritmo || 1, enableExternalBuffer: false }); manda({ t: 'ok', id: m.id, wav: wav(a.samples, a.sampleRate) }); }
  } catch (e) { manda({ t: 'mal', id: m.id ?? m.ses, error: e.message }); }
});
process.on('disconnect', () => process.exit(0)); manda({ t: 'listo' });
