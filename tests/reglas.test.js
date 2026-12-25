import test from 'node:test';
import assert from 'node:assert/strict';
import {permite} from './reglas.js';
const yo={uid:'u1'},fila=(m={})=>({nombre:'Ana Prueba',weeks:{},...m});
const base=()=>new Map([['devices/u1',{key:'k',pid:'p1'}],['devices/u2',{key:'k2',pid:'p2'}],['rk/todo',{p:{p1:fila(),p2:{nombre:'Bea Prueba',weeks:{}}}}]]);
const cambia=mia=>permite(base(),yo,'update','rk/todo',{p:{p1:mia,p2:{nombre:'Bea Prueba',weeks:{}}}});
test('ranking: cada persona guarda su fila, con o sin foto y carta',()=>{
  assert.equal(cambia(fila({weeks:{a:1}})),true,'la web publicada, sin carta');assert.equal(cambia(fila({f:'x'.repeat(6000)})),true);
  assert.equal(cambia(fila({c:'10.12345.300'})),true,'con carta');});
test('ranking: no entra una carta larga o que no sea texto, otro campo ni la fila de otra persona',()=>{
  for(const m of [{c:'x'.repeat(21)},{c:5},{c:{a:1}},{c:['a']},{otro:1},{f:'x'.repeat(6001)}])assert.equal(cambia(fila(m)),false,JSON.stringify(m).slice(0,40));
  assert.equal(permite(base(),yo,'update','rk/todo',{p:{p1:fila(),p2:{nombre:'Bea Prueba',weeks:{},c:'1.1.1'}}}),false);
  const D=base();D.set('vetados/u1',{});assert.equal(permite(D,yo,'update','rk/todo',{p:{p1:fila({c:'1.1.1'}),p2:{nombre:'Bea Prueba',weeks:{}}}}),false,'vetado');});
test('administrador: el código de relleno, que es público, no sirve',()=>{
  for(const code of ['CODIGO_ADMIN','',undefined])assert.equal(permite(new Map(),yo,'create','admins/u1',{code}),false);});

const msj=(de,para,...m)=>({de,para,m,t:{__ts:Date.now()}}),viejo=(d,dias)=>({...d,t:{__ts:Date.now()-dias*864e5}});
const conMsj=c=>{const D=base();D.set('ranking/p1',{});D.set('ranking/p2',{});D.set('devices/u3',{key:'k3',pid:'p3'});if(c)D.set('charlas/p1_p2',c);return D};
test('mensajes: hasta 4 seguidos de uno en uno, y la respuesta los sustituye',()=>{
  const va=(c,n,quien=yo)=>permite(conMsj(c),quien,c?'update':'create','charlas/p1_p2',n),bea={uid:'u2'};
  assert.equal(va(null,msj('p1','p2','a')),true);assert.equal(va(null,msj('p1','p2','a','b')),false,'de uno en uno');
  assert.equal(va(msj('p1','p2','a'),msj('p1','p2','a','b')),true);assert.equal(va(msj('p1','p2','a','b','c'),msj('p1','p2','a','b','c','d')),true);
  assert.equal(va(msj('p1','p2','a','b','c','d'),msj('p1','p2','a','b','c','d','e')),false,'tope');assert.equal(va(msj('p1','p2','a','b'),msj('p1','p2','otro')),false,'no se borra lo enviado');
  assert.equal(va(msj('p1','p2','a'),msj('p1','p2','x','b')),false,'ni se cambia');assert.equal(va(msj('p1','p2','a','b'),msj('p2','p1','sí'),bea),true,'responder');assert.equal(va(msj('p1','p2','a','b'),msj('p2','p1','a','b','sí'),bea),false);});
test('mensajes: nadie escribe en nombre de otro ni lee lo ajeno',()=>{
  const c=msj('p1','p2','a'),D=conMsj(c),otro={uid:'u3'};for(const q of ['get','list']){assert.equal(permite(D,yo,q,'charlas/p1_p2'),true);assert.equal(permite(D,{uid:'u2'},q,'charlas/p1_p2'),true);assert.equal(permite(D,otro,q,'charlas/p1_p2'),false);}
  const A=conMsj();A.set('admins/u3',{});assert.equal(permite(new Map([...A,['charlas/p1_p2',c]]),otro,'get','charlas/p1_p2'),false,'ni el administrador');
  assert.equal(permite(A,yo,'get','charlas/p1_p2'),true,'para empezar una');assert.equal(permite(A,otro,'get','charlas/p1_p2'),false);
  for(const [id,d] of [['p1_p2',msj('p2','p1','a')],['p2_p1',msj('p1','p2','a')],['p1_p1',msj('p1','p1','a')],['p1_p9',msj('p1','p9','a')],['p1_p2',msj('p1','p2','')],['p1_p2',msj('p1','p2','x'.repeat(301))],['p1_p2',msj('p1','p2',{a:1})],['p1_p2',msj('p1','p2')],['p1_p2',{...msj('p1','p2','a'),otro:1}],['p1_p2',viejo(msj('p1','p2','a'),1)]])assert.equal(permite(conMsj(),yo,'create','charlas/'+id,d),false,JSON.stringify(d).slice(0,60));
  const V=conMsj();V.set('vetados/u1',{});assert.equal(permite(V,yo,'create','charlas/p1_p2',msj('p1','p2','a')),false,'vetado');
  const G=conMsj(c);G.set('duenos/p1',{uid:'otro'});assert.equal(permite(G,yo,'get','charlas/p1_p2'),false,'perfil protegido con otra cuenta de Google');});
test('mensajes: solo se borran pasados 7 días, y solo los suyos',()=>{const c=msj('p1','p2','a'),borra=(d,u)=>permite(conMsj(d),{uid:u},'delete','charlas/p1_p2');
  assert.equal(borra(c,'u1'),false);assert.equal(borra(viejo(c,6),'u2'),false);assert.equal(borra(viejo(c,8),'u1'),true);assert.equal(borra(viejo(c,8),'u2'),true);assert.equal(borra(viejo(c,8),'u3'),false);});
test('avisos: cada uno apunta su móvil con su perfil o sin ninguno, nunca con el de otra persona',()=>{
  const pon=(que,d,quien=yo)=>permite(base(),quien,que,'tokens/t',{actualizado:1,...d});
  assert.equal(pon('create',{pid:'p1',frec:'h',opo:'',viejo:'x'}),true);assert.equal(pon('update',{pid:'p1',frec:'d'}),true,'cambiar cada cuánto');assert.equal(pon('create',{pid:'',frec:'h',opo:''},{uid:'nuevo'}),true,'sin perfil');
  assert.equal(pon('create',{pid:'p2',frec:'h',opo:''}),false);assert.equal(pon('create',{pid:'p2'},{uid:'nuevo'}),false);assert.equal(pon('create',{pid:'p1',otro:'x'}),false);});
