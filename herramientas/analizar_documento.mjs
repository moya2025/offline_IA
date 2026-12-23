import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { permiso, operacionRed } from './red.mjs';
import { analizar, validarTexto } from './detectores/gptzero.mjs';
import { analizarSapling, validarTextoSapling } from './detectores/sapling.mjs';

const raiz = path.resolve(import.meta.dirname, '..'), datos = process.env.IA_DATOS || path.join(raiz, 'datos');
function comprobarModo() {
  const bd = path.join(datos, 'datos.sqlite');
  if (!fs.existsSync(bd) || !fs.existsSync(path.join(datos, 'pin.json'))) throw new Error('Abre IA Offline, configura el PIN de internet y activa el modo PIN o híbrido.');
  const db = new DatabaseSync(bd, { readOnly: true });
  try {
    const r = db.prepare("SELECT valor FROM ajustes WHERE clave='modo'").get();
    const modo = r ? JSON.parse(r.valor) : 'pin';
    if (!['pin','hibrido'].includes(modo)) throw new Error('Internet está cerrado en Ajustes de IA Offline.');
  } finally { db.close(); }
}
async function pregunta(mensaje, secreto = false) {
  if (!process.stdin.isTTY) throw new Error('Abre el analizador en una consola interactiva.');
  let mudo = false;
  const salida = new Writable({ write(chunk, enc, cb) { if (!mudo) process.stdout.write(chunk); cb(); } });
  const rl = createInterface({ input: process.stdin, output: salida, terminal: true });
  try { if (secreto) { process.stdout.write(mensaje); mudo = true; return (await rl.question('')).trim(); } return (await rl.question(mensaje)).trim(); }
  finally { rl.close(); if (secreto) process.stdout.write('\n'); }
}
async function main() {
  console.log('\n  IA Offline | Informe de detector externo\n');
  comprobarModo();
  const cual=(await pregunta('Proveedor: G = GPTZero, S = Sapling (vacío para salir): ')).toUpperCase();
  if(!cual)return;
  if(!['G','S'].includes(cual))throw new Error('Proveedor no válido.');
  const sapling=cual==='S', nombre=sapling?'Sapling':'GPTZero', host=sapling?'api.sapling.ai':'api.gptzero.me';
  let archivo = process.argv[2] || await pregunta('Ruta de un archivo TXT o MD (vacío para salir): ');
  if (!archivo) return;
  archivo = path.resolve(archivo.replace(/^"(.*)"$/, '$1'));
  if (!['.txt','.md'].includes(path.extname(archivo).toLowerCase())) throw new Error('Por privacidad, selecciona un TXT o MD exportado por ti; no se envían archivos Office/PDF.');
  const stat = fs.statSync(archivo); if (!stat.isFile() || stat.size > 1000000) throw new Error('Archivo inválido o demasiado grande.');
  const bytes = fs.readFileSync(archivo);
  const texto = (sapling?validarTextoSapling:validarTexto)(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  const huella = crypto.createHash('sha256').update(texto, 'utf8').digest('hex');
  console.log('  Se enviará exclusivamente el texto UTF-8 seleccionado a '+host+'.');
  console.log('  Archivo: ' + path.basename(archivo) + ' | Caracteres: ' + texto.length);
  console.log('  El proveedor puede retener el contenido según tu cuenta y política. Puede consumir créditos.');
  console.log('  No envíes documentos confidenciales ni ajenos sin autorización.');
  if ((await pregunta('Escribe ENVIAR para autorizar este envío: ')) !== 'ENVIAR') { console.log('Cancelado. No se ha conectado.'); return; }
  if (!await permiso('Autoriza una única consulta HTTPS a '+nombre+' con tu PIN.')) return;
  const clave = (sapling?process.env.SAPLING_API_KEY:process.env.GPTZERO_API_KEY) || await pregunta('Clave API privada '+nombre+' (no se guarda): ', true);
  if (!clave) { console.log('Cancelado. No se ha conectado.'); return; }
  comprobarModo();
  const op=operacionRed('detector-cli');let resultado;try{
    const fetchControlado=(url,options={})=>{op.comprobar();return fetch(url,{...options,signal:options.signal?AbortSignal.any([op.signal,options.signal]):op.signal});};
    resultado=await (sapling?analizarSapling:analizar)(texto,clave,fetchControlado);op.comprobar();
  }finally{op.terminar();}
  const informe = { fecha: new Date().toISOString(), archivo: path.basename(archivo), sha256_texto_utf8: huella, caracteres: texto.length, ...resultado };
  const dir = path.join(datos, 'informes-detectores'); fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const destino = path.join(dir, nombre.toLowerCase()+'-' + crypto.randomUUID() + '.json');
  fs.writeFileSync(destino, JSON.stringify(informe, null, 2), { flag: 'wx', mode: 0o600 });
  console.log('\n  Modelo: ' + (resultado.version || 'no informado'));
  if(sapling){
    console.log('  Puntuación IA: '+(resultado.puntuacion_ia===null?'no evaluable':(resultado.puntuacion_ia*100).toFixed(2)+'%'));
    if(typeof resultado.fraccion_ia==='number')console.log('  Fracción IA del proveedor: '+(resultado.fraccion_ia*100).toFixed(2)+'%');
  }else{
    console.log('  Clase: '+resultado.clase);
    for(const [k,v] of Object.entries(resultado.probabilidades))console.log('  '+k+': '+(v*100).toFixed(2)+'%');
  }
  console.log('  ' + resultado.nota + '\n  Informe local: ' + destino);
}
main().catch(e => { console.error('\n  ' + e.message); process.exitCode = 1; });
