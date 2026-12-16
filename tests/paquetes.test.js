// Copia empaquetada del contenido importado (16/12, 4.23): da lo mismo que el original y nunca se queda vieja.
import test from 'node:test';import assert from 'node:assert/strict';
let hay=true;try{await import('fake-indexeddb/auto');}catch{hay=false;}
test('la copia rápida coincide siempre con el original',{skip:!hay&&'falta fake-indexeddb'},async()=>{
  const {openMonkeyDB,getAll,getOne,putOne,deleteOne,getAllEmpaquetado,empaquetar}=await import('../monkey/storage.js');
  const db=await openMonkeyDB('paq'),S='generationCards',copia=()=>getOne(db,'searchIndex','paquete:'+S),igual=async()=>assert.deepEqual(await getAllEmpaquetado(db,S),await getAll(db,S));
  for(const i of [1,2,3])await putOne(db,S,{key:'g:'+i,id:'c'+i,generation:'g',frontHtml:'ñ«'+i+'»',dueAt:null,tags:['a']});
  assert.equal(await copia(),undefined);await igual();
  await empaquetar(db);assert.equal((await copia()).n,3);await igual();
  // cambiar, añadir o borrar una fila tira la copia en la misma operación
  for(const cambio of [()=>putOne(db,S,{key:'g:2',id:'c2',generation:'g',frontHtml:'NUEVA'}),()=>putOne(db,S,{key:'g:4',id:'c4',generation:'g'}),()=>deleteOne(db,S,'g:1')]){await empaquetar(db);assert.ok(await copia());await cambio();assert.equal(await copia(),undefined);await igual();}
  // una operación anulada conserva el original y la copia
  await empaquetar(db);const tx=db.transaction([S],'readwrite');tx.objectStore(S).put({key:'g:9',id:'c9'});tx.abort();await new Promise(r=>setTimeout(r,20));assert.ok(await copia());await igual();
  // solo leer dentro de una operación de escritura no la tira; una copia rota o que no cuadra se ignora
  const t2=db.transaction([S,'cards'],'readwrite');t2.objectStore(S).getAll();await new Promise(r=>t2.oncomplete=r);assert.ok(await copia());
  await putOne(db,'searchIndex',{id:'paquete:'+S,n:3,texto:'{roto'});await igual();await putOne(db,'searchIndex',{id:'paquete:'+S,n:99,texto:'[]'});await igual();
  await empaquetar(db);assert.equal((await copia()).n,3);await igual();
});
