// Control de red compartido por la aplicación y sus herramientas. No controla el wifi ni el cortafuegos del sistema.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
export function crearControlRed(datos, modo = () => true) {
  const archivo=path.join(datos,'red-control.json'), carpeta=path.join(datos,'red-activos'), locales=new Set();
  const lee=()=>{try{const x=JSON.parse(fs.readFileSync(archivo,'utf8'));return typeof x.bloqueado==='boolean'&&typeof x.generacion==='string'?x:{bloqueado:true,generacion:'invalida'};}catch(e){return e.code==='ENOENT'?{bloqueado:false,generacion:'inicial'}:{bloqueado:true,generacion:'invalida'};}};
  const escribe=b=>{fs.mkdirSync(datos,{recursive:true});const x={bloqueado:b,generacion:crypto.randomUUID(),fecha:new Date().toISOString()},tmp=archivo+'.'+crypto.randomUUID()+'.tmp';try{fs.writeFileSync(tmp,JSON.stringify(x),{mode:0o600});fs.renameSync(tmp,archivo);}finally{fs.rmSync(tmp,{force:true});}return x;};
  const valido=g=>{const x=lee();let permitido=false;try{permitido=!!modo();}catch{}return permitido&&!x.bloqueado&&(g===undefined||g===x.generacion);};
  const comprueba=g=>{const x=lee();let permitido=false;try{permitido=!!modo();}catch{}if(!permitido||x.bloqueado||(g!==undefined&&g!==x.generacion))throw new Error('Internet bloqueado o permiso revocado. Habilítalo con tu PIN en IA Offline.');return x.generacion;};
  const viva=pid=>{try{process.kill(pid,0);return true;}catch(e){return e.code==='EPERM';}};
  function estado(){const x=lee();let activas=0;try{for(const n of fs.readdirSync(carpeta)){if(!/^[\w-]+\.json$/.test(n))continue;const p=path.join(carpeta,n);try{const m=JSON.parse(fs.readFileSync(p,'utf8'));if(Number.isInteger(m.pid)&&m.pid>0&&viva(m.pid))activas++;else fs.rmSync(p,{force:true});}catch{}}}catch{}let permitido=false;try{permitido=!!modo();}catch{}return {bloqueado:x.bloqueado||!permitido, bloqueoManual:x.bloqueado,modoPermite:permitido,activas};}
  function bloquear(){escribe(true);for(const l of locales)l.abort(new Error('Conexión cerrada por la persona.'));return estado();}
  // Solo se llama después de comprobar el PIN y el modo en el servidor.
  function habilitar(){if(!modo())throw new Error('Selecciona el modo con PIN antes de habilitar internet.');escribe(false);for(const l of locales)l.abort(new Error('Permiso anterior revocado.'));return estado();}
  function iniciar({generacion,senal,tipo='consulta'}={}){
    const g=comprueba(generacion), ac=new AbortController();let token='',fin=false;
    const cancelar=()=>{if(!valido(g)&&!ac.signal.aborted)ac.abort(new Error('Conexión cerrada por la persona.'));};
    const exterior=()=>ac.abort(senal.reason||new Error('Operación cancelada.'));
    if(senal?.aborted)exterior();else senal?.addEventListener('abort',exterior,{once:true});
    try{fs.mkdirSync(carpeta,{recursive:true});token=path.join(carpeta,crypto.randomUUID()+'.json');fs.writeFileSync(token,JSON.stringify({pid:process.pid,generacion:g,tipo}),{flag:'wx',mode:0o600});locales.add(ac);}catch(e){senal?.removeEventListener('abort',exterior);throw e;}
    const v=setInterval(cancelar,150);v.unref?.();
    const verificar=()=>{cancelar();ac.signal.throwIfAborted();comprueba(g);};
    const terminar=()=>{if(fin)return;fin=true;clearInterval(v);locales.delete(ac);senal?.removeEventListener('abort',exterior);try{fs.rmSync(token,{force:true});}catch{}};
    try{verificar();}catch(e){terminar();throw e;}
    return {signal:ac.signal,generacion:g,comprobar:verificar,terminar};
  }
  return {estado,bloquear,habilitar,comprueba,valido,iniciar};
}
