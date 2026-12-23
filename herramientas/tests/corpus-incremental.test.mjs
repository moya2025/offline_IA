import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import crypto from 'node:crypto';import {DatabaseSync} from 'node:sqlite';import {iniciarInteligencia} from '../../app/inteligencia.mjs';
test('arranque incremental del bundle: versiones, fallos recuperables y borrados respetados',async()=>{
 const p=fs.mkdtempSync(path.join(os.tmpdir(),'ia-offline-test-'));try{
 const db=new DatabaseSync(':memory:');db.exec('create table mensajes(id integer primary key);create table fuentes(id integer primary key,titulo text,hash text,contenido text);');iniciarInteligencia(db);
 const todo=(s,...a)=>db.prepare(s).all(...a),uno=(s,...a)=>db.prepare(s).get(...a),hacer=(s,...a)=>db.prepare(s).run(...a);
 const temp=path.join(p,'tmp');fs.mkdirSync(temp);const d=path.join(p,'nuevo');fs.mkdirSync(d);
 const file=path.join(d,'ficha.md');fs.writeFileSync(file,'v1');
 const ajustes=()=>({corpusVisto:visited}),visited=[];const ponAjuste=(k,v)=>visited.splice(0,visited.length,...v);
 const fichasDe=id=>fs.readdirSync(path.join(p,id)).map(n=>{const f=path.join(p,id,n);return {n,f,hash:crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')};});
 const listaCorpus=()=>fs.readdirSync(p).filter(n=>n!=='tmp').map(id=>({id}));
 let fail=false;
 const leer=async f=>{if(fail)throw Error('lectura simulada');return {trozos:[{texto:fs.readFileSync(f,'utf8')}]};};
 const cabeceraMd=t=>({cuerpo:t,csl:{title:'Mismo título'}}),guardarFuente=(dat,csl)=>hacer('insert into fuentes(titulo,hash,contenido) values(?,?,?)',csl.title,dat.hash,dat.trozos[0].texto);
 const bundle=fs.readFileSync(path.resolve(import.meta.dirname,'../../app/servidor.mjs'),'utf8'),start=bundle.indexOf('async function cargaCorpus('),end=bundle.indexOf('ruta("GET","/api/biblioteca"',start);
 assert(start>=0&&end>start,'No se encontró la implementación publicada');
 const opts={todo,uno,hacer,fichasDe,listaCorpus,ajustes,ponAjuste,leer,cabeceraMd,guardarFuente,fs17:fs,path14:path,TMP2:temp,J4:JSON.parse,nuevoId:()=>crypto.randomUUID(),adivinaFicha:()=>({title:'Ficha'}),heuristico:()=>({}),ruta:()=>{},json2:()=>{},flujo:()=>{}};
 const mod=new Function(...Object.keys(opts),bundle.slice(start,end)+';return {sembrar,cargaCorpus};')(...Object.values(opts));
 await mod.sembrar();assert.equal(uno('select count(*) n from fuentes').n,1);
 fs.writeFileSync(file,'v2');await mod.sembrar();assert.equal(uno('select count(*) n from fuentes').n,2);assert.equal(uno("select contenido from fuentes where contenido='v2'").contenido,'v2');
 hacer("delete from fuentes where contenido='v2'");await mod.sembrar();assert.equal(uno('select count(*) n from fuentes').n,1);
 fs.writeFileSync(file,'v3');fail=true;await mod.sembrar();assert.equal(uno('select count(*) n from fuentes').n,1);fail=false;await mod.sembrar();assert.equal(uno('select count(*) n from fuentes').n,2);
 // Migración de un corpus ya visitado: no repone archivos ausentes, y sí detecta novedades posteriores.
 fs.mkdirSync(path.join(p,'legado'));fs.writeFileSync(path.join(p,'legado','a.md'),'legado borrado');visited.push('legado');await mod.sembrar();assert.equal(uno('select count(*) n from fuentes').n,2);
 fs.writeFileSync(path.join(p,'legado','b.md'),'nuevo texto');await mod.sembrar();assert.equal(uno('select count(*) n from fuentes').n,3);
 db.close();
 }finally{fs.rmSync(p,{recursive:true,force:true});}
});
