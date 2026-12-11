// «Sustituir también las que editaste a mano» (11/12). Necesita fake-indexeddb; si no está instalado, la prueba se salta.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
let hay=true;try{await import('fake-indexeddb/auto');}catch{hay=false;}
test('reimportar con y sin «sustituir las editadas»: contenido, marca, nota y progreso',{skip:!hay&&'falta fake-indexeddb'},async()=>{
  const {openMonkeyDB,getAll,putOne,getOne}=await import('../monkey/storage.js');const {analyzeAnkiFile,stageAndActivateImport}=await import('../monkey/anki-import.js');const {mergeActiveRows}=await import('../monkey/backup.js');
  const file=()=>new File([fs.readFileSync(new URL('./fixtures/sample.apkg',import.meta.url))],'sample.apkg');
  const vista=async db=>{const [c,gc,n,gn,ag]=await Promise.all([getAll(db,'cards'),getAll(db,'generationCards'),getAll(db,'notes'),getAll(db,'generationNotes'),getOne(db,'meta','activeGenerationIds')]);const g=new Set(ag?.value||[]);return {cards:mergeActiveRows(c,gc,{activeGens:g,store:'cards'}),notes:mergeActiveRows(n,gn,{activeGens:g,store:'notes'})};};
  for(const rep of [false,true]){
    const db=await openMonkeyDB('sust-'+rep);await stageAndActivateImport(db,await analyzeAnkiFile(file(),{timezone:'Europe/Madrid'}),{mode:'merge'});
    let v=await vista(db);const c0=v.cards[0],n0=v.notes.find(n=>n.id===c0.noteId);
    await putOne(db,'cards',{...c0,frontHtml:'<p>EDITADA</p>',localContentOverride:true,phase:'review',dueDay:'2026-12-20',monkeyReviewCount:3});
    await putOne(db,'notes',{...n0,fields:{...n0.fields,_e:'EDITADA'},localContentOverride:true});
    const a2=await analyzeAnkiFile(file(),{timezone:'Europe/Madrid'});for(const c of a2.cards)c.frontHtml='<p>NUEVA</p>';for(const n of a2.notes)n.fields={...n.fields,_e:'NUEVA'};
    const r=await stageAndActivateImport(db,a2,{mode:'merge',replaceEdited:rep});v=await vista(db);
    const c1=v.cards.find(c=>c.id===c0.id),n1=v.notes.find(n=>n.id===c0.noteId);
    assert.equal(c1.frontHtml,rep?'<p>NUEVA</p>':'<p>EDITADA</p>');assert.equal(!!c1.localContentOverride,!rep);assert.equal(n1.fields._e,rep?'NUEVA':'EDITADA');
    assert.equal(c1.phase,'review');assert.equal(c1.dueDay,'2026-12-20');assert.equal(c1.monkeyReviewCount,3);assert.equal(r.counts.replaced,rep?1:0);
  }
});
