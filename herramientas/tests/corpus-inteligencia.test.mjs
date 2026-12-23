import test from 'node:test';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {buscarEvolutivo,coberturaEvolutiva,iniciarInteligencia} from '../../app/inteligencia.mjs';
const root=path.resolve(import.meta.dirname,'../..');
function trocear(partes, tam = 220) {
  const sal = [], cuenta = t => t.split(/\s+/).filter(Boolean).length;
  for (const p of partes) {
    let act = '', n = 0, cab = '', solo = true; const suelta = () => { if (act.trim() && !solo) sal.push({ lugar: p.lugar || '', texto: act.trim() }); act = ''; n = 0; solo = true; }, abre = () => { if (cab) { act = cab; n = cuenta(cab); solo = true; } };
    for (let par of p.texto.split(/\n{2,}|\n(?=#+ )/)) {
      const h = par.match(/^(#{1,6} [^\n]+)\n?([\s\S]*)$/); if (h) { if (!solo && n > 45) suelta(); cab = h[1].trim(); act += (act ? '\n\n' : '') + cab; n += cuenta(cab); par = h[2]; if (!par.trim()) continue; }
      for (const fr of cuenta(par) > tam ? par.match(/[^.!?\n]+[.!?\n]*\s*/g) || [par] : [par]) {
        const k = cuenta(fr); if (!solo && n + k > tam) { suelta(); abre(); }
        if (k > tam * 2) { const w = fr.split(/\s+/); for (let i = 0; i < w.length; i += tam) { act += (act ? '\n\n' : '') + w.slice(i, i + tam).join(' '); solo = false; suelta(); abre(); } } else { act += (act && (par === fr || solo) ? '\n\n' : '') + fr; n += k; solo = false; }
      }
    } if (solo && cab && act.trim() && !sal.length) solo = false; suelta();
  } return sal;
}

test('recuperación en las 98 fichas incorporadas, con fragmentación real',()=>{
 const db=new DatabaseSync(':memory:');db.exec(`create table mensajes(id integer primary key);create table reglas(id text);create table conceptos(id text);create table fuentes(id text primary key,clave text,titulo text,tipo text,nivel text);create table trozos(id integer primary key,fuente text,lugar text,orden integer,texto text);create virtual table trozos_fts using fts5(texto,content='trozos',content_rowid='id',tokenize='unicode61 remove_diacritics 2');create trigger ai after insert on trozos begin insert into trozos_fts(rowid,texto) values(new.id,new.texto);end;`);
 const f=db.prepare('insert into fuentes values(?,?,?,?,?)'),ins=db.prepare('insert into trozos(fuente,lugar,orden,texto) values(?,?,?,?)');
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'herramientas/conocimiento-manifest.json'),'utf8'));
 let count=0;for(const p of manifest.fichas){const s=fs.readFileSync(path.join(root,p),'utf8'),raw=s.replace(/^---[\s\S]*?---\r?\n/,''),title=s.match(/^csl:\s*(.+)$/m);let titulo=path.basename(p);if(title)try{titulo=JSON.parse(title[1]).title||titulo;}catch{}f.run(p,p,titulo,'md','');for(const t of trocear([{texto:raw,lugar:''}]))ins.run(p,'',count++,t.texto);}
 const todo=(s,...p)=>db.prepare(s).all(...p),vac=new Set('a al de del el la los las un una y que en con por para sobre es son fue se su sus'.split(' '));
 const qs=[['Spoonbridge Cherry','04-escultura'],['Pauline Boty','06-pauline-boty'],['Equipo Crónica','07-espana'],['revisión sistemática PRISMA','03-prisma'],['instalación viva','08-ejemplo-instalacion'],['Andy Warhol Pittsburgh','02-warhol-vida']];
 for(const [q,expected] of qs){const rows=buscarEvolutivo(todo,q,8,null,vac);console.log(q,rows.map(r=>path.basename(r.fuente)).join(', '));assert(rows.some(x=>x.fuente.includes(expected)),q+' no recuperó '+expected);}
 assert(count>=800);console.log('Fragmentos reales:',count);db.close();
});
