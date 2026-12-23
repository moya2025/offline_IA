// Adaptador de lectura: no reescribe documentos, no modifica el resultado.
export const ENDPOINT = 'https://api.gptzero.me/v2/predict/text';
export function validarTexto(texto) {
  if (typeof texto !== 'string' || !texto.trim()) throw new Error('El texto está vacío.');
  if (texto.length > 150000) throw new Error('Supera 150.000 caracteres. No se enviará una muestra truncada.');
  return texto;
}
export function interpretar(j) {
  if (j?.error || !Array.isArray(j?.documents) || j.documents.length !== 1) throw new Error('Respuesta inesperada del proveedor.');
  const d = j.documents[0], p = d?.class_probabilities;
  const clases = ['human', 'ai', 'mixed'];
  if (!clases.includes(d?.predicted_class) || !p || clases.some(k => typeof p[k] !== 'number' || !Number.isFinite(p[k]) || p[k] < 0 || p[k] > 1) || Math.abs(clases.reduce((s,k) => s + p[k], 0) - 1) > 0.02) throw new Error('El proveedor no devolvió probabilidades válidas.');
  return { proveedor: 'GPTZero', version: typeof j.version === 'string' ? j.version : null, clase: d.predicted_class, probabilidades: Object.fromEntries(clases.map(k => [k, p[k]])), confianza: typeof d.confidence_category === 'string' ? d.confidence_category : null, nota: 'Probabilidades de clases del proveedor; no porcentajes de palabras ni prueba de autoría.' };
}
export async function analizar(texto, apiKey, fetcher = fetch) {
  validarTexto(texto);
  if (typeof apiKey !== 'string' || !apiKey.trim() || /[\r\n]/.test(apiKey)) throw new Error('Falta una clave API válida.');
  let r;
  try { r = await fetcher(ENDPOINT, { method: 'POST', headers: { 'x-api-key': apiKey.trim(), 'Content-Type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ document: texto }), redirect: 'error', signal: AbortSignal.timeout(90000) }); }
  catch { throw new Error('No se pudo completar la conexión con GPTZero. No se reintentará automáticamente.'); }
  if (!r.ok) {
    const explicacion = { 400: 'entrada rechazada o límite del plan', 401: 'clave inválida', 403: 'acceso no autorizado', 429: 'límite o créditos agotados' }[r.status] || 'error del servicio';
    throw new Error('GPTZero HTTP ' + r.status + ': ' + explicacion + '.');
  }
  let j; try { j = await r.json(); } catch { throw new Error('Respuesta no válida de GPTZero.'); }
  return interpretar(j);
}
