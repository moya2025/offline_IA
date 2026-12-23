export const ENDPOINT='https://api.sapling.ai/api/v1/aidetect';
export function validarTextoSapling(texto) {
  if(typeof texto!=='string'||!texto.trim())throw new Error('El texto está vacío.');
  if(texto.length>200000)throw new Error('Supera 200.000 caracteres. No se enviará una muestra truncada.');
  return texto;
}
const prob=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1;
export function interpretarSapling(j){
  if(!j||typeof j!=='object'||j.error)throw new Error('Respuesta inválida de Sapling.');
  const abstiene=j.verdict==='insufficient_text';
  if(!abstiene&&!prob(j.score))throw new Error('Sapling no devolvió puntuación válida.');
  const r={proveedor:'Sapling',version:typeof j.version==='string'?j.version:null,veredicto:typeof j.verdict==='string'?j.verdict:null,puntuacion_ia:abstiene?null:j.score,nota:'Resultado del proveedor; no prueba de autoría. Puntuación y fracción de texto son métricas distintas.'};
  if(!abstiene&&prob(j.ai_fraction))r.fraccion_ia=j.ai_fraction;
  return r;
}
export async function analizarSapling(texto,clave,fetcher=fetch){
  validarTextoSapling(texto);
  if(typeof clave!=='string'||!clave.trim()||/[\r\n]/.test(clave))throw new Error('Falta la clave API privada.');
  let r;try{r=await fetcher(ENDPOINT,{method:'POST',headers:{Authorization:'Bearer '+clave.trim(),'Content-Type':'application/json',accept:'application/json'},body:JSON.stringify({text:texto,zero_retention:true,sent_scores:false,score_string:false,create_report:false,min_words:50}),redirect:'error',signal:AbortSignal.timeout(90000)});}catch{throw new Error('No se pudo completar la conexión con Sapling. No se reintentará automáticamente.');}
  if(!r.ok)throw new Error('Sapling HTTP '+r.status+': '+({400:'entrada o clave rechazada',401:'clave inválida',402:'servicio de pago o saldo agotado',403:'acceso no autorizado',429:'límite o créditos agotados'}[r.status]||'error del servicio')+'.');
  let j;try{j=await r.json();}catch{throw new Error('Respuesta no válida de Sapling.');}
  return interpretarSapling(j);
}
