import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { permiso } from './red.mjs';
import { analizar, validarTexto } from './detectores/gptzero.mjs';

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
  console.log('\n  IA Offline | Informe de detector externo (GPTZero)\n');
  comprobarModo();
  let archivo = process.argv[2] || await pregunta('Ruta de un archivo TXT o MD (vacío para salir): ');
  if (!archivo) return;
  archivo = path.resolve(archivo.replace(/^"(.*)"$/, '$1'));
  if (!['.txt','.md'].includes(path.extname(archivo).toLowerCase())) throw new Error('Por privacidad, selecciona un TXT o MD exportado por ti; no se envían archivos Office/PDF.');
  const stat = fs.statSync(archivo); if (!stat.isFile() || stat.size > 1000000) throw new Error('Archivo inválido o demasiado grande.');
  const bytes = fs.readFileSync(archivo);
  const texto = validarTexto(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  const huella = crypto.createHash('sha256').update(texto, 'utf8').digest('hex');
  console.log('  Se enviará exclusivamente el texto UTF-8 seleccionado a api.gptzero.me.');
  console.log('  Archivo: ' + path.basename(archivo) + ' | Caracteres: ' + texto.length);
  console.log('  El proveedor puede retener el contenido según tu cuenta y política. Puede consumir créditos.');
  console.log('  No envíes documentos confidenciales ni ajenos sin autorización.');
  if ((await pregunta('Escribe ENVIAR para autorizar este envío: ')) !== 'ENVIAR') { console.log('Cancelado. No se ha conectado.'); return; }
  if (!await permiso('Autoriza una única consulta HTTPS a GPTZero con tu PIN.')) return;
  const clave = process.env.GPTZERO_API_KEY || await pregunta('Clave API GPTZero (no se guarda): ', true);
  if (!clave) { console.log('Cancelado. No se ha conectado.'); return; }
  comprobarModo();
  const resultado = await analizar(texto, clave);
  const informe = { fecha: new Date().toISOString(), archivo: path.basename(archivo), sha256_texto_utf8: huella, caracteres: texto.length, ...resultado };
  const dir = path.join(datos, 'informes-detectores'); fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const destino = path.join(dir, 'gptzero-' + crypto.randomUUID() + '.json');
  fs.writeFileSync(destino, JSON.stringify(informe, null, 2), { flag: 'wx', mode: 0o600 });
  console.log('\n  Clase: ' + resultado.clase + ' | Modelo: ' + (resultado.version || 'no informado'));
  for (const [k,v] of Object.entries(resultado.probabilidades)) console.log('  ' + k + ': ' + (v * 100).toFixed(2) + '%');
  console.log('  ' + resultado.nota + '\n  Informe local: ' + destino);
}
main().catch(e => { console.error('\n  ' + e.message); process.exitCode = 1; });
