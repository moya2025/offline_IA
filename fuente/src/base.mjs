// Memoria del pendrive: SQLite en un solo archivo, sin instalar nada.
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';

export const RAIZ = process.env.IA_RAIZ || path.resolve(import.meta.dirname, '..');
export const DATOS = process.env.IA_DATOS || path.join(RAIZ, 'datos');
for (const d of ['', 'originales', 'copias', 'temporal', 'motor']) fs.mkdirSync(path.join(DATOS, d), { recursive: true });

const BD = path.join(DATOS, 'datos.sqlite'); if (!fs.existsSync(BD) && fs.existsSync(path.join(DATOS, 'pluma.sqlite'))) fs.renameSync(path.join(DATOS, 'pluma.sqlite'), BD);
export const db = new DatabaseSync(BD);
db.exec(`PRAGMA journal_mode=TRUNCATE; PRAGMA foreign_keys=ON; PRAGMA synchronous=FULL;
create table if not exists chats(id text primary key, titulo text, creado text, tocado text, resumen text default '', hasta integer default 0, compactado integer default 0);
create table if not exists mensajes(id integer primary key, chat text references chats on delete cascade, rol text, texto text, meta text default '{}', creado text);
create table if not exists fuentes(id text primary key, clave text unique, titulo text, tipo text, archivo text, hash text, csl text, resumen text default '', palabras integer, nivel text default '', creado text);
create table if not exists trozos(id integer primary key, fuente text references fuentes on delete cascade, orden integer, lugar text, texto text);
create virtual table if not exists trozos_fts using fts5(texto, content='trozos', content_rowid='id', tokenize='unicode61 remove_diacritics 2');
create trigger if not exists t_ai after insert on trozos begin insert into trozos_fts(rowid,texto) values(new.id,new.texto); end;
create trigger if not exists t_ad after delete on trozos begin insert into trozos_fts(trozos_fts,rowid,texto) values('delete',old.id,old.texto); end;
create table if not exists conceptos(id text primary key, nombre text);
create table if not exists concepto_fuente(concepto text references conceptos on delete cascade, fuente text references fuentes on delete cascade, peso real, primary key(concepto,fuente));
create table if not exists relaciones(a text, b text, etiqueta text, fuente text references fuentes on delete cascade, primary key(a,b,fuente));
create table if not exists propuestas(id text primary key, tipo text, datos text, estado text default 'pendiente', creado text);
create table if not exists perfiles(id text primary key, nombre text, medidas text, muestras text, creado text);
create table if not exists documentos(id text primary key, titulo text, datos text, creado text, tocado text);
create table if not exists versiones(id integer primary key, doc text references documentos on delete cascade, datos text, motivo text, creado text);
create table if not exists registro(id integer primary key, doc text references documentos on delete cascade, origen text, accion text, detalle text, palabras integer, creado text);
create table if not exists reglas(id text primary key, texto text, confianza real, veces integer default 1, creado text);
create table if not exists conexiones(id integer primary key, fecha text, host text, que text, ok integer);
create table if not exists ajustes(clave text primary key, valor text);
create table if not exists adjuntos(id text primary key, chat text references chats on delete cascade, nombre text, tipo text, bytes integer, palabras integer, datos text, mensaje integer default 0, creado text);
create table if not exists creaciones(id text primary key, chat text default '', titulo text, tipo text, formato text default '', creado text, tocado text);
create table if not exists creacion_versiones(id integer primary key, creacion text references creaciones on delete cascade, texto text, motivo text, creado text);`);

export const ahora = () => new Date().toISOString();
export const nuevoId = () => crypto.randomUUID().slice(0, 12);
export const todo = (sql, ...p) => db.prepare(sql).all(...p);
export const uno = (sql, ...p) => db.prepare(sql).get(...p);
export const hacer = (sql, ...p) => db.prepare(sql).run(...p);
export const junto = f => { db.exec('begin'); try { const r = f(); db.exec('commit'); return r; } catch (e) { db.exec('rollback'); throw e; } };
export const sinTildes = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const norma = s => sinTildes(s.toLowerCase()).replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim();
export const contarPalabras = t => (t.match(/[\p{L}\p{N}]+/gu) || []).length;

const POR_DEFECTO = { contexto: 0, hilos: 0, temperatura: 0.7, motorUrl: '', motor: 'auto', grafica: true, modo: 'pin', velocidad: '', tema: {}, nombre: 'IA Offline', modelo: '', biblioteca: true, corpusVisto: [], idioma: 'es', voz: '', ritmo: 1, pausa: .8, hablar: true, describe: true };
export const ajustes = () => { const o = { ...POR_DEFECTO }; for (const r of todo('select * from ajustes')) o[r.clave] = JSON.parse(r.valor); if (o.modo === 'investiga') o.modo = 'pin'; if (!['auto', 'instalado', 'ninguno'].includes(o.motor)) o.motor = 'auto'; return o; };
export const ponAjuste = (k, v) => { if (k in POR_DEFECTO) hacer('insert into ajustes values(?,?) on conflict(clave) do update set valor=excluded.valor', k, JSON.stringify(v)); };

export const VACIAS = new Set(`a al algo algun alguna algunas alguno algunos ante antes aqui asi aun aunque bajo bien cada casi como con contra cual cuales cuando cuanto de del desde donde dos durante e el ella ellas ellos en entre era eran es esa esas ese eso esos esta estaba estado estan estar estas este esto estos etc fue fueron gran ha haber habia han hasta hay he hecho incluso la las le les lo los mas me mediante medio menos mi mientras mis mismo misma mucha muchas mucho muchos muy nada ni no nos nosotros nuestra nuestro o os otra otras otro otros para parte pero poco por porque pues que quien quienes se sea sean segun ser si sido siempre siendo sin sino sobre solo son su sus tal tales tambien tan tanto te tiene tienen toda todas todo todos tras tu tus un una unas uno unos usted va vez y ya yo podemos puede pueden debe deben forma manera dentro ademas embargo cabe tipo partir través traves
the of and to in is that for it as was with be by on not he this are or his from at which but have an had they you were their one all we can her has there been if more when will would who so no what how its these those also into than other our such may about use used using through between both while where they them do does did
pag pp vol num doi http https www com org et al cap fig tabla figura`.split(/\s+/));

// Búsqueda por raíz aproximada: funciona sin modelo de embeddings y con plurales y conjugaciones.
const NIVELES = [[/infantil/, 'Infantil'], [/primaria/, 'Primaria'], [/secundaria/, 'Secundaria'], [/bachiller/, 'Bachillerato'], [/universi|formacion del profesorado|magisterio|posgrado/, 'Universidad'], [/museo/, 'Museos']];
export function buscar(consulta, n = 6, fuentes = null) {
  consulta = consulta.replace(/\bE\.?S\.?O\b\.?/g, 'secundaria'); const cn = norma(consulta), niv = NIVELES.filter(([r]) => r.test(cn)).map(x => x[1]);
  const pal = [...new Set(norma(consulta).split(' ').filter(w => w.length > 2 && !VACIAS.has(w)))].slice(0, 24);
  if (!pal.length) return [];
  const q = pal.map(w => w.length > 5 ? `"${w.slice(0, Math.max(5, w.length - 2))}"*` : `"${w}"*`).join(' OR ');
  const filas = todo(`select t.id,t.lugar,t.texto,t.orden,f.id fuente,f.clave,f.titulo,f.tipo,f.nivel,bm25(trozos_fts) p
    from trozos_fts join trozos t on t.id=trozos_fts.rowid join fuentes f on f.id=t.fuente
    where trozos_fts match ? order by p limit 60`, q).filter(r => !fuentes?.length || fuentes.includes(r.fuente)); if (niv.length) { for (const r of filas) if (niv.includes(r.nivel)) r.p = r.p * 1.6 - 1; filas.sort((a, b) => a.p - b.p); }
  const cuenta = {}, sal = [];
  for (const r of filas) { cuenta[r.fuente] = (cuenta[r.fuente] || 0) + 1; if (cuenta[r.fuente] <= 3) sal.push(r); if (sal.length >= n) break; }
  return sal;
}

// ¿La biblioteca cubre lo que se pregunta? Parte de las palabras importantes que aparecen en lo encontrado.
export function cobertura(consulta, filas) { const p = [...new Set(norma(consulta).split(' ').filter(w => w.length > 3 && !VACIAS.has(w)))]; if (!p.length) return 1; const t = ' ' + filas.map(f => norma(f.titulo + ' ' + f.texto)).join(' '); return p.filter(w => t.includes(' ' + w.slice(0, Math.max(4, w.length - 2)))).length / p.length; }
// Se queda con las frases del fragmento que tienen que ver con la pregunta: menos que leer, respuesta más rápida.
export function recorta(texto, consulta, max) {
  if (texto.length <= max) return texto; const p = norma(consulta).split(' ').filter(w => w.length > 3 && !VACIAS.has(w)).map(w => w.slice(0, Math.max(4, w.length - 2))), fr = []; let h = '';
  for (const l of texto.split('\n')) { const m = l.match(/^#{1,6}\s+(.*)/); if (m) h = m[1].trim(); else for (const f of l.split(/(?<=[.!?…]["»”)]?)\s+(?=[\p{Lu}¿¡«"“(-])/u)) if (f.trim()) fr.push({ f: f.trim(), h }); }
  if (!fr.length) return texto.slice(0, max); const hay = (t, w) => (' ' + norma(t)).includes(' ' + w), pt = fr.map((x, i) => ({ ...x, i, v: p.reduce((a, w) => a + (hay(x.f, w) ? 1 : hay(x.h, w) ? .6 : 0), 0) - (/hasta dónde se ha leído/i.test(x.f) ? 2 : 0) - i * .02 })).sort((a, b) => b.v - a.v), sel = []; let n = 0;
  for (const x of pt) { if (n && n + x.f.length > max) continue; sel.push(x); n += x.f.length; if (n > max * .9) break; } let ant = null; return sel.sort((a, b) => a.i - b.i).map(x => { const t = x.h && x.h !== ant ? `${x.h}: ` : ''; ant = x.h; return t + x.f; }).join(' ').slice(0, max + 120);
}
