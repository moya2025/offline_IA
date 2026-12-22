import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
export const UA = { 'user-agent': 'Pluma/1.0 (uso personal academico)' };
export const espera = ms => new Promise(r => setTimeout(r, ms));
export async function pideJson(u, o = {}) { for (let i = 0; ; i++) { let r; try { r = await fetch(u, { headers: { ...UA, accept: 'application/json', ...o.headers }, signal: AbortSignal.timeout(40000) }); } catch (e) { if (i < 2) { await espera(2000 * (i + 1)); continue; } throw new Error('sin conexión con ' + new URL(u).hostname); } if (r.ok) return r.json(); if (r.status >= 500 && i < 2) { await espera(2000 * (i + 1)); continue; } throw Object.assign(new Error(`${new URL(u).hostname} respondió ${r.status}`), { estado: r.status }); } }
export async function baja(url, destino, { sha256, max = Infinity, tipo, silencio } = {}) {
  if (fs.existsSync(destino)) return 'ya'; const par = destino + '.parte'; fs.mkdirSync(path.dirname(destino), { recursive: true });
  for (let i = 0; ; i++) try {
    const ya = fs.existsSync(par) ? fs.statSync(par).size : 0, r = await fetch(url, { headers: { ...UA, ...(ya ? { range: `bytes=${ya}-` } : {}) }, redirect: 'follow' });
    if (r.status === 416) { fs.rmSync(par); continue; } if (!r.ok) throw Object.assign(new Error(`${new URL(url).hostname} respondió ${r.status}`), { fin: r.status < 500 && r.status !== 429 });
    if (tipo && !tipo.test(r.headers.get('content-type') || '')) throw Object.assign(new Error('no es un documento (la web pide abrirlo a mano)'), { fin: true });
    const sigue = r.status === 206, tot = (+r.headers.get('content-length') || 0) + (sigue ? ya : 0); if (tot > max) throw Object.assign(new Error('demasiado grande'), { fin: true });
    let n = sigue ? ya : 0, t = 0; const f = fs.openSync(par, sigue ? 'a' : 'w'); try { for await (const b of r.body) { fs.writeSync(f, b); n += b.length; if (n > max) throw Object.assign(new Error('demasiado grande'), { fin: true }); if (!silencio && Date.now() - t > 500) { t = Date.now(); process.stdout.write(`\r  ${(n / 1e6).toFixed(0)} MB${tot ? ` de ${(tot / 1e6).toFixed(0)} (${(n / tot * 100).toFixed(0)} %)` : ''}   `); } } } finally { fs.closeSync(f); }
    if (!silencio) process.stdout.write('\r' + ' '.repeat(50) + '\r'); if (tot && n < tot) throw new Error('descarga incompleta');
    if (sha256) { const h = crypto.createHash('sha256'); for await (const b of fs.createReadStream(par)) h.update(b); if (h.digest('hex') !== sha256) { fs.rmSync(par); throw Object.assign(new Error('la huella no coincide; archivo descartado'), { fin: true }); } }
    fs.renameSync(par, destino); return 'ok';
  } catch (e) { if (e.fin || i >= 5) { if (e.fin) fs.rmSync(par, { force: true }); throw e; } if (!silencio) console.log(`  Corte de conexión, reintento ${i + 1}…`); await espera(3000 * (i + 1)); }
}
