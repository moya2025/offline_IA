// Barra global: refleja el estado que confirma el servidor; nunca deduce el estado del wifi.
(() => {
  let estado=null,pendiente=false,consultando=false,revision=0,fallo='',barra;
  const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt)n.textContent=txt;if(cls)n.className=cls;return n;};
  const apiRed=async(method,url,body)=>{const r=await fetch(url,{method,headers:{'x-ia':'1',...(body?{'content-type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,cache:'no-store'});const d=await r.json();if(!r.ok)throw Error(d.error||'No se ha podido confirmar el estado.');return d;};
  function montar(){
    const main=document.querySelector('#app > main');if(!main)return;
    if(barra?.parentNode===main)return;
    barra=el('div','','red-global');barra.setAttribute('aria-label','Control de conexión de IA Offline');
    const info=el('span','','red-global-estado');info.setAttribute('role','status');info.setAttribute('aria-live','polite');
    const boton=el('button','','b red-global-boton');boton.type='button';boton.onclick=accion;
    barra.append(info,boton);main.prepend(barra);pintar();
  }
  function pintar(){
    if(!barra)return;
    const info=barra.firstChild,b=barra.lastChild,e=estado;
    const texto=pendiente?'Confirmando cambio…':fallo?'Estado no confirmado: '+fallo:!e?'Comprobando conexión…':e.bloqueado?(e.activas?'Internet bloqueado · cancelando '+e.activas:'Internet bloqueado · IA offline'):(e.activas?'Internet · '+e.activas+' operación(es) autorizada(s)':'IA offline · acceso solo con PIN');
    if(info.textContent!==texto)info.textContent=texto;
    const t=e?.bloqueado?(e.modoPermite?'Habilitar con PIN':'Ajustes de conexión'):'Cerrar conexión';
    if(b.textContent!==t)b.textContent=t;
    b.disabled=pendiente;barra.dataset.estado=fallo||!e?'desconocido':e.bloqueado?'bloqueado':e.activas?'activo':'espera';
  }
  async function obtener(){if(pendiente||consultando)return;consultando=true;const r=revision;try{const dato=await apiRed('GET','/api/internet/estado');if(r===revision&&!pendiente){estado=dato;fallo='';}}catch(e){if(r===revision&&!pendiente){fallo=e.message||'no disponible';estado=null;}}finally{consultando=false;montar();pintar();}}
  async function cerrar(){revision++;pendiente=true;fallo='';pintar();try{estado=await apiRed('POST','/api/internet/cerrar',{});}catch(e){fallo=e.message;estado=null;}finally{pendiente=false;pintar();}}
  function abrir(){
    if(!estado?.modoPermite){location.hash='#ajustes';return;}
    if(!estado.pin){location.hash='#internet';return;}
    const d=el('dialog'),title=el('h2','Habilitar acceso a internet'),desc=el('p','Se volverá a permitir solicitar conexiones. Cada búsqueda, descarga o envío seguirá necesitando autorización y PIN.');
    const form=el('form'),pin=el('input');pin.type='password';pin.autocomplete='off';pin.required=true;pin.maxLength=64;pin.setAttribute('aria-label','PIN de internet');pin.placeholder='Tu PIN';
    const err=el('p','','av grave');err.hidden=true;err.setAttribute('role','alert');const pie=el('div','','acc'),ok=el('button','Habilitar','b p'),no=el('button','Cancelar','b q');ok.type='submit';no.type='button';no.onclick=()=>d.close();
    form.onsubmit=async ev=>{ev.preventDefault();revision++;pendiente=true;pintar();ok.disabled=true;err.hidden=true;try{estado=await apiRed('POST','/api/internet/abrir',{pin:pin.value});pin.value='';fallo='';pintar();d.close();}catch(e){err.textContent=e.message;err.hidden=false;pin.value='';pin.focus();}finally{pendiente=false;pintar();ok.disabled=false;}};
    pie.append(ok,no);form.append(pin,err,pie);d.append(title,desc,form);d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();pin.focus();
  }
  function accion(){if(pendiente)return;if(estado?.bloqueado)abrir();else cerrar();}
  const inicio=()=>{const zona=document.getElementById('app');if(zona)new MutationObserver(montar).observe(zona,{childList:true,subtree:true});montar();obtener();setInterval(obtener,1000);};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',inicio,{once:true});else inicio();
})();
