import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analizar, interpretar, validarTexto, ENDPOINT } from './gptzero.mjs';
const ejemplo = { version: 'test-fixture', documents: [{ predicted_class: 'mixed', class_probabilities: { human: .2, ai: .1, mixed: .7 }, confidence_category: 'high' }] };
test('Petición al endpoint fijo, una sola vez, sin redirecciones', async () => {
  let n = 0;
  const r = await analizar('Prueba propia', 'clave-simulada', async (url, opts) => {
    n++; assert.equal(url, ENDPOINT); assert.equal(opts.redirect,'error'); assert.equal(opts.headers['x-api-key'],'clave-simulada'); assert.deepEqual(JSON.parse(opts.body), { document: 'Prueba propia' }); return { ok:true, json: async () => ejemplo };
  });
  assert.equal(n,1); assert.equal(r.clase,'mixed'); assert.deepEqual(r.probabilidades, ejemplo.documents[0].class_probabilities); assert.equal(r.version,'test-fixture'); assert.equal(Object.hasOwn(r, 'document'),false);
});
test('No se convierte una respuesta inválida en 0%', () => { assert.throws(() => interpretar({documents:[]})); assert.throws(() => interpretar({documents:[{predicted_class:'human',class_probabilities:{human:1,ai:-1,mixed:1}}]})); });
test('Rechaza texto vacío y límites, sin llamada de red', async () => { let n=0; const f=()=>{n++}; await assert.rejects(analizar(' ', 'k', f)); await assert.rejects(analizar('x'.repeat(150001),'k',f)); assert.equal(n,0); assert.equal(validarTexto('hola'),'hola'); });
test('Error HTTP y sin reintentos', async () => { let n=0; await assert.rejects(analizar('texto','k',async()=>{n++;return {ok:false,status:429}}), /429/); assert.equal(n,1); });
test('No guarda texto ni partes de la respuesta desconocidas', () => { const r = interpretar({...ejemplo,documents:[{...ejemplo.documents[0],document:'privado',sentences:['privado']}]}); assert.equal(JSON.stringify(r).includes('privado'),false); });
