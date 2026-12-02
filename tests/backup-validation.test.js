import test from 'node:test';
import assert from 'node:assert/strict';
import {DATA_STORES,BACKUP_FORMAT,inspectMonkeyBackup} from '../monkey/backup.js';
import {zipStore,sha256} from '../monkey/zip-reader.js';

async function backupWith(dataOverrides={},media=[],version=2,omitStores=[]){
  const entries=[],manifest={format:BACKUP_FORMAT,version,createdAt:Date.now(),deviceId:'test',stores:{},checksums:{},media:[]};
  for(const name of DATA_STORES){if(omitStores.includes(name))continue;const rows=dataOverrides[name]||[],bytes=new TextEncoder().encode(JSON.stringify(rows));entries.push([`data/${name}.json`,bytes]);manifest.stores[name]=rows.length;manifest.checksums[`data/${name}.json`]=await sha256(bytes);}
  for(const m of media){const bytes=m.bytes;const path=`media/${m.id}`;entries.push([path,bytes]);manifest.media.push({id:m.id,name:m.name,mime:'image/png',size:bytes.length,sha256:await sha256(bytes),path});}
  entries.unshift(['manifest.json',new TextEncoder().encode(JSON.stringify(manifest))]);return zipStore(entries);
}
test('la copia Monkey válida verifica hashes y recuentos de todos los almacenes',async()=>{const blob=await backupWith({cards:[{id:'c1',deckId:'d1'}],sessions:[{id:'2026-12-02:__global__'}]});const r=await inspectMonkeyBackup(blob);assert.equal(r.data.cards.length,1);assert.equal(r.data.sessions.length,1);assert.equal(r.manifest.format,BACKUP_FORMAT);});
test('rechaza hashes alterados',async()=>{const blob=await backupWith({cards:[{id:'c1'}]});const z=await import('../monkey/zip-reader.js');const archive=await z.readZip(blob),manifest=JSON.parse(new TextDecoder().decode(await archive.get('manifest.json')));manifest.checksums['data/cards.json']='0'.repeat(64);const entries=[];for(const e of [...archive.entries.keys()].map(name=>({name})) )entries.push([e.name,e.name==='manifest.json'?new TextEncoder().encode(JSON.stringify(manifest)):await archive.get(e.name)]);await assert.rejects(()=>inspectMonkeyBackup(z.zipStore(entries)),/Hash incorrecto/);});
test('rechaza registros duplicados aunque los hashes sean correctos',async()=>{const blob=await backupWith({cards:[{id:'c1'},{id:'c1'}]});await assert.rejects(()=>inspectMonkeyBackup(blob),/Identificador duplicado/);});
test('rechaza metadatos de medios con rutas',async()=>{const blob=await backupWith({},[{id:'m1',name:'../evil.png',bytes:new Uint8Array([1,2,3])}]);await assert.rejects(()=>inspectMonkeyBackup(blob),/Metadatos multimedia/);});
test('rechaza manifiestos de otra aplicación',async()=>{const blob=await backupWith();const z=await import('../monkey/zip-reader.js');const archive=await z.readZip(blob),manifest=JSON.parse(new TextDecoder().decode(await archive.get('manifest.json')));manifest.format='OTHER';const entries=[];for(const e of [...archive.entries.keys()].map(name=>({name})) )entries.push([e.name,e.name==='manifest.json'?new TextEncoder().encode(JSON.stringify(manifest)):await archive.get(e.name)]);await assert.rejects(()=>inspectMonkeyBackup(z.zipStore(entries)),/no compatible/);});

test('mantiene compatibilidad con copias v1 sin sesiones, tareas ni importaciones',async()=>{const blob=await backupWith({},[],1,['sessions','tasks','imports']);const r=await inspectMonkeyBackup(blob);assert.deepEqual(r.data.sessions,[]);assert.deepEqual(r.data.tasks,[]);assert.deepEqual(r.data.imports,[]);});

test('la copia remapea identidades y conserva las relaciones al añadirse como colección nueva',async()=>{
  const {namespaceBackupData}=await import('../monkey/backup.js');
  const input={decks:[{id:'d1',name:'Raíz',parentId:null}],notes:[{id:'n1',deckId:'d1'}],templates:[{id:'t1'}],cards:[{id:'c1',noteId:'n1',deckId:'d1',templateId:'t1'}],reviews:[{id:'r1',cardId:'c1',operationId:'op1'}],operations:[{operationId:'op1',entityType:'card',entityId:'c1'}],tombstones:[{id:'card:c1',entityType:'card',entityId:'c1'}],conflicts:[{id:'conf1',entityType:'card',entityId:'c1'}],tags:[{id:'tag1'}],imports:[{id:'imp1'}],sessions:[{id:'s1',deckId:'__global__'}],tasks:[{id:'task1',cardId:'c1',deckId:'d1',sessionId:'s1'}],daily:[],settings:[]};
  const result=namespaceBackupData(input,'new-collection','restore');
  assert.notEqual(result.decks[0].id,'d1');assert.equal(result.notes[0].deckId,result.decks[0].id);assert.equal(result.cards[0].noteId,result.notes[0].id);assert.equal(result.cards[0].deckId,result.decks[0].id);assert.equal(result.cards[0].templateId,result.templates[0].id);assert.equal(result.reviews[0].cardId,result.cards[0].id);assert.equal(result.operations[0].entityId,result.cards[0].id);assert.equal(result.tombstones[0].entityId,result.cards[0].id);assert.equal(result.conflicts[0].entityId,result.cards[0].id);assert.equal(result.tasks[0].cardId,result.cards[0].id);assert.equal(result.tasks[0].sessionId,result.sessions[0].id);assert.equal(result.cards[0].collectionId,'new-collection');
});
