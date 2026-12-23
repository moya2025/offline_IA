import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { Writable } from 'node:stream'; import { createInterface } from 'node:readline/promises'; import { DatabaseSync } from 'node:sqlite'; import { crearControlRed } from '../app/control-red.mjs';
const DATOS_RED=process.env.IA_DATOS||path.join(process.env.IA_RAIZ||path.resolve(import.meta.dirname,'..'),'datos');
function modoRed(){const file=path.join(DATOS_RED,'datos.sqlite');if(!fs.existsSync(file))return false;const db=new DatabaseSync(file,{readOnly:true});try{const r=db.prepare("select valor from ajustes where clave='modo'").get();return ['pin','hibrido'].includes(r?JSON.parse(r.valor):'pin');}finally{db.close();}}
const controlRed=crearControlRed(DATOS_RED,modoRed);let autorizacion;
export function operacionRed(tipo='herramienta'){if(!autorizacion)throw new Error('Primero autoriza la operación con el PIN.');return controlRed.iniciar({generacion:autorizacion,tipo});}
export const UA = { 'user-agent': 'IA-Offline/2 (uso personal academico)' };
export const espera = ms => new Promise(r => setTimeout(r, ms));
export async function pideJson(u,o={}){
  const op=operacionRed('consulta-cli');try{for(let i=0;;i++){
    op.comprobar();let r;try{r=await fetch(u,{headers:{...UA,accept:'application/json',...o.headers},signal:AbortSignal.any([op.signal,AbortSignal.timeout(40000)])});}
    catch(e){op.comprobar();if(i<2){await espera(2000*(i+1));continue;}throw new Error('sin conexión con '+new URL(u).hostname);}
    if(r.ok){const j=await r.json();op.comprobar();return j;}
    if(r.status>=500&&i<2){await espera(2000*(i+1));continue;}throw Object.assign(new Error(`${new URL(u).hostname} respondió ${r.status}`),{estado:r.status});
  }}finally{op.terminar();}
}
export async function baja(url, destino, { sha256, max = Infinity, tipo, silencio } = {}) {
  if (fs.existsSync(destino)) return 'ya'; const op=operacionRed('descarga-cli');try{ const par = destino + '.parte'; fs.mkdirSync(path.dirname(destino), { recursive: true });
  for (let i = 0; ; i++) try {
    op.comprobar(); const ya = fs.existsSync(par) ? fs.statSync(par).size : 0, r = await fetch(url, { headers: { ...UA, ...(ya ? { range: `bytes=${ya}-` } : {}) }, redirect: 'follow', signal:op.signal });
    if (r.status === 416) { fs.rmSync(par); continue; } if (!r.ok) throw Object.assign(new Error(`${new URL(url).hostname} respondió ${r.status}`), { fin: r.status < 500 && r.status !== 429 });
    if (tipo && !tipo.test(r.headers.get('content-type') || '')) throw Object.assign(new Error('no es un documento (la web pide abrirlo a mano)'), { fin: true });
    const sigue = r.status === 206, tot = (+r.headers.get('content-length') || 0) + (sigue ? ya : 0); if (tot > max) throw Object.assign(new Error('demasiado grande'), { fin: true });
    let n = sigue ? ya : 0, t = 0; const f = fs.openSync(par, sigue ? 'a' : 'w'); try { for await (const b of r.body) { op.comprobar(); fs.writeSync(f, b); n += b.length; if (n > max) throw Object.assign(new Error('demasiado grande'), { fin: true }); if (!silencio && Date.now() - t > 500) { t = Date.now(); process.stdout.write(`\r  ${(n / 1e6).toFixed(0)} MB${tot ? ` de ${(tot / 1e6).toFixed(0)} (${(n / tot * 100).toFixed(0)} %)` : ''}   `); } } } finally { fs.closeSync(f); }
    if (!silencio) process.stdout.write('\r' + ' '.repeat(50) + '\r'); if (tot && n < tot) throw new Error('descarga incompleta');
    if (sha256) { const h = crypto.createHash('sha256'); for await (const b of fs.createReadStream(par)) h.update(b); if (h.digest('hex') !== sha256) { fs.rmSync(par); throw Object.assign(new Error('la huella no coincide; archivo descartado'), { fin: true }); } }
    op.comprobar(); fs.renameSync(par, destino); return 'ok';
  } catch (e) { op.comprobar(); if (e.fin || i >= 5) { if (e.fin) fs.rmSync(par, { force: true }); throw e; } if (!silencio) console.log(`  Corte de conexión, reintento ${i + 1}…`); await espera(3000 * (i + 1)); }
}finally{op.terminar();}
}

// Antes de salir a internet se pregunta. Si hay un PIN creado en el programa, aquí también hace falta.
export async function permiso(que) {
  autorizacion=undefined;const generacion=controlRed.comprueba();const F=path.join(DATOS_RED,'pin.json');if(!fs.existsSync(F))throw new Error('Configura primero el PIN en IA Offline.'); let mudo = false; const sal = new Writable({ write(b, e, c) { if (!mudo) process.stdout.write(b); c(); } }), rl = createInterface({ input: process.stdin, output: sal, terminal: !!process.stdin.isTTY });
  try {
    console.log(`\n  ${que}`);
    for (; ;) { const o = JSON.parse(fs.readFileSync(F, 'utf8')); if (o.hasta > Date.now()) { console.log(`\n  Demasiados intentos. Espera ${Math.ceil((o.hasta - Date.now()) / 60000)} min.`); return false; } const p = rl.question('  Tu PIN para abrir internet (vacío para salir): '); mudo = true; const v = (await p).trim(); mudo = false; console.log(''); if (!v) { console.log('  No me he conectado.'); return false; }
      if (crypto.timingSafeEqual(crypto.scryptSync(v.normalize('NFKC'), Buffer.from(o.sal, 'hex'), 32), Buffer.from(o.hash, 'hex'))) { controlRed.comprueba(generacion);fs.writeFileSync(F, JSON.stringify({ sal: o.sal, hash: o.hash })); autorizacion=generacion;return true; }
      o.fallos = (o.fallos || 0) + 1; if (o.fallos >= 5) { o.fallos = 0; o.hasta = Date.now() + 300000; } fs.writeFileSync(F, JSON.stringify(o)); console.log('  Ese PIN no es correcto.'); }
  } finally { rl.close(); }
}
