import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import {execFileSync} from 'node:child_process'; import {DatabaseSync} from 'node:sqlite';
import {estadoAprendizaje, buscarEvolutivo, coberturaEvolutiva} from '../app/inteligencia.mjs';
const root=path.resolve(import.meta.dirname,'..'), datos=process.env.IA_DATOS||path.join(root,'datos'), bd=path.join(datos,'datos.sqlite');
console.log('IA Offline · diagnóstico local\n');
console.log('Sistema:',process.platform,process.arch,'· Node',process.version,'· RAM:',(os.totalmem()/2**30).toFixed(1),'GiB','· núcleos:',os.availableParallelism());
try{console.log('GPU NVIDIA:',execFileSync('nvidia-smi',['--query-gpu=name,memory.total,driver_version','--format=csv,noheader,nounits'],{encoding:'utf8',timeout:8000,windowsHide:true}).trim());}catch{console.log('GPU NVIDIA: nvidia-smi no disponible; no determina si existe otra GPU.');}
if(!fs.existsSync(bd)){console.log('\nPrimero abre INICIAR.bat para indexar el conocimiento.');process.exitCode=2;}
else{
 const db=new DatabaseSync(bd,{readOnly:true}),todo=(q,...p)=>db.prepare(q).all(...p),uno=(q,...p)=>db.prepare(q).get(...p);
 try{
 const s=estadoAprendizaje(uno);console.log('\nMemoria real:',s);
 const vacias=new Set('a al de del el la los las un una y que en con por para sobre es son fue se su sus'.split(' '));
 const qs=['Andy Warhol Pittsburgh','serigrafía screen printing','Pauline Boty','Equipo Crónica','Spoonbridge and Cherry','metodología TFG','revisión sistemática PRISMA','instalación viva'];
 let encontrados=0;
 for(const q of qs){const ini=performance.now(),l=buscarEvolutivo(todo,q,3,null,vacias),c=coberturaEvolutiva(q,l,vacias);
 console.log(`\n${q}: ${l.length} fragmentos, cobertura ${Math.round(c*100)} %, ${Math.round(performance.now()-ini)} ms.\n${l.map(x=>'  - '+x.titulo).join('\n')}`);if(l.length&&c>=.5)encontrados++;}
 console.log(`\nRecuperación con cobertura >=50 %: ${encontrados}/${qs.length}. No es una evaluación de exactitud ni del LLM.`);
 console.log('En el chat escribe /aprendizaje y prueba /corregir después de una respuesta normal.');
 }catch(e){console.error('No he podido comprobar la biblioteca: '+e.message+'. Abre primero la versión nueva de IA Offline.');process.exitCode=1;}finally{db.close();}
}
