import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

test('expulsar deja libre el nombre y readmitir lo vuelve a reservar',async()=>{
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  const codigo=html.slice(html.indexOf('async function expulsar(r)'),html.indexOf('// ===== porcentajes de respuesta de todos'));
  const D=new Map([['nombres/ana-perez',{creado:1}]]),ref=(_,...p)=>p.join('/');
  const set=(r,v)=>D.set(r,v),del=r=>D.delete(r);
  const fs={doc:ref,collection:ref,where(){},query(){},getDocs:async()=>({docs:[{id:'u1'}]}),getDoc:async r=>{const v=D.get(r);return {exists:()=>!!v,data:()=>v}},
    setDoc:async(r,v)=>set(r,v),deleteDoc:async r=>del(r),updateDoc:async()=>{},deleteField(){},FieldPath:class{},writeBatch:()=>({set,delete:del,commit:async()=>{}})};
  const c=vm.createContext({FS:{fs,db:0},rkDel:async()=>{},fotosRef(){},servidorApi:async()=>({}),Date});
  vm.runInContext(readFileSync(new URL('../cuenta.js',import.meta.url),'utf8')+codigo,c);
  await c.expulsar({pid:'P1',n:'Ana Pérez'});
  assert.ok(!D.has('nombres/ana-perez'));assert.ok(D.has('bloqueados/P1'));assert.ok(D.has('vetados/u1'));
  await c.readmitir('P1');
  assert.ok(D.has('nombres/ana-perez'));assert.ok(!D.has('bloqueados/P1'));assert.ok(!D.has('vetados/u1'));
});
