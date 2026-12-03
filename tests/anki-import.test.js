import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {analyzeAnkiFile,replaceFields} from '../monkey/anki-import.js';import {readZip} from '../monkey/zip-reader.js';import {SQLiteReader} from '../monkey/sqlite-reader.js';
const fixture=new URL('./fixtures/sample.apkg',import.meta.url);
test('SQLite lector reconoce tablas, claves primarias y campos Anki',async()=>{const z=await readZip(fs.readFileSync(fixture));const db=new SQLiteReader(await z.get('collection.anki2'));assert.equal(db.rows('notes')[0].id,100);assert.equal(db.rows('cards')[0].id,200);assert.equal(db.rows('cards')[0].nid,100);});
test('importador Anki heredado conserva jerarquía, campos, etiquetas y plantillas',async()=>{const file=new File([fs.readFileSync(fixture)],'sample.apkg',{type:'application/zip'});const a=await analyzeAnkiFile(file);assert.equal(a.sourceCounts.notes,1);assert.equal(a.sourceCounts.cards,1);assert.equal(a.cards[0].fields.Front,'Agua potable');assert.equal(a.cards[0].deckId,a.decks.find(d=>d.name==='Agua').id);assert.equal(a.cards[0].phase,'new');assert.match(a.cards[0].backHtml,/Agua para consumo/);assert.deepEqual(a.notes[0].tags,['instalaciones','agua']);});
test('formato moderno Zstandard descomprime colección y manifiesto protobuf',async()=>{const {zipStore,readZip}=await import('../monkey/zip-reader.js');const {zstdCompressSync}=await import('node:zlib');const oldZip=await readZip(fs.readFileSync(fixture));const sqlite=await oldZip.get('collection.anki2');const meta=new Uint8Array([8,3]);const b=zipStore([['collection.anki21b',new Uint8Array(zstdCompressSync(sqlite))],['meta',meta],['media',new Uint8Array(zstdCompressSync(new Uint8Array()))]]);const f=new File([b],'modern.apkg');const a=await analyzeAnkiFile(f);assert.equal(a.format,'modern-zstd');assert.equal(a.ankiVersion,3);assert.equal(a.sourceCounts.cards,1);});
test('importa estado de programación, revlog, límite por mazo y mazos filtrados',async()=>{const fpath=new URL('./fixtures/progress.apkg',import.meta.url);const f=new File([fs.readFileSync(fpath)],'progress.apkg');const a=await analyzeAnkiFile(f);const review=a.cards.find(c=>c.sourceCardId==='201');assert.equal(review.phase,'review');assert.equal(review.nominalInterval,7);assert.equal(review.reviewCount,10);assert.equal(review.lapses,2);assert.equal(review.totalResponses,3);assert.equal(review.totalAgain,1);assert.equal(review.totalHard,1);assert.equal(review.totalGood,1);assert.equal(a.decks.find(d=>d.name==='Agua').newLimit,20);assert.equal(a.cards.find(c=>c.sourceCardId==='202').deckId,a.cards.find(c=>c.sourceCardId==='201').deckId);assert.ok(a.cards.find(c=>c.sourceCardId==='202').filteredDeckId);assert.ok(a.warnings.some(w=>w.includes('filtrados')));});
test('esquema Anki normalizado moderno: protobuf, cloze, jerarquía y medios Zstandard',async()=>{const {zipStore}=await import('../monkey/zip-reader.js');const {zstdCompressSync}=await import('node:zlib');const dbBytes=fs.readFileSync(new URL('./fixtures/modern.sqlite',import.meta.url));const encVar=n=>{const out=[];while(n>127){out.push((n&127)|128);n>>=7;}out.push(n);return out;};const v=(field,n)=>Uint8Array.from([...encVar(field*8),...encVar(n)]);const b=(field,bytes)=>Uint8Array.from([...encVar(field*8+2),...encVar(bytes.length),...bytes]);const name=new TextEncoder().encode('test.png'),entry=b(1,name),mediaIndex=b(1,entry),png=Uint8Array.from([137,80,78,71,13,10,26,10,1,2,3]);const entries=[['collection.anki21b',new Uint8Array(zstdCompressSync(dbBytes))],['meta',v(1,3)],['media',new Uint8Array(zstdCompressSync(mediaIndex))],['0',new Uint8Array(zstdCompressSync(png))]];const file=new File([zipStore(entries)],'modern.apkg');const a=await analyzeAnkiFile(file);assert.equal(a.cards.length,1);assert.equal(a.cards[0].noteType,'Cloze');assert.match(a.cards[0].frontHtml,/monkey-media:test.png/);assert.match(a.cards[0].frontHtml,/\[…\]/);assert.match(a.cards[0].backHtml,/Fuego/);assert.equal(a.decks.find(d=>d.name==='Submazo').fullName,'Raíz::Submazo');assert.equal(a.decks.find(d=>d.name==='Submazo').newLimit,7);assert.equal(a.media.length,1);assert.deepEqual([...new Uint8Array(await a.media[0].blob.arrayBuffer())],[...png]);assert.match(a.cards[0].css,/monkey-media:test.png/);assert.ok(a.warnings.some(w=>w.includes('tts')));});

test('la fusión explícita reutiliza rutas de mazos coincidentes y crea las que faltan',async()=>{
  const {buildDeckMergePlan}=await import('../monkey/anki-import.js');
  const imported=[
    {id:'src-root',name:'Instalaciones',fullName:'Instalaciones',parentId:null},
    {id:'src-child',name:'Agua',fullName:'Instalaciones::Agua',parentId:'src-root'},
    {id:'src-new',name:'Incendios',fullName:'Instalaciones::Incendios',parentId:'src-root'}
  ];
  const existing=[
    {id:'existing-root',name:'Instalaciones',fullName:'Instalaciones',parentId:null},
    {id:'existing-child',name:'Agua',fullName:'Instalaciones::Agua',parentId:'existing-root'}
  ];
  const plan=buildDeckMergePlan(imported,existing);
  assert.equal(plan.idMap.get('src-root'),'existing-root');
  assert.equal(plan.idMap.get('src-child'),'existing-child');
  assert.equal(plan.decks.find(d=>d.name==='Incendios').parentId,'existing-root');
  assert.equal(plan.decks.find(d=>d.name==='Incendios').id,'src-new');
});

test('filtros de campo text, type y hint se convierten en HTML utilizable',()=>{const html=replaceFields('{{text:Front}}|{{type:Front}}|{{hint:Front}}',{Front:'<b>Agua</b>'});assert.match(html,/Agua/);assert.match(html,/^Agua\|/);assert.match(html,/input class=\"monkey-type-answer\"/);assert.match(html,/details class=\"monkey-hint\"/);});

test('la identidad multimedia distingue nombres distintos aunque compartan bytes',async()=>{const {mediaIdentity}=await import('../monkey/anki-import.js');const bytes=new Uint8Array([1,2,3,4]);const a=await mediaIdentity('collection','imagen-a.png',bytes),b=await mediaIdentity('collection','imagen-b.png',bytes),again=await mediaIdentity('collection','imagen-a.png',bytes);assert.notEqual(a.id,b.id);assert.equal(a.id,again.id);assert.equal(a.sha256,b.sha256);});

test('importación: las tarjetas en aprendizaje de Anki (cola 1) traen el día de vencimiento para contarse en rojo',async()=>{
  const {ankiSchedule}=await import('../monkey/anki-import.js');
  const due=Date.parse('2026-12-03T13:40:00Z')/1000;
  const s=ankiSchedule({queue:1,type:1,due,ivl:0},0,'Europe/Madrid');
  assert.equal(s.phase,'learning');assert.equal(s.dueKind,'short');assert.equal(s.dueDay,'2026-12-03');
  const r=ankiSchedule({queue:1,type:3,due,ivl:5},0,'Europe/Madrid');assert.equal(r.phase,'relearning');assert.equal(r.dueDay,'2026-12-03');
});

test('pregunta anidada: la respuesta revelada lleva <span class="cloze"> para que salga con el color de la nota',()=>{
  const f={Texto:'Red de 1ª: {{c1::alrededores}} · 2ª: {{c1::ciudades}}'};
  const q=replaceFields('{{cloze:Texto}}',f,'',1,false),a=replaceFields('{{cloze:Texto}}',f,q,1,true);
  assert.match(q,/<span class="cloze">\[…\]<\/span>/);assert.match(a,/<span class="cloze">alrededores<\/span>/);assert.match(a,/<span class="cloze">ciudades<\/span>/);
});
