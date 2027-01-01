// Cuenta: entrar, cambiar PIN o nombre, proteger con Google y guardar el perfil, con un Firestore en memoria.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {permite,reloj} from './reglas.js';
import {perfilAntiguo} from './antiguo.js';
import '../progreso.js';
import '../cuenta.js';
const {Cuenta,Progreso}=globalThis;
reloj.cierre=Infinity;   // con el PIN aún abierto; el cierre se prueba al final

function nube(){const D=new Map(),n={D,cae:null,cuentasGoogle:new Set()};
  const red=k=>{if(n.cae&&n.cae(k))throw Object.assign(new Error('red'),{code:'unavailable'})};
  const upd=(M,k,v)=>{if(!M.has(k))throw new Error('not-found');M.set(k,{...M.get(k),...structuredClone(v)})},snap=(k,v)=>({id:k.split('/')[1],exists:()=>v!==undefined,data:()=>structuredClone(v)});
  n.fs={doc:(_,c,i)=>c+'/'+i,collection:(_,c)=>c,where:(c,_,v)=>[c,v],query:(c,w)=>({c,w}),
    getDoc:async k=>{red(k);return snap(k,D.get(k))},setDoc:async(k,v)=>{red('w:'+k);D.set(k,structuredClone(v))},updateDoc:async(k,v)=>{red('w:'+k);upd(D,k,v)},deleteDoc:async k=>{D.delete(k)},
    getDocs:async({c,w:[f,v]})=>({docs:[...D].filter(([k,d])=>k.startsWith(c+'/')&&d[f]===v).map(([k,d])=>snap(k,d))}),
    writeBatch:()=>{const L=[];return {set:(k,v)=>L.push(['set',k,v]),update:(k,v)=>L.push(['upd',k,v]),commit:async()=>{const M=new Map(D);for(const [t,k,v] of L){red('w:'+k);t==='set'?M.set(k,structuredClone(v)):upd(M,k,v)}D.clear();M.forEach((v,k)=>D.set(k,v))}}}};
  // Como Firestore: si lo leído ha cambiado al ir a escribir, la operación se repite. n.enMedio: lo que hace otro dispositivo justo entonces.
  n.fs.runTransaction=async(_,f)=>{for(let i=0;i<5;i++){const L=[],leido=new Map(),r=await f({get:async k=>{red(k);leido.set(k,JSON.stringify(D.get(k)));return snap(k,D.get(k))},set:(k,v)=>L.push(['set',k,v]),update:(k,v)=>L.push(['upd',k,v])});
    const m=n.enMedio;n.enMedio=null;if(m)await m();if(L.length&&[...leido].some(([k,v])=>JSON.stringify(D.get(k))!==v))continue;for(const [t,k,v] of L){red('w:'+k);t==='set'?D.set(k,structuredClone(v)):upd(D,k,v)}return r}throw new Error('aborted')};
  perfilAntiguo(D,'Ana Prueba','1111');perfilAntiguo(D,'Otra Persona','4444');   // los de las pruebas ya existían con PIN
  return n}
// El mismo Firestore visto por un dispositivo: cada operación pasa por firestore.rules.
function vigilado(N,quien){const exige=(q,k,v,D=N.D)=>{if(!permite(D,quien(),q,k,v))throw Object.assign(new Error(`${quien().uid}: ${q} ${k}`),{code:'permission-denied'})};
  const pon=(k,v)=>exige(N.D.has(k)?'update':'create',k,v),cambia=(k,v)=>exige('update',k,{...N.D.get(k),...v});
  return {...N.fs,getDoc:async k=>{exige('get',k);return N.fs.getDoc(k)},setDoc:async(k,v)=>{pon(k,v);return N.fs.setDoc(k,v)},updateDoc:async(k,v)=>{if(N.D.has(k))cambia(k,v);return N.fs.updateDoc(k,v)},
    deleteDoc:async k=>{exige('delete',k);return N.fs.deleteDoc(k)},getDocs:async q=>{const r=await N.fs.getDocs(q);r.docs.forEach(d=>exige('list',q.c+'/'+d.id));return r},
    runTransaction:(db,f)=>N.fs.runTransaction(db,t=>f({get:async k=>{exige('get',k);return t.get(k)},set:(k,v)=>{pon(k,v);t.set(k,v)},update:(k,v)=>{cambia(k,v);t.update(k,v)}})),
    writeBatch:()=>{const b=N.fs.writeBatch(),L=[];return {set:(k,v)=>{L.push(()=>pon(k,v));b.set(k,v)},update:(k,v)=>{L.push(()=>cambia(k,v));b.update(k,v)},commit:async()=>{L.forEach(f=>f());return b.commit()}}}}}
// Un dispositivo: su sesión de Firebase, su navegador y su progreso. google: uid de la cuenta de Google que se elige en la ventana.
function aparato(N,uid,dias=[],google){const ls={},v={recargas:0,renombres:[]},hora=d=>({[d]:{9:{id:'q',a:0}}});let S={stats:{},fallos:[],daily:Object.assign({},...dias.map(hora)),start:null};
  class GoogleAuthProvider{setCustomParameters(){}static credentialFromError(){return 'cred'}}
  const usuario=(uid,isAnonymous)=>({uid,isAnonymous,getIdToken:async()=>''}),auth={currentUser:usuario(uid,true)};
  const A={GoogleAuthProvider,signOut:async()=>{auth.currentUser=null},signInAnonymously:async()=>{auth.currentUser=usuario(uid+'-otra',true)},signInWithCredential:async()=>{auth.currentUser=usuario(google,false)},
    linkWithPopup:async u=>{if(!google)throw {code:'auth/popup-closed-by-user'};if(N.cuentasGoogle.has(google))throw {code:'auth/credential-already-in-use'};N.cuentasGoogle.add(google);u.uid=google;u.isAnonymous=false}};
  const sesion=()=>({uid:auth.currentUser.uid,google:!auth.currentUser.isAnonymous}),FS={fs:vigilado(N,sesion),db:{},uid,auth,A,google:false,prot:false};if(uid==='adm')N.D.set('admins/adm',{code:'x'});
  const c=Cuenta.crear({nube:()=>FS,local:{leer:k=>ls[k]||'',guardar:(k,x)=>{x?ls[k]=String(x):delete ls[k]}},progreso:{ver:()=>S,juntar:r=>{S=Object.assign(S,Progreso.fusionar(S,r))}},
    vinculada:y=>{v.yo=y},cambiada(){},soltar:async()=>{},fuera:()=>v.recargas++});
  return {...c,FS,ls,responde:d=>Object.assign(S.daily,hora(d)),dias:()=>Object.keys(S.daily).sort().join(),quien:()=>({key:ls.key||'',pid:ls.pid||'',nombre:ls.nombre||''}),yo:()=>v.yo,aviso:()=>ls['aviso-google'],recargas:()=>v.recargas}}
async function dos(){const N=nube(),a=aparato(N,'u1',['d1']);assert.equal(await a.entrar('Ana Prueba','1111'),'');await a.guardar();
  const b=aparato(N,'u2',['d2']);assert.equal(await b.entrar('Ana Prueba','1111'),'');await b.guardar();await a.leer(true);return {N,a,b}}
const perfil=(N,x)=>N.D.get('perfiles/'+x.quien().key);

test('al cambiar el PIN, el antiguo no entra y el nuevo trae todo el progreso',async()=>{const {N,a}=await dos();
  assert.equal(await a.cambiarPin('2222'),'');
  const c=aparato(N,'u3');assert.match(await c.entrar('Ana Prueba','1111'),/ya no valen/);assert.equal(c.quien().pid,'');
  assert.equal(await c.entrar('Ana Prueba','2222'),'');assert.equal(c.dias(),'d1,d2');});
for(const [que,cambia,nombre,pin] of [['PIN',a=>a.cambiarPin('2222'),'Ana Prueba','2222'],['nombre',a=>a.cambiarNombre('Ana Nueva','1111'),'Ana Nueva','1111']])
  test(`al cambiar el ${que}, el otro dispositivo pide entrar y lo respondido en él no se pierde`,async()=>{const {N,a,b}=await dos();
    assert.equal(await cambia(a),'');b.responde('d3');await assert.rejects(b.guardar());   // aún cree estar en el perfil antiguo: se rechaza y sale solo
    assert.equal(b.recargas(),1);assert.equal(b.aviso(),'pin');
    assert.match(await b.entrar('Ana Prueba','1111'),/ya no valen/);assert.equal(await b.entrar(nombre,pin),'');await b.guardar();
    assert.deepEqual({...b.quien()},{...a.quien()});assert.equal(Object.keys(perfil(N,b).estado.daily).sort().join(),'d1,d2,d3');});
test('si falla la lectura o el envío, el cambio se cancela y no se toca nada',async()=>{
  for(const que of ['cambiarPin','cambiarNombre'])for(const cae of [k=>k.startsWith('perfiles/'),k=>k.startsWith('w:perfiles/')]){const {N,a}=await dos(),antes=JSON.stringify([...N.D]),yo=a.quien();
    N.cae=cae;assert.match(await(que==='cambiarPin'?a.cambiarPin('2222'):a.cambiarNombre('Ana Nueva','1111')),/No se ha podido/);
    assert.equal(JSON.stringify([...N.D]),antes);assert.deepEqual({...a.quien()},{...yo});}});
test('sin leer la cuenta no se escribe encima de lo de otro dispositivo',async()=>{const N=nube(),a=aparato(N,'u1',['d1']);await a.entrar('Ana Prueba','1111');
  const k=a.quien().key,antes=JSON.stringify(N.D.get('perfiles/'+k));N.cae=x=>x==='perfiles/'+k;await assert.rejects(a.guardar());assert.equal(JSON.stringify(N.D.get('perfiles/'+k)),antes);});
test('dos dispositivos que guardan en menos de 2 minutos: no se pierde lo de ninguno, ni aunque guarden a la vez',async()=>{const {N,a,b}=await dos(),dias=()=>Object.keys(perfil(N,a).estado.daily).sort().join();
  b.responde('d3');await b.guardar();a.responde('d4');await a.guardar();assert.equal(dias(),'d1,d2,d3,d4','a había leído antes de que b guardara');assert.equal(a.dias(),'d1,d2,d3,d4');
  a.responde('d5');b.responde('d6');N.enMedio=()=>b.guardar();await a.guardar();assert.equal(dias(),'d1,d2,d3,d4,d5,d6','b guarda entre la lectura y la escritura de a');});
test('restablecer el PIN desde el Panel: junta lo último y el antiguo deja de valer, también en sus dispositivos',async()=>{const {N,a,b}=await dos();
  N.D.set('copias/'+a.quien().pid,{estado:{daily:{d0:{9:{id:'q',a:1}}}}});
  assert.equal(await aparato(N,'adm').restablecer(a.quien().pid,'Ana Prueba','3333'),'');
  const c=aparato(N,'u3');assert.match(await c.entrar('Ana Prueba','1111'),/ya no valen/);assert.equal(await c.entrar('Ana Prueba','3333'),'');assert.equal(c.dias(),'d0,d1,d2');
  await b.leer(true);assert.equal(b.recargas(),1);assert.equal(b.aviso(),'pin');});
test('el PIN equivocado no entra ni crea otro perfil, y al recargar se recuerda la cuenta',async()=>{const {N,a}=await dos(),n=N.D.size,c=aparato(N,'u3');
  assert.match(await c.entrar('ana  PRUEBA','9999'),/PIN no coincide/);assert.equal(N.D.size,n);assert.deepEqual({...await c.recordar()},{key:'',pid:'',nombre:''});
  assert.equal(await c.entrar('ana  PRUEBA','1111'),'');assert.deepEqual(await a.recordar(),a.quien());
  assert.equal(await a.cambiarPin('1111'),'');assert.match(await a.cambiarNombre('Otro','9999'),/PIN no es correcto/);});
test('guardar sin cambios no gasta escrituras, y la copia para el Panel espera 10 minutos',async()=>{const {N,a}=await dos();await a.guardar();let n=0;N.cae=k=>{if(k.startsWith('w:'))n++};await a.guardar();assert.equal(n,0);
  let copias=0;N.cae=k=>{if(k.startsWith('w:copias/'))copias++};a.responde('d7');await a.guardar();assert.equal(copias,0);
  a.ls['copia-'+a.quien().pid]=String(Date.now()-11*6e4);a.responde('d8');await a.guardar();assert.equal(copias,1);});
test('proteger con Google: se entra en otro dispositivo sin PIN, cambiar el nombre no mueve el perfil y otra persona no puede usar esa cuenta',async()=>{const {N,a}=await dos();
  const g=aparato(N,'u5',['d5'],'G1');await g.entrar('Ana Prueba','1111');assert.equal(await g.proteger(),'');assert.equal(g.FS.prot,true);
  assert.deepEqual(N.D.get('cuentas/G1'),g.quien());assert.equal(N.D.get('duenos/'+g.quien().pid).uid,'G1');
  const k=g.quien().key;assert.equal(await g.cambiarNombre('Ana Nueva'),'');assert.equal(g.quien().key,k);assert.equal(g.yo().nombre,'Ana Nueva');assert.equal(N.D.get('cuentas/G1').nombre,'Ana Nueva');
  const h=aparato(N,'u6',[],'G1');assert.equal(await h.entrarConGoogle(),'');assert.equal(h.quien().pid,a.quien().pid);assert.equal((await h.recordar()).key,k);assert.equal(h.FS.prot,true);
  const o=aparato(N,'u7',[],'G1');await o.entrar('Otra Persona','4444');assert.match(await o.proteger(),/ya protege el perfil de Ana Nueva/);assert.equal(o.FS.google,false);
  assert.match(await aparato(N,'adm').restablecer(a.quien().pid,'Ana Nueva','5555'),/entra con Google/);});
test('primera vez con Google: perfil nuevo protegido, o unir el que ya tenía con su PIN; cerrar la ventana no hace nada',async()=>{const {N,a}=await dos();
  const n=aparato(N,'u8',['d8'],'G8');assert.equal(await n.entrarConGoogle(),'nuevo');assert.match(await n.estrenarGoogle('Ana Prueba',''),/ya lo usa alguien/);
  assert.equal(await n.estrenarGoogle('Nueva Persona',''),'');assert.match(n.quien().key,/^g-/);assert.equal(N.D.get('duenos/'+n.quien().pid).uid,'G8');
  const u=aparato(N,'u9',[],'G9');await u.entrarConGoogle();assert.equal(await u.estrenarGoogle('Ana Prueba','1111'),'');assert.equal(u.quien().pid,a.quien().pid);assert.equal(N.D.get('duenos/'+a.quien().pid).uid,'G9');
  assert.equal(await aparato(N,'u10').entrarConGoogle(),'cancel');});
test('si el perfil ya es de una cuenta de Google, el dispositivo antiguo sale y lo dice; al cerrar sesión se olvida la cuenta',async()=>{const {N,a,b}=await dos();
  b.FS.fs.getDoc=async()=>{throw Object.assign(new Error('no'),{code:'permission-denied'})};await b.leer(true);assert.equal(b.recargas(),1);assert.equal(b.aviso(),'1');assert.equal(b.dias(),'d1,d2');
  await a.salir();assert.deepEqual(a.quien(),{key:'',pid:'',nombre:''});});
test('al cambiar el nombre, la copia del Panel lo lleva enseguida (con él se restablece el PIN)',async()=>{const {N,a}=await dos(),de=x=>N.D.get('copias/'+x.quien().pid).nombre;
  await a.cambiarNombre('Ana Nueva','1111');assert.equal(de(a),'Ana Nueva');
  const g=aparato(N,'u5',[],'G1');await g.entrar('Ana Nueva','1111');await g.proteger();await g.cambiarNombre('Ana Tercera');assert.equal(de(g),'Ana Tercera');});

test('con el PIN antiguo, Firebase tampoco deja: ni volver a vincularse, ni reactivar el perfil, ni seguir dentro',async()=>{
  for(const cambia of [(N,a)=>a.cambiarPin('2222'),(N,a)=>a.cambiarNombre('Ana Nueva','1111'),(N,a)=>aparato(N,'adm').restablecer(a.quien().pid,'Ana Prueba','3333')]){
    const {N,a,b}=await dos(),{key,pid}=b.quien(),u2={uid:'u2'},x={uid:'x'};
    assert.equal(permite(N.D,u2,'get','monkey/'+pid),true);
    assert.equal(await cambia(N,a),'');
    for(const q of ['get','list','create','update'])assert.equal(permite(N.D,u2,q,'monkey/'+pid,{}),false,q);
    for(const w of [u2,x]){assert.equal(permite(N.D,w,'create','devices/'+w.uid,{key,pid}),false);assert.equal(permite(N.D,w,'update','perfiles/'+key,{...N.D.get('perfiles/'+key),movido:false}),false);
      assert.equal(permite(N.D,w,'create','perfiles/inventado',{pid,estado:{}}),false,'un perfil nuevo con el identificador de otra persona');}}});
test('nadie ve ni suelta los dispositivos de otra persona',async()=>{const {N,a}=await dos(),c=aparato(N,'u3');await c.entrar('Otra Persona','4444');
  for(const q of ['get','list','delete'])assert.equal(permite(N.D,{uid:'u3'},q,'devices/u1'),false,q);
  assert.equal(await a.cambiarPin('2222'),'');assert.ok(N.D.has('devices/u3'));assert.ok(N.D.has('devices/u1'));assert.ok(!N.D.has('devices/u2'));});
test('con las reglas antiguas publicadas, cambiar el PIN sigue funcionando (solo que no suelta los otros dispositivos)',async()=>{const {N,a}=await dos();
  a.FS.fs.getDocs=async()=>{throw Object.assign(new Error('no'),{code:'permission-denied'})};assert.equal(await a.cambiarPin('2222'),'');assert.ok(N.D.has('devices/u2'));});

test('con el vínculo caducado (más de 7 días) y el PIN cambiado en otro sitio, al abrir pide entrar en vez de quedarse a medias',async()=>{const {N,a,b}=await dos();assert.equal(await a.cambiarPin('2222'),'');
  const c=aparato(N,'u2');Object.assign(c.ls,b.ls);delete c.ls['dev-ok'];const y=await c.recordar();await assert.rejects(c.vincular(y.key,y.pid,y.nombre));assert.equal(c.recargas(),1);assert.equal(c.aviso(),'pin');assert.equal(c.quien().key,'');
  assert.equal(await c.entrar('Ana Prueba','2222'),'','con el PIN nuevo entra');});

test('si se pierde la sesión de Google de un perfil protegido, al abrir pide entrar con Google en vez de decir que no hay conexión',async()=>{const N=nube(),a=aparato(N,'u1',['d1'],'G1');await a.entrar('Ana Prueba','1111');await a.proteger();
  const abre=async cae=>{const c=aparato(N,'u2',['d2'],'G1');Object.assign(c.ls,a.ls);N.cae=cae;const y=await c.recordar();await assert.rejects(c.vincular(y.key,y.pid,y.nombre));N.cae=null;return c};
  const sin=await abre(()=>true);assert.equal(sin.recargas(),0,'sin red no se sale');assert.equal(sin.quien().key,a.quien().key);
  const c=await abre(null);assert.equal(c.recargas(),1);assert.equal(c.aviso(),'1');assert.equal(c.quien().key,'');
  assert.equal(await c.entrarConGoogle(),'');assert.equal(c.quien().pid,a.quien().pid);assert.match(c.dias(),/d2/,'lo respondido aquí sigue');});

test('con nombre y PIN ya no se crea un perfil nuevo: solo con Google (Pedro, 18/12)',async()=>{const N=nube(),n=N.D.size,c=aparato(N,'u1',['d1']);
  assert.match(await c.entrar('Persona Nueva','1234'),/Entrar con Google/);assert.equal(N.D.size,n,'no se escribe nada');assert.equal(c.quien().pid,'');
  assert.equal(permite(N.D,{uid:'u1'},'create','perfiles/x',{pid:'NUEVO1',nombre:'X',estado:{}}),false,'las reglas tampoco lo dejan sin Google');
  assert.equal(permite(N.D,{uid:'u1',google:true},'create','perfiles/x',{pid:'NUEVO12345678901',nombre:'X',estado:{}}),true,'con Google, sí');
  assert.equal(await c.entrar('Ana Prueba','1111'),'','un perfil antiguo sigue entrando con su PIN');});

// ===== Cierre del PIN (25/12): cierre() en firestore.rules =====
const cerrado=async f=>{reloj.cierre=0;try{await f()}finally{reloj.cierre=Infinity}};
test('cierre del PIN: la fecha de las reglas es la misma que la de la pantalla',()=>{
  const lee=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8'),[,a,m,d]=/function cierre\(\)\{ return timestamp\.date\((\d+), (\d+), (\d+)\)/.exec(lee('firestore.rules'));
  assert.equal([a,m.padStart(2,'0'),d.padStart(2,'0')].join('-'),/PROT_HASTA='([\d-]+)'/.exec(lee('index.html'))[1]);
  const {D}=nube(),k=[...D.keys()].find(x=>x.startsWith('perfiles/')),T=Date.UTC(+a,m-1,+d);reloj.cierre=null;
  try{reloj.hoy=T-1;assert.equal(permite(D,{uid:'x'},'get',k),true,'justo antes');reloj.hoy=T;assert.equal(permite(D,{uid:'x'},'get',k),false,'desde esa hora')}finally{reloj.hoy=null;reloj.cierre=Infinity}});
test('cierre del PIN: quien acierta el PIN no lee, no se vincula y no reclama, ni en anónimo ni con Google',async()=>{const {N,a}=await dos(),{key,pid}=a.quien(),p=N.D.get('perfiles/'+key);
  await cerrado(async()=>{for(const w of [{uid:'x'},{uid:'x',google:true}]){
    for(const [q,k,v] of [['get','perfiles/'+key],['update','perfiles/'+key,{...p,estado:{}}],['create','perfiles/otra',{...p}],['create','devices/x',{key,pid}],['create','devices/x',{key,pid,de:'u1',pase:'y'.repeat(32)}],['create','devices/x',{key,pid,de:'u1'}],['create','duenos/'+pid,{uid:'x',t:1}],['get','monkey/'+pid],['create','copias/'+pid,{nombre:'x',estado:{}}]])
      assert.equal(permite(N.D,w,q,k,v),false,`${w.google?'Google':'anónimo'}: ${q} ${k}`);}
    const c=aparato(N,'x');assert.match(await c.entrar('Ana Prueba','1111'),/ya no se abre con PIN/);assert.ok(!N.D.has('devices/x'));
    const g=aparato(N,'y',[],'GX');await g.entrarConGoogle();assert.match(await g.estrenarGoogle('Ana Prueba','1111'),/ya no se abre con PIN/);assert.ok(!N.D.has('duenos/'+pid));});});
test('cierre del PIN: el dispositivo vinculado sigue dentro y puede protegerse, también días después de su última visita',async()=>{const {N,a,b}=await dos();
  await cerrado(async()=>{await a.leer(true);a.responde('d8');await a.guardar();assert.equal(a.recargas(),0);assert.match(a.dias(),/d8/);
    const g=aparato(N,'u2',[],'G1');Object.assign(g.ls,b.ls);delete g.ls['dev-ok'];const y=await g.recordar();N.D.set('devices/G1',N.D.get('devices/u2'));   // enlazar con Google conserva el uid; aquí se imita copiando su documento
    await g.vincular(y.key,y.pid,y.nombre);assert.equal(await g.proteger(),'');assert.equal(N.D.get('duenos/'+y.pid).uid,'G1');});});
test('cierre del PIN: con una cuenta de Google que ya existía (cambia el uid) también se protege, con el pase del dispositivo',async()=>{const N=nube(),g=aparato(N,'u5',['d5'],'G1');N.cuentasGoogle.add('G1');
  assert.equal(await g.entrar('Ana Prueba','1111'),'');const {key,pid}=g.quien();
  await cerrado(async()=>{assert.equal(await g.proteger(),'');assert.equal(N.D.get('duenos/'+pid).uid,'G1');assert.equal(N.D.get('devices/G1').de,'u5');assert.equal(g.ls.relevo,undefined);
    const pase=N.D.get('devices/u5').pase;assert.equal(permite(N.D,{uid:'z',google:true},'create','devices/z',{key,pid,de:'u5',pase}),false,'ya protegido, el pase no vale');
    N.D.delete('duenos/'+pid);assert.equal(permite(N.D,{uid:'z'},'create','devices/z',{key,pid,de:'u5',pase:pase.slice(1)+'x'}),false,'otro pase');
    assert.equal(permite(N.D,{uid:'z'},'get','devices/u5'),false,'el pase solo lo lee su dispositivo');});});
test('cierre del PIN: si la cuenta de Google elegida es de otro perfil, no se pierde el sitio y se puede probar con otra',async()=>{const N=nube(),o=aparato(N,'u6',[],'G1');await o.entrar('Otra Persona','4444');assert.equal(await o.proteger(),'');
  const g=aparato(N,'u5',[],'G1');await g.entrar('Ana Prueba','1111');const {key,pid}=g.quien();
  await cerrado(async()=>{assert.match(await g.proteger(),/ya protege el perfil de Otra Persona/);assert.equal(N.D.get('devices/u5-otra').pid,pid);assert.equal(g.FS.bound,true);await g.leer(true);assert.equal(g.recargas(),0);assert.equal(g.quien().key,key);});});
test('cierre del PIN: los perfiles de Google no notan nada',async()=>{const N=nube(),g=aparato(N,'u8',['d8'],'G8');await g.entrarConGoogle();assert.equal(await g.estrenarGoogle('Nueva Persona',''),'');
  await cerrado(async()=>{g.responde('d9');await g.guardar();const h=aparato(N,'u9',[],'G8');assert.equal(await h.entrarConGoogle(),'');assert.equal(h.dias(),'d8,d9');assert.equal(await h.cambiarNombre('Nueva Dos'),'');
    const n=aparato(N,'u10',[],'G10');await n.entrarConGoogle();assert.equal(await n.estrenarGoogle('Perfil Tardío',''),'','y se siguen creando');
    assert.equal(permite(N.D,{uid:'z',google:true},'create','devices/z',{key:h.quien().key,pid:h.quien().pid}),false,'con dueño, ni sabiendo la clave');});});
test('cierre del PIN: quien llega tarde lo recupera el administrador, 24 h y solo con Google',async()=>{const {N,a}=await dos(),{pid}=a.quien();N.D.set('copias/'+pid,{nombre:'Ana Prueba',estado:{daily:{d0:{9:{id:'q',a:1}}}}});N.D.delete('devices/u1');
  await cerrado(async()=>{assert.equal(await aparato(N,'adm').restablecer(pid,'Ana Prueba','3333'),'');assert.ok(!N.D.has('devices/u2'),'sus dispositivos se sueltan');
    assert.match(await aparato(N,'x').entrar('Ana Prueba','3333'),/ya no se abre con PIN/,'en anónimo no');
    const k='perfiles/'+await Cuenta.claveDe('Ana Prueba','3333'),D=new Map(N.D);D.set(k,{...D.get(k),rescate:new Date(Date.now()-1)});assert.equal(permite(D,{uid:'g',google:true},'get',k),false,'pasadas las 24 h no');
    const g=aparato(N,'u7',[],'G7');assert.equal(await g.entrarConGoogle(),'nuevo');assert.equal(await g.estrenarGoogle('Ana Prueba','3333'),'');assert.equal(g.dias(),'d0,d1,d2');assert.equal(N.D.get('duenos/'+pid).uid,'G7');
    assert.equal(permite(N.D,{uid:'g',google:true},'get',k),false,'y al entrar queda cerrado');});});
// 30/12: el nombre se reservaba antes de crear el perfil; con la red cortada en medio, esa persona ya no podía usar su propio nombre.
test('si se corta la red al crear la cuenta o al cambiar el nombre, se puede repetir con el mismo nombre',async()=>{reloj.cierre=Infinity;
  for(const corte of ['w:nombres/','w:perfiles/','w:devices/','w:duenos/','w:cuentas/']){const N=nube(),a=aparato(N,'u8',['d8'],'G8');await a.entrarConGoogle();
    N.cae=k=>k.startsWith(corte);assert.match(await a.estrenarGoogle('Nueva Persona',''),/No se ha podido/,corte);N.cae=null;
    assert.equal(await a.estrenarGoogle('Nueva Persona',''),'',corte);const {pid,key}=a.quien();assert.equal(N.D.get('duenos/'+pid).uid,'G8');assert.equal(N.D.get('perfiles/'+key).nombre,'Nueva Persona');assert.equal([...N.D.keys()].filter(k=>k.startsWith('perfiles/g-')).length,1,'un solo perfil');
    const b=aparato(N,'u9',[],'G9');await b.entrarConGoogle();assert.match(await b.estrenarGoogle('Nueva Persona',''),/ya lo usa/,'otra persona, no');
    N.cae=k=>k.startsWith('w:perfiles/');assert.match(await a.cambiarNombre('Otro Nombre'),/No se ha podido/);N.cae=null;assert.equal(await a.cambiarNombre('Otro Nombre'),'');assert.equal(a.quien().nombre,'Otro Nombre');}});
