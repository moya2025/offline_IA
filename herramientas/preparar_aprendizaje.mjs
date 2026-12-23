// Exportación local de correcciones expresamente autorizadas, nunca de respuestas propias sin revisar.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {DatabaseSync} from 'node:sqlite';
const datos=process.env.IA_DATOS||path.resolve(import.meta.dirname,'../datos'), archivo=path.join(datos,'datos.sqlite');
if(!fs.existsSync(archivo)){console.error('Arranca IA Offline y guarda algunas correcciones primero.');process.exit(1);}
const db=new DatabaseSync(archivo,{readOnly:true});let rows;
try{rows=db.prepare("select t.consulta,c.texto,c.respuesta from ia_correcciones c join ia_turnos t on t.respuesta=c.respuesta where c.valor='corregida' order by c.creada desc").all();}finally{db.close();}
const seen=new Set(),train=[],validation=[];let total=0;
for(const r of rows){const key=r.consulta.trim().toLowerCase().replace(/\s+/g,' ');if(!key||!r.texto.trim()||seen.has(key))continue;seen.add(key);total++;
 const x={messages:[{role:'user',content:r.consulta},{role:'assistant',content:r.texto}]};
 const h=crypto.createHash('sha256').update(key).digest()[0];(h<51?validation:train).push(x);}
const output=path.join(datos,'aprendizaje','dataset');fs.mkdirSync(output,{recursive:true});
for(const [name,list] of [['train',train],['validation',validation]])fs.writeFileSync(path.join(output,name+'.jsonl'),list.map(x=>JSON.stringify(x)).join('\n')+(list.length?'\n':''),'utf8');
const report={total,train:train.length,validation:validation.length,minimoPiloto:100,listoParaPiloto:train.length>=80&&validation.length>=20,creado:new Date().toISOString(),notas:'Correcciones declaradas por el usuario; revisar calidad, permisos, datos personales y sesgo antes de entrenar. No son hechos certificados. No se ha iniciado entrenamiento.'};
fs.writeFileSync(path.join(output,'informe.json'),JSON.stringify(report,null,2));
console.log('IA Offline · dataset local:',output,'\n',report);
