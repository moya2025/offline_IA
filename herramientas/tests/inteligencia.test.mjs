import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {buscarEvolutivo,coberturaEvolutiva,iniciarInteligencia,registrarTurno,comandoAprendizaje,memoriaCorrecciones,estadoAprendizaje} from '../../app/inteligencia.mjs';
function fixture(){
 const db=new DatabaseSync(':memory:');db.exec(`PRAGMA foreign_keys=ON;
 create table mensajes(id integer primary key,chat text default 'c',rol text default 'assistant',meta text default '{}');create table reglas(id text);create table conceptos(id text);create table fuentes(id text primary key,clave text,titulo text,tipo text,nivel text);create table trozos(id integer primary key,fuente text,lugar text,orden integer,texto text);
 create virtual table trozos_fts using fts5(texto,content='trozos',content_rowid='id',tokenize='unicode61 remove_diacritics 2');
 create trigger ai after insert on trozos begin insert into trozos_fts(rowid,texto) values(new.id,new.texto);end;`);
 iniciarInteligencia(db);
 const todo=(s,...p)=>db.prepare(s).all(...p),uno=(s,...p)=>db.prepare(s).get(...p),hacer=(s,...p)=>db.prepare(s).run(...p);
 const vacias=new Set('a al de del el la los las un una y que en con por para sobre es son fue se su sus'.split(' '));
 function add(id,titulo,texto){hacer('insert into fuentes values(?,?,?,?,?)',id,id,titulo,'md','');hacer('insert into trozos(fuente,lugar,orden,texto) values(?,?,?,?)',id,'',0,texto);}
 const query=(q,n=5,ids=null)=>buscarEvolutivo(todo,q,n,ids,vacias);
 const command=(texto,chat='c')=>comandoAprendizaje({texto,chat,uno,todo,hacer,modelo:'test',fase:'listo'});
 return {db,todo,uno,hacer,add,query,command,vacias};
}
test('equivalencia bilingüe y cobertura de un concepto',()=>{const f=fixture();f.add('a','Print workshop','Andy Warhol made screenprints using screen printing.');f.add('b','Historia','La pintura al óleo utiliza pigmentos.');const l=f.query('Explica la serigrafía');assert.equal(l[0].fuente,'a');assert.equal(coberturaEvolutiva('serigrafía',l,f.vacias),1);assert.equal(coberturaEvolutiva('instalación',l,f.vacias),0);f.db.close();});
test('búsqueda de frase académica en inglés',()=>{const f=fixture();f.add('a','Bachelor thesis','The undergraduate dissertation presents a research question and methodology.');f.add('b','General','La educación es un campo de estudio.');assert.equal(f.query('trabajo fin de grado metodología')[0].fuente,'a');f.db.close();});
test('la fuente elegida se filtra antes del límite global',()=>{const f=fixture();for(let i=0;i<150;i++)f.add('x'+i,'Warhol','Warhol Warhol Warhol, Pop Art.');f.add('objetivo','Other artist','History about Warhol.');const r=f.query('Warhol',5,['objetivo']);assert.equal(r.length,1);assert.equal(r[0].fuente,'objetivo');f.db.close();});
test('búsquedas sin contenido y con caracteres especiales no rompen FTS',()=>{const f=fixture();f.add('a','Warhol','Warhol pintó.');assert.deepEqual(f.query('la de y'),[]);assert.equal(f.query('Warhol" OR * - (')[0].fuente,'a');f.db.close();});
test('evaluación se guarda pero no se convierte en corrección autónoma',()=>{const f=fixture();f.hacer('insert into mensajes(id) values(1)');registrarTurno(f.hacer,{id:1,chat:'c',consulta:'Cómo funciona la serigrafía Warhol',meta:{leidos:[{id:'a'}],coberturaBiblioteca:.8,ms:100},modelo:'test'});assert.match(f.command('/evaluar mal: falta contexto'),/Evaluación guardada/);assert.equal(estadoAprendizaje(f.uno).evaluaciones,1);assert.equal(memoriaCorrecciones(f.todo,'serigrafía Warhol',f.vacias),'');assert.equal(estadoAprendizaje(f.uno).correcciones,0);f.db.close();});
test('corrección autorizada se recupera, no contamina temas ajenos y se puede borrar',()=>{const f=fixture();f.hacer('insert into mensajes(id) values(1)');registrarTurno(f.hacer,{id:1,chat:'c',consulta:'serigrafía Warhol',meta:{leidos:[],coberturaBiblioteca:0},modelo:'test'});assert.match(f.command('/corregir El texto corregido por Mariano'),/guardada/);assert.match(memoriaCorrecciones(f.todo,'screen printing Warhol',f.vacias),/texto corregido/);assert.equal(memoriaCorrecciones(f.todo,'defensa oral TFG',f.vacias),'');assert.match(f.command('/evaluar bien'),/ya tiene una corrección/);assert.match(f.command('/correcciones'),/Mariano/);assert.match(f.command('/olvidar-correccion 1'),/eliminada/);assert.equal(memoriaCorrecciones(f.todo,'screen printing Warhol',f.vacias),'');f.db.close();});
test('sin respuesta previa no se guardan correcciones y el diagnóstico es local',()=>{const f=fixture();assert.match(f.command('/corregir invento'),/no es evaluable/);assert.match(f.command('/aprendizaje'),/pesos del LLM no se han reentrenado/);assert.equal(estadoAprendizaje(f.uno).turnos,0);assert.equal(f.command('Una pregunta normal'),null);f.db.close();});

test('una respuesta de otro tipo posterior no recibe la corrección del turno anterior',()=>{const f=fixture();f.hacer('insert into mensajes(id) values(1)');registrarTurno(f.hacer,{id:1,chat:'c',consulta:'Warhol',meta:{leidos:[]},modelo:'test'});f.hacer('insert into mensajes(id) values(2)');assert.match(f.command('/corregir Texto incorrectamente asociado'),/no es evaluable/);assert.equal(estadoAprendizaje(f.uno).correcciones,0);f.db.close();});
