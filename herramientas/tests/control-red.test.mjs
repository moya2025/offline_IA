import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import crypto from 'node:crypto';import http from 'node:http';import dns from 'node:dns/promises';import net from 'node:net';import { spawn } from 'node:child_process';
import { crearControlRed } from '../../app/control-red.mjs';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const dir=()=>fs.mkdtempSync(path.join(os.tmpdir(),'ia-red-'));
const limpiar=p=>fs.rmSync(p,{recursive:true,force:true});
const bundle=fs.readFileSync(path.resolve(import.meta.dirname,'../../app/servidor.mjs'),'utf8');
test('bloqueo persistente, operaciones abortadas y permisos anteriores revocados incluso tras reabrir',()=>{
 const p=dir();try{const red=crearControlRed(p);const op=red.iniciar({tipo:'test'}),g=op.generacion;assert.equal(red.estado().activas,1);
 red.bloquear();assert(op.signal.aborted);assert.throws(()=>red.iniciar(),/bloqueado/);
 assert.equal(crearControlRed(p).estado().bloqueado,true);red.habilitar();assert.throws(()=>red.iniciar({generacion:g}),/revocado/);
 op.terminar();const nuevo=red.iniciar();assert.equal(red.estado().activas,1);nuevo.terminar();assert.equal(red.estado().activas,0);
 }finally{limpiar(p);}
});
test('modo offline impide abrir; archivo ilegible se interpreta como bloqueo',()=>{
 const p=dir();try{const r=crearControlRed(p,()=>false);assert.throws(()=>r.habilitar(),/modo con PIN/);assert.throws(()=>r.iniciar(),/bloqueado/);fs.writeFileSync(path.join(p,'red-control.json'),'{mal');assert.equal(crearControlRed(p).estado().bloqueado,true);}finally{limpiar(p);}
});
test('el botón bloquea una solicitud de otro proceso al consultar el estado compartido',async()=>{
 const p=dir();let child;try{
 const r=crearControlRed(p),mod=new URL('../../app/control-red.mjs',import.meta.url).href;const code=`import {crearControlRed} from ${JSON.stringify(mod)};const r=crearControlRed(${JSON.stringify(p)}),o=r.iniciar({tipo:'cli'});console.log('LISTO');const keep=setInterval(()=>{},1000);await new Promise(ok=>o.signal.addEventListener('abort',ok,{once:true}));clearInterval(keep);o.terminar();console.log('CANCELADO');`;
 child=spawn(process.execPath,['--input-type=module','-e',code],{stdio:['ignore','pipe','pipe']});
 let output='';child.stdout.on('data',x=>output+=x.toString());
 for(let i=0;i<80&&!output.includes('LISTO');i++)await delay(25);
 assert.match(output,/LISTO/);assert.equal(r.estado().activas,1);r.bloquear();
 for(let i=0;i<80&&!output.includes('CANCELADO');i++)await delay(25);
 assert.match(output,/CANCELADO/);assert.equal(r.estado().activas,0);
 }finally{child?.kill();limpiar(p);}
});
test('búsqueda real contra HTTP local desde el código distribuido: PIN, revocación y cancelación',async()=>{
 const p=dir();let count=0,slow=false,received;const servidor=http.createServer((q,s)=>{count++;if(slow){received?.();setTimeout(()=>{if(!s.destroyed)s.end(JSON.stringify({query:{pages:{}}}));},800).unref();}else{s.setHeader('content-type','application/json');s.end(JSON.stringify({query:{pages:{1:{index:1,title:'Prueba',extract:'Contenido'}}}}));}});
 await new Promise(r=>servidor.listen(0,'127.0.0.1',r));const env=process.env.IA_PRUEBA_RED;process.env.IA_PRUEBA_RED='http://127.0.0.1:'+servidor.address().port;
 try{
 const i=bundle.indexOf('const F = path6.join(DATOS'),j=bundle.indexOf('var HEX=',i);assert(i>=0&&j>i);
 const deps={DATOS:p,fs6:fs,path6:path,crypto2:crypto,dns,net2:net,crearControlRed,ajustes:()=>({modo:'pin'}),deHtml:s=>s,ahora:()=>new Date().toISOString(),hacer:()=>{},nuevoId:()=>crypto.randomUUID()};
 const mod=new Function(...Object.keys(deps),bundle.slice(i,j)+';return {ponPin,buscarFuera,cerrar,habilitarRed,elegidos,estadoRed};')(...Object.values(deps));
 mod.ponPin('123456');await assert.rejects(mod.buscarFuera({pin:'0000',consulta:'prueba',sitios:['wikipedia']}),/PIN/);assert.equal(count,0);
 const a=await mod.buscarFuera({pin:'123456',consulta:'prueba',sitios:['wikipedia']});assert.equal(a.resultados.length,1);assert.equal(mod.elegidos(a.permiso,[0]).length,1);
 mod.cerrar();assert.throws(()=>mod.elegidos(a.permiso,[0]),/permiso/);assert.throws(()=>mod.habilitarRed('0000'),/PIN/);assert(mod.estadoRed().bloqueado);
 await assert.rejects(mod.buscarFuera({pin:'123456',consulta:'prueba',sitios:['wikipedia']}),/bloqueado/);assert.equal(count,1);
 mod.habilitarRed('123456');slow=true;let espera=new Promise(r=>received=r);let buscando=mod.buscarFuera({pin:'123456',consulta:'prueba lenta',sitios:['wikipedia']});
 await espera;const rechazo=assert.rejects(buscando,/cerrada|revocado|bloqueado/);assert.equal(mod.estadoRed().activas,1);mod.cerrar();await rechazo;
 assert.equal(mod.estadoRed().activas,0);assert(mod.estadoRed().bloqueado);assert.equal(count,2);
 }finally{if(env===undefined)delete process.env.IA_PRUEBA_RED;else process.env.IA_PRUEBA_RED=env;servidor.closeAllConnections();await new Promise(r=>servidor.close(r));limpiar(p);}
});
test('cerrar durante descarga de modelo incluido cancela y reinicia únicamente el motor gestionado',async()=>{
 const p=dir();try{const controlRed=crearControlRed(p);let detener=0,reabrir=0,started;const startedP=new Promise(r=>started=r),routes={};
 const deps={controlRed,estado:{tipo:'incluido'},cerrar:()=>controlRed.bloquear(),estadoRed:()=>controlRed.estado(),parar:async()=>{detener++;},enMarcha:()=>{reabrir++;},ajustes:()=>({motor:'auto'}),ruta:(m,u,f)=>routes[u]=f,json2:async q=>q,permitido:()=>controlRed.valido(),comprueba:()=>true,MEJORES:[{id:'m',gb:1,nombre:'prueba'}],fs17:{statfsSync:()=>({bavail:1e10,bsize:1e9})},RAIZ:p,hacer:()=>({lastInsertRowid:1}),ahora:()=>'',ponAjuste:()=>{},flujo:async(q,s,f)=>f(()=>{},new AbortController().signal),traer:async(id,cb,signal)=>{started();await new Promise((ok,no)=>signal.addEventListener('abort',()=>no(signal.reason),{once:true}));}};
 const i=bundle.indexOf('let descargandoModelos=0;'),j=bundle.indexOf('ruta("POST","/api/modelos/quitar"',i);assert(i>=0&&j>i);
 const mod=new Function(...Object.keys(deps),bundle.slice(i,j)+';return {cerrarRedApp};')(...Object.values(deps));
 const descargar=routes['/api/modelos/traer']({id:'m',pin:'1234'},{});await startedP;const rechazado=assert.rejects(descargar,/cerrada/);await mod.cerrarRedApp();await rechazado;assert.equal(detener,1);assert.equal(reabrir,1);assert(controlRed.estado().bloqueado);assert.equal(controlRed.estado().activas,0);
 }finally{limpiar(p);}
});
test('herramienta auxiliar: un PIN anterior no autoriza solicitudes nuevas tras cerrar y reabrir',async()=>{
 const p=dir();let child;try{
 const {DatabaseSync}=await import('node:sqlite');const bd=new DatabaseSync(path.join(p,'datos.sqlite'));bd.exec("create table ajustes(clave text,valor text);insert into ajustes values('modo','\"pin\"');");bd.close();
 const sal=crypto.randomBytes(16).toString('hex');fs.writeFileSync(path.join(p,'pin.json'),JSON.stringify({sal,hash:crypto.scryptSync('4826',Buffer.from(sal,'hex'),32).toString('hex')}));
 const r=crearControlRed(p),mod=new URL('../red.mjs',import.meta.url).href;const code=`import {permiso,operacionRed} from ${JSON.stringify(mod)};if(!await permiso('Prueba local'))process.exit(2);console.log('AUTORIZADO');await new Promise(r=>setTimeout(r,750));try{operacionRed('nueva');console.log('ERROR_PERMITIDA');}catch(e){console.log('DENEGADA');}`;
 child=spawn(process.execPath,['--input-type=module','-e',code],{env:{...process.env,IA_DATOS:p},stdio:['pipe','pipe','pipe']});let output='',err='';child.stdout.on('data',x=>output+=x.toString());child.stderr.on('data',x=>err+=x.toString());
 for(let i=0;i<80&&!output.includes('Tu PIN');i++)await delay(25);
 assert.match(output,/Tu PIN/);child.stdin.write('4826\n');
 for(let i=0;i<80&&!output.includes('AUTORIZADO');i++)await delay(25);
 assert.match(output,/AUTORIZADO/,err);r.bloquear();r.habilitar();
 for(let i=0;i<100&&!output.includes('DENEGADA');i++)await delay(25);
 assert.match(output,/DENEGADA/,err);assert(!output.includes('ERROR_PERMITIDA'));
 }finally{child?.kill();limpiar(p);}
});
