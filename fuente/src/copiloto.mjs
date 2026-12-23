// Compañero de trabajos: propone, ordena y recomienda; la persona decide. No escribe el trabajo entero si no se lo piden.
// Las ideas, los giros y los esquemas están en la carpeta «conocimiento» y se pueden ampliar sin tocar el programa.
import fs from 'node:fs'; import path from 'node:path';
import { RAIZ, norma, todo, ajustes } from './base.mjs'; import { estado as motor, enJson, hablar } from './ia.mjs'; import { lista } from './nucleo.mjs';

const lee = (f, x) => { try { return JSON.parse(fs.readFileSync(path.join(RAIZ, 'conocimiento', f), 'utf8')); } catch { return x; } };
const banco = () => lee('ideas.json', []), giros = () => lee('giros.json', []), esquemas = () => lee('esquemas.json', {});
const barajar = l => l.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
const May = t => t.charAt(0).toUpperCase() + t.slice(1), celda = t => String(t ?? '').replace(/\|/g, '/').replace(/\s*\n\s*/g, ' ');
const tabla = (cab, filas) => `| ${cab.join(' | ')} |\n|${cab.map(() => '---').join('|')}|\n${filas.map(f => `| ${f.map(celda).join(' | ')} |`).join('\n')}`;

/* ---------- entender qué se pide ---------- */
const TRABAJO = /\b(tfg|tfm|tesis|tesina|fin de (grado|master|curso)|trabajos?|practicum|practicas|memoria|unidad(es)? didacticas?|situacion(es)? de aprendizaje|programacion|propuesta|investigacion|monografia|ensayo|revision bibliografica|proyecto|articulo|paper|poster)\b/;
const AYUDA = /\b(ayuda(me|nos|rme)?|me ayudas|ayudas|echame una mano|quiero (hacer|crear|plantear|empezar|preparar)|quisiera (hacer|crear|plantear)|tengo que (hacer|entregar|preparar|presentar)|voy a (hacer|empezar)|estoy (haciendo|con|preparando|empezando)|necesito (hacer|ayuda|orientacion)|no se (que|como|por donde|de que|cual)|como (empiezo|planteo|enfoco|hago|estructuro)|por donde empiezo|orientame)\b/;
const IDEAS = /\b(ideas?|propon\w*|proponme|propuestas? (de|para)|sugie\w+|sugerencias?|recomiend\w+|temas? (para|de)|que tema|inspira\w*|original(es)?|diferente|innovador\w*|rompedor\w*|creativ\w*|novedos\w*)\b/;
const AULA = /\b(clase|aula|alumnado|alumnos|actividad\w*|ensenar|sesion(es)?|taller|cole|colegio)\b/;
const FICHERO = /\b(word|docx|pdf|power ?point|pptx?|excel|xlsx|html|diapositivas?|presentacion|pagina web|juego|diagrama|dibujo|infografia)\b/, FABRICA = /\b(haz|hazme|hacer(me|lo)?|crea(me|lo)?|genera(me|lo)?|pasa(lo|melo)?|convierte(lo)?|exporta(lo)?|descarga(lo)?|dame(lo)?|guarda(lo)?)\b/;
const ENTERO = /\b(escribe(lo|me)?|redacta(lo|me)?|hazme|haz|genera(lo|me)?)\b.{0,40}\b(entero|completo|todo el|borrador|de principio a fin)\b/;
const ETAPA = [['infantil', /\binfantil\b/], ['primaria', /\bprimaria\b/], ['secundaria', /\b(secundaria|en la eso|de la eso|\d ?(o|º)? de eso|bachillerato|instituto)\b/], ['fp', /\b(fp|formacion profesional|ciclo formativo)\b/]];
const ORDEN = { primera: 1, primero: 1, uno: 1, segunda: 2, segundo: 2, dos: 2, tercera: 3, tercero: 3, tres: 3, cuarta: 4, cuatro: 4, quinta: 5, cinco: 5, sexta: 6, seis: 6 };
const etapaDe = n => ETAPA.find(([, r]) => r.test(n))?.[0] || '';
const tipoDe = n => /\brevision\b/.test(n) ? 'revisión' : /\bestudio de caso\b/.test(n) ? 'estudio de caso' : /\binvestiga(cion|r)\b/.test(n) ? 'investigación' : /\b(innovacion|crear materiales|material didactico)\b/.test(n) ? 'innovación' : /\b(memoria de practicas|practicum)\b/.test(n) ? 'memoria de prácticas' : /\bensayo\b/.test(n) ? 'ensayo' : /\b(unidad didactica|situacion de aprendizaje)\b/.test(n) ? 'situación de aprendizaje' : /\b(trabajo (de )?(fin de curso|asignatura|clase|practico)|fin de curso)\b/.test(n) ? 'trabajo de asignatura' : /\bintervencion\b/.test(n) ? 'intervención' : '';
export function temaDe(t) {
  const m = String(t).match(/(?:\bsobre\b|\bacerca de\b|\brelacionado con\b|\bde tema\b|\btema:|\bme interesa\b|\bme gusta\b|\bpara (?:enseñar|trabajar|explicar|aprender)\b|\b(?:tfg|tfm|tesis) de(?!l? fin)\b)\s+([^,.;:!?\n]{3,80})/i); if (!m) return '';
  return m[1].replace(/\s+(en|para|de|con)\s+(el\s+|la\s+)?(\d\s*[.ºo]*\s*(de\s+)?)?(educaci[oó]n\s+)?(infantil|primaria|secundaria|eso|bachillerato|fp|formaci[oó]n profesional|aula|clase|cole|colegio)(?![\p{L}]).*$/iu, '').replace(/\s+(y\s+)?(prop[oó]n|dame|quiero|necesito|que sea|con ideas).*$/i, '').trim();
}
// Devuelve null si no le toca: preguntas sueltas, archivos pedidos por su nombre y todo lo que ya sabe hacer el chat.
export function pide(texto, previo) {
  const n = ` ${norma(texto)} `, palabras = n.trim().split(' ').length, etapa = etapaDe(n), tema = temaDe(texto), tipo = tipoDe(n), con = m => ({ modo: m, etapa, tema, tipo });
  if (/\b(tfg|tfm|tesis|tesina)\b/.test(n) && /\b(haz|hazme|crea|creame|genera|generame|escribe|escribeme|redacta|redactame)\b/.test(n) && !/\b(esquema|indice|tabla|rubrica|cronograma|correo|carta)\b/.test(n) && !IDEAS.test(n)) return { ...con('arranque'), entero: true };
  if (ENTERO.test(n) || FICHERO.test(n) && FABRICA.test(n) && !IDEAS.test(n)) return null;
  if (palabras > 12 && /^\s*(revisa|corrige|mejora|opina)[^:\n]{0,40}:/i.test(texto) || palabras > 45 && /\b(revisa\w*|mejora\w*|corrige\w*|que te parece|como (lo )?ves|evalua\w*|opina\w*)\b/.test(n.slice(0, 200) + n.slice(-120)) && (previo || TRABAJO.test(n))) return con('revisa');
  // Una duda sobre un apartado concreto es conversación, no otra ronda de ideas.
  if (/\b(justificacion|introduccion|marco|metodologia|metodo|conclusion(es)?|discusion|resumen|estado de la cuestion)\b/.test(n) && !/\b(ideas?|temas?|propuestas?|enfoques?|esquema|indice|tabla|cronograma|rubrica)\b/.test(n)) return null;
  if (previo) {
    const num = n.match(/^ (?:(?:pues |vale |ok |venga |mejor |me gusta |elijo |escojo |quiero |desarrolla(?:me)? |amplia(?:me)? |vamos con |me quedo con |profundiza en )+)?(?:(?:la|el|idea|numero|opcion|propuesta) )*(\d|primera|primero|segunda|segundo|tercera|tercero|cuarta|quinta|sexta|uno|dos|tres|cuatro|cinco|seis)\b/) || n.match(/\b(?:desarrolla(?:me)?|amplia(?:me)?|elijo|escojo|me quedo con|vamos con|me gusta|profundiza en)\b.{0,20}?\b(\d|primera|segunda|tercera|cuarta|quinta|sexta)\b/) || palabras < 12 && n.match(/\b(?:la|idea|opcion|propuesta) (\d|primera|segunda|tercera|cuarta|quinta|sexta)\b/);
    if (num && palabras < 25 && !/\b(semanas|paginas|sesiones|objetivos|horas)\b/.test(n)) return { ...con('desarrolla'), n: ORDEN[num[1]] || +num[1] };
    if (/^ (desarrolla(la|lo|me)?|amplia(la|lo)?|esa|esta|me gusta|adelante|venga|vale esa) $/.test(n)) return { ...con('desarrolla'), n: previo.recomendada || 1 };
    if (palabras < 11) {
      if (/\b(otras|otra (ronda|tanda)|mas ideas|mas opciones|no me (gusta|convence)n?|dame mas)\b/.test(n) || /\bmas (rompedor\w+|original\w*|creativ\w+|atrevid\w+|loc[oa]s?|sencill\w+|facil(es)?)\b/.test(n)) return { ...con('ideas'), sesgo: /sencill|facil/.test(n) ? 'facil' : /rompedor|original|creativ|atrevid|loc[oa]/.test(n) ? 'rompe' : '' };
      if (/\b(esquema|indice|estructura|apartados)\b/.test(n)) return con('esquema');
      if (/\bcoherencia\b/.test(n)) return con('coherencia');
      if (/\b(cronograma|calendario|gantt|plan de trabajo|planificacion|plazos)\b/.test(n)) return con('cronograma');
      if (/\b(rubrica|como (lo |la )?evaluo|evaluacion|instrumentos)\b/.test(n)) return con('rubrica');
      if (/\btitulos?\b/.test(n)) return con('titulos');
      if (/\b(objetivos|pregunta de investigacion)\b/.test(n)) return con('objetivos');
      if (/\b(sesiones|temporalizacion|actividades)\b/.test(n)) return con('sesiones');
      if (etapa && /\b(soy|estudio|para|en|mejor|y)\b/.test(n) || tema && !/[¿?]/.test(texto)) return con('ideas');
    }
  }
  if (/^ (y )?(que|cual|cuando|cuanto|donde|quien)\b.{0,30}\b(es|son|significa)\b/.test(n)) return null;
  const trabajo = TRABAJO.test(n), ideas = IDEAS.test(n), ayuda = AYUDA.test(n);
  if (/\b(esquema|indice|estructura|apartados|guion)\b/.test(n) && trabajo) return con('esquema');
  if (ideas && (trabajo || AULA.test(n) || previo)) return con('ideas');
  if (trabajo && ayuda && palabras < 45 || /\b(tfg|tfm|tesis)\b/.test(n) && /\b(haz|hazme|crea|creame|quiero|necesito|tengo|empezar)\b/.test(n) && palabras < 30 && !/[¿?]/.test(texto)) return con('arranque');
  return null;
}

/* ---------- lo que se guarda del trabajo en cada chat ---------- */
export const estadoDe = chat => { for (const m of todo("select meta from mensajes where chat=? and rol='assistant' order by id desc limit 12", chat)) try { const c = JSON.parse(m.meta).copiloto; if (c) return c; } catch { } return null; };
// Contexto para las preguntas libres mientras se trabaja: la IA sabe de qué trabajo se habla.
export const enCurso = chat => { const e = estadoDe(chat); if (!e) return ''; const i = e.elegida; return `ESTÁS ACOMPAÑANDO UN TRABAJO${e.tipo ? ` (${e.tipo})` : ''}. ${i ? `Idea elegida: «${i.titulo}». ${i.gancho || ''} ${i.pregunta ? 'Pregunta: ' + i.pregunta : ''}` : e.tema ? `Tema: ${e.tema}.` : ''}\nContesta a lo que pregunta con propuestas concretas, di cuál elegirías y por qué, y termina con una sola pregunta que haga avanzar. No escribas el trabajo entero.`; };

/* ---------- ideas ---------- */
const VAC = new Set('el la los las un una de del en y o a con para por sobre como mi su que al lo educacion primaria secundaria alumnado alumnos aula clase trabajo tfg tfm tema arte'.split(' '));
const claves = t => norma(t).split(' ').filter(w => w.length > 2 && !VAC.has(w)).map(w => w.replace(/(es|s)$/, ''));
const encaja = (i, q) => { const donde = norma([i.titulo, i.gancho, ...i.temas].join(' ')); return q.reduce((a, w) => a + (donde.includes(w) ? 1 : 0), 0); };
function delBanco({ tema, etapa, tipo, sesgo, vistas }) {
  let l = banco().filter(i => !vistas.includes(i.id) && (!etapa || i.etapa === etapa) && (!tipo || i.tipo === tipo));
  if (tema) { const q = claves(tema); if (q.length) { l = l.map(i => ({ ...i, ok: encaja(i, q) })).filter(i => i.ok >= Math.min(2, q.length)); return barajar(l).sort((a, b) => b.ok - a.ok); } l = barajar(banco().filter(i => !vistas.includes(i.id) && (!etapa || i.etapa === etapa) && /arte/.test(i.temas.join(' ') + i.titulo))); }
  if (!etapa) l = l.filter(i => i.etapa === 'primaria');
  l = barajar(l); if (sesgo === 'rompe') l.sort((a, b) => b.novedad - a.novedad); if (sesgo === 'facil') l.sort((a, b) => a.dificultad - b.dificultad);
  return l;
}
const variadas = (l, n = 5) => { const sal = []; if (!l.length) return sal; const tipos = new Set(); for (const i of l) if (sal.length < n && !tipos.has(i.tipo)) { sal.push(i); tipos.add(i.tipo); } for (const i of l) if (sal.length < n && !sal.includes(i)) sal.push(i); return sal; };
const junta = t => t.replace(/\bde el\b/g, 'del').replace(/\ba el\b/g, 'al').replace(/\bDe el\b/g, 'Del');
const conGiro = (g, tema) => ({ id: 'g-' + g.id + '-' + norma(tema).replace(/ /g, '-').slice(0, 30), titulo: junta(g.titulo.replaceAll('{t}', tema).replaceAll('{T}', May(tema))), gancho: junta(g.que.replaceAll('{t}', tema).replaceAll('{T}', May(tema))), porque: g.por_que, evaluacion: g.evaluar, tipo: 'intervención', dificultad: g.dificultad, novedad: 4, tema });
const IDEAS_JSON = { type: 'object', properties: { ideas: { type: 'array', minItems: 5, maxItems: 5, items: { type: 'object', properties: { titulo: { type: 'string' }, gancho: { type: 'string' } }, required: ['titulo', 'gancho'] } } }, required: ['ideas'] };
// Tema que no está en el banco: se cruza con cinco enfoques distintos y la IA los aterriza. Si no puede, quedan las plantillas.
async function inventa(tema, etapa, sesgo, vistas, env, senal) {
  const G = barajar(giros()).filter(g => !vistas.includes(conGiro(g, tema).id) && (sesgo !== 'facil' || g.dificultad < 3)).slice(0, 5), base = G.map(g => conGiro(g, tema));
  if (motor.ligero || motor.fase === 'sin IA' || motor.fase === 'error') return base;
  try {
    await lista(env, senal); env('paso', 'Imaginando cinco caminos distintos');
    const j = await enJson([{ role: 'system', content: 'Eres un tutor de trabajos académicos muy creativo. Propones ideas concretas, distintas entre sí y que se puedan hacer de verdad. Escribes en español de España, sin frases hechas. Respondes solo con JSON.' }, { role: 'user', content: `Tema: ${tema}. Etapa: ${etapa || 'Primaria'}.\nUna idea por cada enfoque, en este orden:\n${G.map((g, i) => `${i + 1}. ${base[i].gancho}`).join('\n')}\nPara cada una: titulo (sugerente, máximo 10 palabras) y gancho (una frase de máximo 30 palabras que diga qué hace exactamente el alumnado con ${tema} y qué la hace distinta).` }], IDEAS_JSON, { max: 650, temperatura: .75, senal });
    return base.map((b, i) => { const x = j.ideas?.[i], t = x?.titulo?.trim().replace(/^["«]|["»]$/g, ''), g = x?.gancho?.trim(); return t && g && t.length < 110 && g.length > 30 && g.length < 320 ? { ...b, titulo: t, gancho: g } : b; });
  } catch (e) { if (senal?.aborted) throw e; return base; }
}
const ficha = (i, k) => `**${k}. ${i.titulo}**\n${i.tipo}${i.curso ? ' · ' + i.curso : ''} · ${['', 'fácil', 'fácil', 'media', 'exigente', 'exigente'][i.dificultad] || 'media'}\n${i.gancho}`;
async function proponer(p, previo, env, senal) {
  const tema = p.tema || (p.modo === 'arranque' ? '' : previo?.tema) || '', etapa = p.etapa || previo?.etapa || '', tipo = p.tipo && !['memoria de prácticas', 'ensayo', 'trabajo de asignatura', 'situación de aprendizaje'].includes(p.tipo) ? p.tipo : '', vistas = previo?.vistas || [];
  let l = variadas(delBanco({ tema, etapa, tipo, sesgo: p.sesgo, vistas }));
  if (l.length < 3) l = tema ? [...l, ...await inventa(tema, etapa, p.sesgo, vistas, env, senal)].slice(0, 5) : variadas(delBanco({ tema: '', etapa: '', tipo: '', sesgo: p.sesgo, vistas: [] }));
  if (!l.length) return null;
  const nota = k => (k.novedad || 3) - (k.dificultad || 3) * .6 + (k.ok || 0) * .5, r = l.indexOf([...l].sort((a, b) => nota(b) - nota(a))[0]), R = l[r];
  const entrada = p.entero ? 'El trabajo lo escribes tú, que es quien lo firma y lo defiende. Yo te propongo, te ordeno, te monto las tablas y te reviso cada parte. Empecemos por elegir camino.' : p.modo === 'arranque' ? '¡Vamos a por él! Yo propongo y tú decides. Para arrancar, cinco caminos muy distintos.' : p.sesgo === 'rompe' ? 'Subo el riesgo:' : p.sesgo === 'facil' ? 'Más asequibles:' : tema ? `Cinco maneras distintas de entrar en «${tema}»:` : 'Cinco caminos distintos:';
  const porque = R.porque || (R.tipo === 'intervención' ? 'tiene un resultado que se puede comparar y enseñar' : 'se puede hacer sin depender de un aula') , cierre = p.modo === 'arranque' || !previo ? `Para afinar, cuéntame tres cosas: qué estudias y para qué curso, si vas a tener aula para probarlo y qué te interesa de verdad. Y si tienes la guía de tu facultad, adjúntala con +.` : '¿Alguna te tira? Si ninguna, dime qué les falta.';
  const texto = `${entrada}\n\n${l.map((i, k) => ficha(i, k + 1)).join('\n\n')}\n\n**Yo me quedaría con la ${r + 1}**: ${porque.charAt(0).toLowerCase() + porque.slice(1)}${/[.!?]$/.test(porque) ? '' : '.'}\n\n${cierre}`;
  return { texto, estado: { tema, etapa, tipo: p.tipo || previo?.tipo || '', ideas: l.map(({ ok, ...x }) => x), recomendada: r + 1, vistas: [...vistas, ...l.map(i => i.id)].slice(-60), elegida: null }, sugerencias: [`Desarrolla la ${r + 1}`, 'Otras ideas', 'Más rompedoras', 'Dame el esquema'] };
}

/* ---------- desarrollar una idea ---------- */
const FICHA_JSON = { type: 'object', properties: { pregunta: { type: 'string' }, objetivo: { type: 'string' }, especificos: { type: 'array', minItems: 3, maxItems: 3, items: { type: 'string' } }, sesiones: { type: 'array', minItems: 4, maxItems: 6, items: { type: 'object', properties: { nombre: { type: 'string' }, hacen: { type: 'string' } }, required: ['nombre', 'hacen'] } }, riesgo: { type: 'string' }, plan_b: { type: 'string' } }, required: ['pregunta', 'objetivo', 'especificos', 'sesiones', 'riesgo', 'plan_b'] };
async function completa(i, etapa, env, senal) {
  if (i.sesiones) return i;
  const t = i.tema || 'el tema', molde = { ...i, pregunta: `¿Qué aprende el alumnado sobre ${t} cuando trabaja con esta propuesta?`, objetivo: `Diseñar y evaluar una propuesta sobre ${t} para ${etapa || 'Primaria'}`, especificos: [`Averiguar lo que el alumnado sabe de ${t} al empezar`, 'Diseñar y poner en práctica las sesiones', 'Comparar lo que saben antes y después'], sesiones: [['Punto de partida', `Una tarea corta para ver qué saben de ${t}`], ['Exploración', 'Observan ejemplos y se hacen preguntas'], ['Creación', 'Preparan el producto en equipos'], ['Mejora', 'Lo prueban, reciben críticas y lo corrigen'], ['Presentación', 'Lo muestran a un público real'], ['Cierre', 'Repiten la tarea inicial y comparan']], riesgo: 'Que la actividad divierta pero no deje aprendizaje', plan_b: 'Pedir en cada sesión una frase de lo aprendido' };
  if (motor.ligero || ['sin IA', 'error'].includes(motor.fase)) return molde;
  try {
    await lista(env, senal); env('paso', 'Desarrollando la idea');
    const j = await enJson([{ role: 'system', content: 'Eres un tutor de trabajos académicos creativo y riguroso. Concretas una idea en un diseño realizable. Los objetivos empiezan por un verbo que se pueda comprobar. No inventas autores, leyes ni cifras. Respondes solo con JSON.' }, { role: 'user', content: `Idea: ${i.titulo}. ${i.gancho}\nTema: ${t}. Etapa: ${etapa || 'Primaria'}.\nEscribe la pregunta, el objetivo general, tres objetivos específicos, de 4 a 6 sesiones (nombre corto y qué hacen en una frase), el riesgo principal y un plan B.` }], FICHA_JSON, { max: 800, temperatura: .5, senal });
    if (!j.sesiones?.length || j.especificos?.length < 3) return molde;
    const sp = x => String(x).trim().replace(/[.\s]+$/, '');
    return { ...i, ...j, objetivo: sp(j.objetivo), especificos: j.especificos.map(sp), sesiones: j.sesiones.map(s => [s.nombre, s.hacen]) };
  } catch (e) { if (senal?.aborted) throw e; return molde; }
}
const tramos = n => { const a = Math.max(1, Math.round(n / 3)); return [`1 a ${Math.min(2, n)}`, `${Math.min(3, n)} a ${Math.max(3, n - 1)}`, `${n} y cierre`]; };
const coherencia = i => { const T = tramos(i.sesiones.length), sin = i.tipo !== 'intervención' && i.tipo !== 'innovación'; return tabla(['Objetivo', sin ? 'Fase' : 'Sesiones', 'Evidencia', 'Se responde en'], i.especificos.map((o, k) => [`O${k + 1}. ${o}`, T[k], sin ? ['Criterios y muestra', 'Tabla de registro', 'Síntesis y ejemplos'][k] : ['Tarea inicial', 'Producciones y rúbrica', 'Comparación antes y después'][k], `Conclusión ${k + 1}`])); };
const sesiones = i => tabla(['Nº', i.tipo === 'intervención' || i.tipo === 'innovación' ? 'Sesión' : 'Fase', 'Qué se hace'], i.sesiones.map(([a, b], k) => [k + 1, a, b]));
const MEJORAS = [['intervención', 'Pon la misma tarea al principio y al final. Eso convierte una actividad bonita en algo que puedes analizar.'], ['intervención', 'Dale un público real: familias, otro curso, una residencia o un museo. Sube la motivación y la originalidad.'], ['intervención', 'Deja que el alumnado decida una parte del diseño y cuenta qué cambió.'], ['intervención', 'Prevé dos formas de entregar el producto desde el principio (DUA), no como adaptación de última hora.'], ['', 'Enseña la plantilla de recogida de datos a quien te tutoriza antes de usarla.'], ['', 'Haz una prueba pequeña con un solo caso y corrige el instrumento.']];
async function desarrollar(p, previo, env, senal) {
  const base = previo?.ideas?.[(p.n || previo?.recomendada || 1) - 1] || previo?.elegida; if (!base) return null;
  const i = await completa(base, previo.etapa, env, senal), m = barajar(MEJORAS.filter(x => !x[0] || x[0] === i.tipo))[0][1];
  const texto = `## ${i.titulo}\n\n${i.gancho}\n\n**Pregunta:** ${i.pregunta}\n\n**Objetivo general:** ${i.objetivo}.\n\n**Objetivos específicos**\n${i.especificos.map((o, k) => `${k + 1}. ${o}.`).join('\n')}\n\n### ${i.tipo === 'intervención' || i.tipo === 'innovación' ? 'Sesiones' : 'Plan'}\n\n${sesiones(i)}\n\n### Coherencia\n\n${coherencia(i)}\n\n**Cómo se evalúa:** ${i.evaluacion || 'Rúbrica de la producción y comparación de una misma tarea antes y después'}.\n\n**Riesgo:** ${i.riesgo.replace(/\.$/, '')}. **Plan B:** ${i.plan_b.replace(/\.$/, '')}.\n${i.leer ? `\n**Para leer antes:** ${i.leer}.\n` : ''}\n**Mi consejo:** ${m}\n\nEs un punto de partida: cambia lo que no sea tuyo. ¿Qué sesión o qué objetivo ves menos claro?`;
  return { texto, estado: { ...previo, tipo: i.tipo, elegida: i }, sugerencias: ['Dame el esquema', 'Rúbrica', 'Cronograma', 'Pásalo a Word'] };
}

/* ---------- piezas sueltas ---------- */
function esquema(p, previo) {
  const E = esquemas(), tipo = p.tipo && E[p.tipo] ? p.tipo : previo?.elegida?.tipo || (previo?.tipo && E[previo.tipo] ? previo.tipo : 'intervención'), e = E[tipo] || Object.values(E)[0]; if (!e) return null;
  const otros = Object.keys(E).filter(k => k !== tipo).slice(0, 4).join(', '), texto = `## ${e.nombre}${previo?.elegida ? `\n\nPara «${previo.elegida.titulo}».` : ''}\n\n${tabla(['Apartado', 'Qué va', 'Evita'], e.partes.map(([a, pct, q, err]) => [pct === '-' ? a : `${a} (${pct})`, q, err]))}\n\nLos porcentajes son orientativos: manda la guía de tu facultad. Si tu trabajo es de otro tipo, pídeme el esquema de ${otros}.\n\n¿Empezamos por la justificación? Cuéntame en dos o tres frases por qué te importa este tema y te ayudo a convertirlo en argumento.`;
  return { texto, estado: { ...(previo || { ideas: [], vistas: [] }), tipo, etapa: p.etapa || previo?.etapa || '', tema: p.tema || previo?.tema || '' }, sugerencias: previo?.ideas?.length ? ['Cronograma', 'Tabla de coherencia', 'Rúbrica'] : ['Dame ideas', 'Cronograma'] };
}
const actual = previo => previo?.elegida || previo?.ideas?.[(previo.recomendada || 1) - 1] || null;
async function pieza(p, previo, env, senal, texto0) {
  if (p.modo === 'cronograma') {
    const s = Math.min(52, Math.max(6, +(norma(texto0).match(/(\d{1,2}) semanas/)?.[1] || (norma(texto0).match(/(\d) meses/)?.[1] || 0) * 4) || 16));
    const F = [['Guía, tema y pregunta', .1], ['Lectura y fichas', .18], ['Marco legislativo y teórico (borrador)', .18], ['Diseño y permisos', .14], ['Puesta en práctica o recogida de datos', .16], ['Análisis y resultados', .1], ['Conclusiones y redacción final', .08], ['Revisión, depósito y defensa', .06]];
    let a = 0; const filas = F.map(([f, w], k) => { const d = Math.min(s, Math.floor(a * s) + 1); a += w; const h = k === F.length - 1 ? s : Math.min(s, Math.max(d, Math.round(a * s))); return [d === h ? `${d}` : `${d} a ${h}`, f]; });
    return { texto: `## Cronograma de ${s} semanas\n\n${tabla(['Semanas', 'Tarea'], filas)}\n\nDos avisos: pide los permisos en cuanto tengas el diseño, porque suelen tardar, y enseña un borrador a quien te tutoriza antes de la mitad del plazo. ¿Cuál es tu fecha de entrega? Con ella lo ajusto.`, estado: previo || { ideas: [], vistas: [] }, sugerencias: ['Dame el esquema', 'Pásalo a Word'] };
  }
  const i0 = actual(previo); if (!i0) return null;
  const i = await completa(i0, previo.etapa, env, senal), est = { ...previo, elegida: i };
  if (p.modo === 'coherencia') return { texto: `## Coherencia de «${i.titulo}»\n\n${coherencia(i)}\n\nRevísalo así: si un objetivo no tiene evidencia que puedas recoger de verdad, cámbialo ahora. ¿Puedes recoger las tres?`, estado: est, sugerencias: ['Rúbrica', 'Dame el esquema'] };
  if (p.modo === 'sesiones') return { texto: `## «${i.titulo}», sesión a sesión\n\n${sesiones(i)}\n\n¿Cuántos minutos y cuántos alumnos tienes? Con eso ajusto tiempos, agrupamientos y materiales.`, estado: est, sugerencias: ['Rúbrica', 'Tabla de coherencia', 'Pásalo a Word'] };
  if (p.modo === 'rubrica') return { texto: `## Rúbrica para «${i.titulo}»\n\n${tabla(['Criterio', 'En inicio', 'En proceso', 'Logrado', 'Destacado'], [['Comprende la idea de partida', 'La repite sin explicarla', 'La explica con ayuda', 'La explica con sus palabras', 'La aplica a un caso nuevo'], ['Usa el lenguaje visual', 'Sin intención', 'Algún recurso suelto', 'Color y composición con intención', 'Recursos elegidos y justificados'], ['Comunica un mensaje', 'No se entiende', 'Se entiende con explicación', 'Se entiende solo', 'Sorprende y hace pensar'], ['Coopera', 'Espera a otros', 'Hace su parte', 'Ayuda y acuerda', 'Mejora el trabajo del grupo'], ['Reflexiona', 'No opina', 'Dice si le gusta', 'Da razones', 'Propone cómo mejorar']])}\n\nRelaciona cada fila con un criterio de evaluación de tu decreto antes de usarla. ¿La quieres más corta, para que la entienda el alumnado?`, estado: est, sugerencias: ['Tabla de coherencia', 'Pásalo a Word'] };
  if (p.modo === 'objetivos') return { texto: `## Objetivos de «${i.titulo}»\n\n**Pregunta:** ${i.pregunta}\n\n**General:** ${i.objetivo}.\n\n**Específicos**\n${i.especificos.map((o, k) => `${k + 1}. ${o}.`).join('\n')}\n\nSi quieres afinarlos: recordar (identificar, enumerar), comprender (explicar, clasificar), aplicar (utilizar, representar), analizar (comparar, distinguir), evaluar (valorar, argumentar) y crear (diseñar, producir). ¿Cuál cambiarías?`, estado: est, sugerencias: ['Tabla de coherencia', 'Dame el esquema'] };
  if (p.modo === 'titulos') {
    const c = i.curso && !/alumnado|profesorado|visitas/i.test(i.curso) ? ` en ${i.curso} de ${May(i.etapa || 'primaria')}` : '', T = [`${i.titulo}: una propuesta${c}`, i.pregunta, `${i.objetivo.replace(/^(Diseñar|Evaluar|Analizar|Describir|Revisar|Desarrollar|Promover|Crear)( y \w+)?/, m => ({ Diseñar: 'Diseño', Evaluar: 'Evaluación', Analizar: 'Análisis', Describir: 'Descripción', Revisar: 'Revisión', Desarrollar: 'Desarrollo', Promover: 'Promoción', Crear: 'Creación' })[m.split(' ')[0]] + ' de')}`.replace(/ de (una?|las?|los?|el) /, ' de $1 ').replace(/\bde el\b/, 'del'), `${i.titulo}. Mirar, crear y contar${c}`];
    return { texto: `Cuatro maneras de titularlo:\n\n${T.map((t, k) => `${k + 1}. ${t}`).join('\n')}\n\nYo usaría la 1: el nombre llama la atención y el subtítulo dice qué es. ¿Te suena a ti?`, estado: est, sugerencias: ['Dame el esquema', 'Tabla de coherencia'] };
  }
  return null;
}

/* ---------- revisar un texto de la persona ---------- */
export function avisosDe(t) {
  const l = [], frases = t.split(/(?<=[.!?])\s+/), largas = frases.filter(f => f.split(/\s+/).length > 40);
  const flojos = [...new Set((t.match(/(?:^|\n)\s*(?:[-•\d.)]+\s*)?(Conocer|Comprender|Saber|Entender|Sensibilizar|Concienciar|Acercar|Aprender)\b/g) || []).map(x => x.trim().split(/\s+/).pop()))];
  if (flojos.length) l.push(`Objetivos que empiezan por «${flojos.join('», «')}»: cuesta comprobarlos. Prueba con un verbo que deje evidencia (identificar, comparar, diseñar, argumentar).`);
  if (largas.length) l.push(`${largas.length === 1 ? 'Hay una frase' : `Hay ${largas.length} frases`} de más de 40 palabras. La primera empieza por «${largas[0].split(/\s+/).slice(0, 7).join(' ')}…».`);
  const vagas = [...new Set((t.match(/\b((todos )?los estudios( lo)? (demuestran|indican|confirman)|diversos autores|es bien sabido|hoy en d[ií]a|a lo largo de la historia|sin duda|cabe destacar|es importante (señalar|destacar)|en la sociedad actual)\b/gi) || []).map(x => x.toLowerCase()))];
  if (vagas.length) l.push(`Expresiones que no prueban nada: «${vagas.join('», «')}». Di quién, cuándo y dónde, o quítalas.`);
  const sin = frases.filter(f => /\b\d{1,3}(?:[.,]\d+)? ?%|\b(19|20)\d\d\b.{0,60}\b(demostr|encontr|afirm|señal)|\b(demuestra|se ha demostrado)\b/i.test(f) && !/\(|\[@|«/.test(f));
  if (sin.length) l.push(`${sin.length === 1 ? 'Una afirmación con dato no lleva cita' : `${sin.length} afirmaciones con datos no llevan cita`}: «${sin[0].split(/\s+/).slice(0, 9).join(' ')}…».`);
  return l;
}
async function revisar(texto, previo, env, senal, b) {
  const av = avisosDe(texto), cab = av.length ? `**Lo que veo a simple vista**\n${av.map(x => '- ' + x).join('\n')}\n\n` : ''; if (cab) env('trozo', cab);
  if (['sin IA', 'error'].includes(motor.fase)) return { texto: cab || 'No veo fallos de forma. Para opinar sobre el fondo necesito la IA abierta.', estado: previo || { ideas: [], vistas: [] } };
  await lista(env, senal); env('paso', 'Leyendo tu texto'); let acum = cab + '**Cómo lo mejoraría**\n'; env('trozo', '**Cómo lo mejoraría**\n');
  const r = await hablar([{ role: 'system', content: 'Eres un tutor exigente y amable. Revisas el texto de una persona: no lo reescribes entero. Respondes en español de España con: 1) una frase sobre lo que ya funciona, 2) tres mejoras concretas, cada una señalando la parte del texto, 3) la frase más floja reescrita como ejemplo, 4) una pregunta para seguir. No inventas autores, cifras ni leyes, no citas fuentes que la persona no haya puesto y no conviertes una afirmación sin prueba en algo demostrado.' }, { role: 'user', content: texto.slice(0, 7000) }], { max: 700, temperatura: .4, senal, alLlegar: t => env('trozo', t) });
  return { texto: acum + r.texto, estado: previo || { ideas: [], vistas: [] }, sugerencias: ['Dame el esquema'], ms: r.ms };
}

export async function responde(p, { texto, chat, env, senal, fin }) {
  const previo = estadoDe(chat);
  const r = p.modo === 'arranque' || p.modo === 'ideas' ? await proponer(p, previo, env, senal) : p.modo === 'desarrolla' ? await desarrollar(p, previo, env, senal) : p.modo === 'esquema' ? esquema(p, previo) : p.modo === 'revisa' ? await revisar(texto, previo, env, senal) : await pieza(p, previo, env, senal, texto);
  if (!r) return false;
  fin(r.texto, { copiloto: r.estado, sugerencias: r.sugerencias, ...(r.ms ? { ms: r.ms } : {}) }); return true;
}
