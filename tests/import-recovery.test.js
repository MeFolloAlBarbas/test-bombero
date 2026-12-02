import test from 'node:test';
import assert from 'node:assert/strict';
import {recoverInterruptedImports} from '../monkey/anki-import.js';

const KEY_PATH={meta:'key',imports:'id',media:'id',generationDecks:'key',generationNotes:'key',generationCards:'key',generationTemplates:'key',generationReviews:'key'};
class MemoryRequest{result=undefined;error=null;onsuccess=null;onerror=null;}
class MemoryTransaction{
  constructor(db,names,mode){this.db=db;this.names=Array.isArray(names)?names:[names];this.mode=mode;this.pending=0;this.completed=false;this.scheduled=false;this.error=null;}
  objectStore(name){if(!this.names.includes(name))throw new Error(`Object store outside transaction: ${name}`);const rows=this.db.stores.get(name);return {
    getAll:()=>this.request(()=>[...rows.values()].map(x=>structuredClone(x))),
    get:key=>this.request(()=>structuredClone(rows.get(key))),
    put:value=>{if(this.mode!=='readwrite')throw new Error('Readonly transaction');rows.set(value[KEY_PATH[name]],structuredClone(value));this.scheduleComplete();},
    delete:key=>{if(this.mode!=='readwrite')throw new Error('Readonly transaction');rows.delete(key);this.scheduleComplete();}
  };}
  request(read){const r=new MemoryRequest();this.pending++;setTimeout(()=>{try{r.result=read();r.onsuccess?.({target:r});}catch(error){r.error=error;r.onerror?.({target:r});this.error=error;}finally{this.pending--;this.scheduleComplete();}},0);return r;}
  scheduleComplete(){if(this.scheduled||this.completed)return;this.scheduled=true;setTimeout(()=>{this.scheduled=false;if(this.pending===0&&!this.completed){this.completed=true;if(this.error){this.onerror?.();}else this.oncomplete?.();}},0);}
}
class MemoryDB{
  constructor(){this.stores=new Map();for(const name of Object.keys(KEY_PATH))this.stores.set(name,new Map());}
  transaction(names,mode='readonly'){return new MemoryTransaction(this,names,mode);}
  seed(store,...rows){const target=this.stores.get(store);for(const row of rows)target.set(row[KEY_PATH[store]],structuredClone(row));return this;}
  rows(store){return [...this.stores.get(store).values()].map(x=>structuredClone(x));}
}
function validImport(overrides={}){
  const id='import-1',generation='generation-1',sourceKey='collection-1';
  const record={id,state:'READY_TO_ACTIVATE',generation,sourceKey,mode:'new',progress:95,counts:{decks:1,notes:1,cards:1,templates:1,reviews:0,media:1},mediaIds:['media-1'],errors:[],...overrides};
  const db=new MemoryDB().seed('imports',record)
    .seed('meta',{key:'activeGenerationIds',value:['generation-old']},{key:'activeCollectionIds',value:['collection-old']})
    .seed('generationDecks',{key:`${generation}:deck-1`,id:'deck-1',generation,collectionId:sourceKey})
    .seed('generationNotes',{key:`${generation}:note-1`,id:'note-1',generation,collectionId:sourceKey})
    .seed('generationCards',{key:`${generation}:card-1`,id:'card-1',noteId:'note-1',generation,collectionId:sourceKey})
    .seed('generationTemplates',{key:`${generation}:template-1`,id:'template-1',generation,collectionId:sourceKey});
  return db;
}

test('la recuperación activa una generación completa preparada antes del cierre',async()=>{
  const db=validImport().seed('media',{id:'media-1',storage:'idb',collectionId:'collection-1',size:3,blob:new Blob(['abc'])});
  const result=await recoverInterruptedImports(db);
  assert.deepEqual(result.map(x=>x.action),['activated']);
  assert.equal(db.rows('imports')[0].state,'COMPLETED');
  assert.deepEqual(db.rows('meta').find(x=>x.key==='activeGenerationIds').value,['generation-old','generation-1']);
  assert.deepEqual(db.rows('meta').find(x=>x.key==='activeCollectionIds').value,['collection-old','collection-1']);
  assert.equal(db.rows('generationCards').length,1);
});

test('la recuperación limpia un staging interrumpido sin tocar la generación activa',async()=>{
  const db=validImport({state:'STAGING'}).seed('media',{id:'media-1',storage:'idb',collectionId:'collection-1',importId:'import-1',size:3});
  const result=await recoverInterruptedImports(db);
  assert.deepEqual(result.map(x=>x.action),['cleaned']);
  assert.equal(db.rows('imports')[0].state,'CANCELLED');
  assert.equal(db.rows('generationCards').length,0);
  assert.equal(db.rows('media').length,0);
  assert.deepEqual(db.rows('meta').find(x=>x.key==='activeGenerationIds').value,['generation-old']);
});

test('una generación incompleta nunca se activa y se elimina de forma segura',async()=>{
  const db=validImport().seed('media',{id:'media-1',storage:'idb',collectionId:'collection-1',size:3,blob:new Blob(['abc'])});
  db.stores.get('generationNotes').clear();
  const result=await recoverInterruptedImports(db);
  assert.equal(result[0].action,'failed');
  assert.equal(db.rows('imports')[0].state,'FAILED');
  assert.deepEqual(db.rows('meta').find(x=>x.key==='activeGenerationIds').value,['generation-old']);
  assert.equal(db.rows('generationCards').length,0);
  assert.equal(db.rows('media').length,1); // Media previa, no marcada por esta importación.
});
