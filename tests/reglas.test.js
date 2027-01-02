import test from 'node:test';
import assert from 'node:assert/strict';
import {permite} from './reglas.js';
const yo={uid:'u1'},SEM={'2026-12-28':{neta:9.34,resp:12,ok:10,des:{pts:40,fin:true}}},fila=(m={})=>({nombre:'Ana Prueba',weeks:SEM,...m}),bea={nombre:'Bea Prueba',weeks:{}};
const base=(mia=fila())=>new Map([['devices/u1',{key:'k',pid:'p1'}],['devices/u2',{key:'k2',pid:'p2'}],['rk/todo',{p:{...(mia&&{p1:mia}),p2:bea}}]]);
// Cómo queda el documento con mi fila así; antes: la que había (null, ninguna).
const cambia=(mia,antes)=>permite(base(antes),yo,'update','rk/todo',{p:{...(mia&&{p1:mia}),p2:bea}});
test('ranking: cada persona cambia su nombre, su carta y la marca de su foto, y los puntos copiados siguen ahí',()=>{
  for(const m of [{},{nombre:'Ana Nueva'},{c:'10.12345.300'},{f:'mfoto1abc'},{nombre:'x'.repeat(30),c:'x'.repeat(20),f:'x'.repeat(40)}])assert.equal(cambia(fila(m)),true,JSON.stringify(m));
  assert.equal(cambia({nombre:'Ana Prueba'},fila({f:'m',weeks:undefined})),true,'quitar la foto');
  assert.equal(cambia({nombre:'Ana',c:'1.1.1'},null),true,'quien entra por primera vez');assert.equal(cambia(null),true,'borrar la suya');});
test('ranking: los puntos no los escribe nadie desde la web (2/1/2027)',()=>{
  for(const weeks of [{},{'2026-12-28':{neta:78,resp:78,ok:78}},{...SEM,'2026-12-14':{neta:78,resp:78,ok:78}},{...SEM,x:'x'.repeat(9e5)},'x',null])assert.equal(cambia(fila({weeks})),false,JSON.stringify(weeks)?.slice(0,60));
  assert.equal(cambia({nombre:'Ana Prueba'}),false,'ni los quita');
  for(const weeks of [{},SEM])assert.equal(cambia(fila({weeks}),null),false,'ni al entrar por primera vez');
  assert.equal(cambia(fila({nombre:'Ana Nueva',weeks:{'2026-12-28':{neta:10,resp:13,ok:11}}})),false,'una web antigua manda todo junto: no entra nada');
  assert.equal(permite(base(),yo,'create','ranking/p1',{nombre:'Ana'}),true);for(const m of [{weeks:SEM},{x:'x'.repeat(9e5)}])assert.equal(permite(base(),yo,'create','ranking/p1',{nombre:'Ana',...m}),false,'en ranking/, solo el nombre');
  const D=base();D.set('admins/u1',{});assert.equal(permite(D,yo,'update','rk/todo',{p:{p1:fila({weeks:{}}),p2:bea}}),true,'el administrador, sí');});
test('ranking: lo que manda la web de ahora (ranking.js) entra',async()=>{await import('../dia.js');await import('../ranking.js');
  const e=globalThis.Ranking.crear({ahora:()=>({key:'2027-01-02',hour:12,min:0}),ids:()=>[]}).envio('p1','Ana Nueva','4.321.12'),mia=fila();for(const [r,v] of e.campos)mia[r[2]]=v;
  assert.equal(cambia(mia),true);assert.equal(permite(new Map([['devices/u1',{key:'k',pid:'p1'}]]),yo,'create','rk/todo',e.nuevo),true,'y si el documento no existe');});
test('ranking: no entra una carta o una marca larga o que no sea texto, otro campo ni la fila de otra persona',()=>{
  for(const m of [{c:'x'.repeat(21)},{c:5},{c:{a:1}},{c:['a']},{otro:1},{f:'x'.repeat(41)},{f:{a:'x'.repeat(9e5)}},{f:['x'.repeat(9e5)]},{f:5},{nombre:'x'.repeat(31)},{nombre:['a']}])assert.equal(cambia(fila(m)),false,JSON.stringify(m).slice(0,40));
  const foto=f=>permite(new Map([...base(),['rk/fotos',{p:{}}]]),yo,'update','rk/fotos',{p:{p1:{nombre:'Ana',f}}});assert.deepEqual([foto('x'.repeat(6000)),foto('x'.repeat(6001))],[true,false],'la miniatura de una web antigua');
  assert.equal(permite(base(),yo,'update','rk/todo',{p:{p1:fila(),p2:{...bea,c:'1.1.1'}}}),false);
  const D=base();D.set('vetados/u1',{});assert.equal(permite(D,yo,'update','rk/todo',{p:{p1:fila({c:'1.1.1'}),p2:bea}}),false,'vetado');});
test('el ranking lleva nombres: solo lo lee quien tiene perfil; sin él, la lista sin nombres (26/12)',()=>{
  const D=base();D.set('rk/fotos',{p:{}});D.set('rk/publico',{p:{p1:{c:''}}});D.set('ranking/p1',{nombre:'Ana'});const lee=(q,k,que='get')=>permite(D,q,que,k);
  for(const k of ['rk/todo','rk/fotos'])assert.deepEqual([lee({},k),lee({uid:'anonimo'},k),lee(yo,k)],[false,false,true],k);
  assert.equal(lee({},'rk/publico'),true);assert.deepEqual([lee({},'ranking/p1'),lee(yo,'ranking/p1','list')],[false,false]);
  D.set('admins/u1',{});assert.equal(lee(yo,'ranking/p1','list'),true,'el Panel');});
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

// ===== Revisión del 25/12 =====
test('quien entró con el PIN antes de que su dueño lo protegiera ya no toca nada de ese perfil',()=>{
  const D=base();D.set('devices/G1',{key:'k',pid:'p1'}).set('duenos/p1',{uid:'G1'}).set('ranking/p1',{nombre:'Ana Prueba'}).set('sabotajes/s',{to:'p1',from:'p2',usado:false});const G={uid:'G1',google:true};
  for(const [q,k,v] of [['update','rk/todo',{p:{p1:fila({nombre:'Insulto'}),p2:{nombre:'Bea Prueba',weeks:{}}}}],['update','rk/todo',{p:{p2:{nombre:'Bea Prueba',weeks:{}}}}],['delete','ranking/p1'],['update','ranking/p1',{nombre:'Otro'}],['list','devices/G1'],['delete','devices/G1'],['get','sabotajes/s'],['update','sabotajes/s',{to:'p1',from:'p2',usado:true}]]){
    assert.equal(permite(D,yo,q,k,v),false,q+' '+k);assert.equal(permite(D,G,q,k,v),true,'su dueño sí: '+q+' '+k);}});
const dia=(d=0)=>new Date(Date.now()+d*864e5).toISOString().slice(0,10);
// El envío de la web: el Chulito y su hueco del día, juntos.
function lanza(D,{quien=yo,id='s1',lim={},...m}={}){const s={to:'p2',from:'p1',fromName:'Ana',toName:'Bea',dia:dia(),t:1,usado:false,visto:false,...m},kl='chulimite/'+s.to+'_'+s.dia,ks='sabotajes/'+id,L={n:(D.get(kl)?.n||0)+1,u:id,...lim},tras={[ks]:s,[kl]:L};
  const va=permite(D,quien,'create',ks,s,tras)&&permite(D,quien,D.has(kl)?'update':'create',kl,L,tras);if(va)for(const k in tras)D.set(k,tras[k]);return va}
test('Chulitos: 2 al día por persona, de verdad',()=>{const D=base();
  assert.equal(lanza(D),true);assert.equal(lanza(D,{id:'s2'}),true);assert.equal(lanza(D,{id:'s3'}),false,'el tercero');
  assert.equal(permite(D,yo,'create','sabotajes/s4',{...D.get('sabotajes/s1')}),false,'sin gastar hueco');
  for(const m of [{dia:'x'},{dia:dia(3)},{otro:1},{from:'p9'},{to:'p1'},{lim:{u:'otro'}},{lim:{n:1,otro:1}}])assert.equal(lanza(base(),m),false,JSON.stringify(m));
  for(const d of [-1,1])assert.equal(lanza(base(),{dia:dia(d)}),true,'margen de un día');
  const s={to:'p2',from:'p1',fromName:'A',toName:'B',dia:dia(),t:1,usado:false,visto:false},k='chulimite/p2_'+s.dia,tras={'sabotajes/a':s,'sabotajes/b':s,[k]:{n:1,u:'a'}};
  assert.equal(permite(base(),yo,'create','sabotajes/b',s,tras),false,'varios en un envío con un solo hueco');});
test('Chulitos: nadie agota el límite de otro, ni el suyo, sin lanzar uno',()=>{for(const [w,id] of [[{uid:'x'},'p2'],[yo,'p2'],[yo,'p1']])for(const v of [{n:1},{n:1,u:'nada'}])assert.equal(permite(base(),w,'create',`chulimite/${id}_${dia()}`,v),false);});
test('nombres: los registra quien tiene perfil o cuenta de Google, sin nada más dentro',()=>{const c={creado:1},va=(w,v=c,n='ana')=>permite(base(),w,'create','nombres/'+n,v);
  assert.equal(va(yo),true);assert.equal(va({uid:'g',google:true}),true);assert.equal(va({uid:'x'}),false,'anónimo sin perfil');assert.equal(va(yo,{creado:1,z:'x'}),false);assert.equal(va(yo,{creado:'x'}),false);assert.equal(va(yo,c,'x'.repeat(41)),false);});
test('un perfil nuevo no elige un identificador raro ni el de un invitado del servidor',()=>{for(const pid of ['i-abcdefghijklmn','p1_p2','<b>','x'.repeat(5000),5])assert.equal(permite(base(),{uid:'g',google:true},'create','perfiles/x',{pid,nombre:'X',estado:{}}),false);});
test('copias: con otra cosa que texto en el nombre no se abriría el Panel; y no se borran',()=>{const va=(q,v)=>permite(base(),yo,q,'copias/p1',v);
  assert.equal(va('create',{estado:{},nombre:'Ana',actualizado:1}),true);for(const nombre of [5,{},undefined,'x'.repeat(61)])assert.equal(va('create',{estado:{},nombre}),false);assert.equal(va('delete'),false);});
test('rk: nadie crea otros documentos',()=>{const v={p:{p1:{nombre:'Ana Prueba'}}},D=new Map([['devices/u1',{key:'k',pid:'p1'}]]);for(const [d,ok] of [['todo',true],['fotos',true],['otro',false]])assert.equal(permite(D,yo,'create','rk/'+d,v),ok);});

test('votos: sin cuenta, uno por sesión y pregunta; quien tiene perfil vota con el suyo',()=>{
  const D=new Map([['devices/u1',{pid:'P1',key:'k'}],['votos/22',{o0:5}]]),v={o0:6},vota=(uid,quien,nuevo=v,d=D)=>permite(d,{uid},'update','votos/22',nuevo,{[`votos/22/quien/${quien}`]:{}});
  assert.equal(vota('x','i-x'),true);assert.equal(vota('x','i-otro'),false,'con la sesión de otro');assert.equal(vota('x','i-x',{o0:7}),false,'de dos en dos');
  assert.equal(vota('x','i-x',v,new Map([...D,['votos/22/quien/i-x',{}]])),false,'dos veces');
  assert.equal(permite(D,{uid:'x'},'create','votos/7',{o1:1},{'votos/7/quien/i-x':{}}),true);
  assert.equal(vota('u1','P1'),true);assert.equal(vota('u1','i-u1'),false,'con perfil, no como invitado');
});
