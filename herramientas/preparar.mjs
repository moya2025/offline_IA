// Descarga una IA mejor en el pendrive. Se puede repetir: sigue donde se quedó.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { execFileSync, spawn } from 'node:child_process'; import { createInterface } from 'node:readline/promises'; import { pideJson, baja, espera } from './red.mjs';
const RAIZ = path.resolve(import.meta.dirname, '..'), MO = path.join(RAIZ, 'modelos'), HF = process.env.PLUMA_HF || 'https://huggingface.co', args = process.argv.slice(2), WIN = process.platform === 'win32';
const rl = createInterface({ input: process.stdin, output: process.stdout }), pre = async (t, d) => args.includes('--auto') ? d : (await rl.question(t)).trim() || d, gb = n => (n / 1e9).toFixed(1).replace('.', ',') + ' GB';
const ollama = [process.env.PLUMA_OLLAMA, WIN && path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Ollama', 'ollama.exe'), !WIN && '/usr/local/bin/ollama'].find(f => f && fs.existsSync(f));
const ram = Math.round(os.totalmem() / 1.074e9); let nv = null; try { const m = execFileSync('nvidia-smi', ['--query-gpu=name,memory.total', '--format=csv,noheader,nounits'], { stdio: ['ignore', 'pipe', 'ignore'], timeout: 8000 }).toString().match(/^(.*),\s*(\d+)/); if (m) nv = { n: m[1].trim(), v: Math.round(m[2] / 1024) }; } catch { }
const v = nv?.v || 0, tam = v >= 24 ? '27B' : v >= 8 || ram >= 15 ? '9B' : '4B', f = fs.statfsSync(RAIZ);
console.log(`\n  MEJORAR LA IA (necesita internet solo ahora)\n\n  Memoria: ${ram} GB. ${nv ? `NVIDIA ${nv.n}, ${nv.v} GB.` : 'Sin NVIDIA detectada.'} Libre en el pendrive: ${gb(Number(f.bavail) * f.bsize)}.\n\n  1  Qwen3.5 4B, unos 3 GB. TODO en el pendrive, sin instalar nada (recomendado).\n     Usa la tarjeta gráfica si el navegador la admite. No pasa de 8 GB de memoria.\n  2  Qwen3.5 ${tam} con Ollama. Escribe mejor, pero gasta más memoria.\n     Hay que instalar Ollama en el ordenador (programa oficial de ollama.com). ${ollama ? 'Ya lo tienes.' : 'Todavía no lo tienes.'}`);
if (WIN) try { if (/\bFAT32\b/i.test(execFileSync('fsutil', ['fsinfo', 'volumeinfo', path.parse(RAIZ).root]).toString())) console.log('\n  ATENCIÓN: el pendrive está en FAT32 y no admite archivos de más de 4 GB. La opción 2 necesita exFAT.'); } catch { }
const op = await pre(`\n  Opción [1]: `, '1');
try {
  if (op === '2') {
    if (!ollama) { console.log('\n  Descarga Ollama de su web oficial, https://ollama.com/download, instálalo y vuelve a abrir MEJORAR_IA.bat.'); process.exitCode = 1; }
    else {
      const t = (await pre(`  Tamaño: 4B, 9B o 27B [${tam}]: `, tam)).toLowerCase().replace(/[^\d]/g, ''); if (!['4', '9', '27'].includes(t)) throw new Error('ese tamaño no está en la lista'); const tag = `qwen3.5:${t}b`, host = '127.0.0.1:' + (11500 + Math.floor(Math.random() * 400)), env = { ...process.env, OLLAMA_HOST: host, OLLAMA_MODELS: path.join(MO, 'ollama') }; fs.mkdirSync(env.OLLAMA_MODELS, { recursive: true }); console.log(`\n· Descargando ${tag} en el pendrive`);
      const s = spawn(ollama, ['serve'], { env, stdio: 'ignore', windowsHide: true }); let mal = null; s.on('error', e => mal = e); try { let ok = false; for (let i = 0; i < 40 && !ok && !mal; i++) { await espera(500); ok = await fetch(`http://${host}/api/version`).then(r => r.ok, () => false); } if (!ok) throw new Error('Ollama no ha arrancado' + (mal ? ': ' + mal.message : '')); rl.pause(); const c = await new Promise(r => spawn(ollama, ['pull', tag], { env, stdio: 'inherit' }).on('exit', r).on('error', () => r(1))); if (c) throw new Error('no se ha podido descargar ' + tag); } finally { s.kill(); }
      console.log('\n  LISTO. Abre INICIAR.bat. Si el modelo es de 9B o más, sube antes «Memoria máxima para la IA» en Ajustes.');
    }
  } else {
    const des = path.join(MO, 'Qwen3.5-4B-Q4_K_M.gguf'); if (fs.existsSync(des)) console.log('\n  Ya lo tienes.'); else { const a = (await pideJson(`${HF}/api/models/unsloth/Qwen3.5-4B-GGUF/tree/main`)).filter(x => /(^|-)Q4_K_M\.gguf$/.test(x.path)).sort((x, y) => x.path.length - y.path.length)[0]; if (!a) throw new Error('no encuentro el modelo'); console.log(`\n· ${a.path}, ${gb(a.size)}`); await baja(`${HF}/unsloth/Qwen3.5-4B-GGUF/resolve/main/${a.path}`, des, { sha256: a.lfs?.oid }); }
    console.log('\n  LISTO. Abre INICIAR.bat.');
  }
} catch (e) { console.log('\n  NO SE PUDO: ' + e.message + '\n  Vuelve a ejecutarlo: sigue donde se quedó.'); process.exitCode = 1; } rl.close();
