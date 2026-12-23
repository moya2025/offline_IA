import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
const raiz=path.resolve(import.meta.dirname,'..');
const manifest=JSON.parse(fs.readFileSync(path.join(import.meta.dirname,'conocimiento-manifest.json'),'utf8'));
const datos=process.env.IA_DATOS||path.join(raiz,'datos');
const solo=process.argv.includes('--solo-archivos');
const titulos=new Set(), hashes=[], inventarios=new Set(), fallos=[];
let n=0;
for(const rel of manifest.fichas){
  const p=path.join(raiz,rel);
  try{
    const b=fs.readFileSync(p), s=b.toString('utf8');
    const m=s.match(/^---\r?\ncsl:\s*(.+)\r?\n/);if(!m)throw Error('falta metadata CSL');
    const c=JSON.parse(m[1]);if(!c.title||titulos.has(c.title))throw Error('título vacío o duplicado');
    titulos.add(c.title);hashes.push([rel,crypto.createHash('sha256').update(b).digest('hex')]);n++;
    if(rel.includes('/pop-art-catalogo-tate/'))for(const t of s.matchAll(/Número de inventario: ([^.\n]+)\. Registro Tate:/g)){if(inventarios.has(t[1]))throw Error('registro duplicado: '+t[1]);inventarios.add(t[1]);}
  }catch(e){fallos.push(rel+': '+e.message)}
}
console.log('Fichas locales: '+n+'/'+manifest.fichas.length+' | Registros Tate: '+inventarios.size+'/'+manifest.registrosTate);
if(inventarios.size!==manifest.registrosTate)fallos.push('El número de registros no coincide.');
if(!solo){
  const bd=path.join(datos,'datos.sqlite');
  if(!fs.existsSync(bd)){console.log('Aún no existe la biblioteca. Abre INICIAR.bat y vuelve a comprobar.');process.exitCode=2;}
  else {
    const db=new DatabaseSync(bd,{readOnly:true});
    try{
      const get=db.prepare('select f.id,(select count(*) from trozos t where t.fuente=f.id) as trozos from fuentes f where f.hash=?');
      let indexadas=0;const faltan=[];
      for(const [rel,h] of hashes){let r=get.get(h);if(r?.trozos>0)indexadas++;else faltan.push(rel)}
      console.log('Fichas con texto indexado en SQLite: '+indexadas+'/'+manifest.fichas.length);
      if(faltan.length){console.log('Pendientes: '+faltan.slice(0,8).join(', ')+'. Revisa Biblioteca > Corpus.');process.exitCode=2;}
    }finally{db.close()}
  }
}
for(const f of fallos)console.error(f);
if(fallos.length)process.exitCode=1;
