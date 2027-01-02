// De usar y tirar: firestore.rules en el emulador oficial. No va a main.
import test from 'node:test';import fs from 'node:fs';
import {initializeTestEnvironment as crea,assertSucceeds as si,assertFails as no} from '@firebase/rules-unit-testing';
import {doc,setDoc,updateDoc,deleteField,FieldPath,getDoc} from 'firebase/firestore';
const env=await crea({projectId:'demo-plaza',firestore:{rules:fs.readFileSync('firestore.rules','utf8')}});
const SEM={neta:9.34,resp:12,ok:10},F=(...r)=>new FieldPath('p',...r),G='x'.repeat(9e5);
const pon=(mia={nombre:'Ana',weeks:{'2026-12-28':SEM},c:'1.1.1'},rk=true)=>env.clearFirestore().then(()=>env.withSecurityRulesDisabled(async c=>{const d=c.firestore();
  await setDoc(doc(d,'devices/u1'),{key:'k',pid:'p1'});await setDoc(doc(d,'devices/u3'),{key:'k',pid:'p3'});await setDoc(doc(d,'duenos/p3'),{uid:'u3'});await setDoc(doc(d,'admins/jefe'),{code:'x'});
  await setDoc(doc(d,'rk/fotos'),{p:{}});if(rk)await setDoc(doc(d,'rk/todo'),{p:{...(mia&&{p1:mia}),p2:{nombre:'Bea',weeks:{}}}});}));
const db=u=>env.authenticatedContext(u,{email_verified:true}).firestore(),T=(u='u1')=>doc(db(u),'rk/todo');
test('lo que hace la web de ahora entra',async()=>{
  await pon();await si(updateDoc(T(),F('p1','nombre'),'Ana Nueva'));await si(updateDoc(T(),F('p1','nombre'),'Ana',F('p1','c'),'4.321.12'));
  await si(updateDoc(T(),F('p1','nombre'),'Ana',F('p1','f'),'mfoto1abc'));await si(updateDoc(T(),F('p1','nombre'),'Ana',F('p1','f'),deleteField()));await si(getDoc(T()));
  await si(updateDoc(T('u3'),F('p3','nombre'),'Cris',F('p3','c'),'1.1.1'));await si(updateDoc(T(),F('p1'),deleteField()));await si(updateDoc(T(),F('p1','nombre'),'Ana'));
  await si(updateDoc(doc(db('u1'),'rk/fotos'),F('p1'),deleteField()));await si(setDoc(doc(db('u1'),'ranking/p1'),{nombre:'Ana'}));
  await pon(null,false);await si(setDoc(T(),{p:{p1:{nombre:'Ana',c:'1.1.1'}}},{merge:true}));});
test('los puntos y lo que pesa, no',async()=>{await pon();
  for(const [r,v] of [[['weeks','2026-12-28'],{neta:78,resp:78,ok:78}],[['weeks','2026-12-14'],SEM],[['weeks'],{}],[['weeks'],deleteField()],[['weeks','x'],G],[['otro'],1],[['c'],'x'.repeat(21)],[['c'],{a:1}],[['f'],'x'.repeat(41)],[['f'],{a:G}],[['f'],[G]],[['nombre'],'x'.repeat(31)]])await no(updateDoc(T(),F('p1',...r),v));
  await no(updateDoc(T(),F('p2','nombre'),'Otra'));await no(updateDoc(T(),F('p1','nombre'),'Nueva',F('p1','weeks','2026-12-28'),{neta:10,resp:13,ok:11}));
  await si(updateDoc(T(),F('p1','nombre'),'Nueva',F('p1','weeks','2026-12-28'),SEM));await no(setDoc(doc(db('u1'),'ranking/p1'),{nombre:'Ana',weeks:{}}));
  await si(updateDoc(T('jefe'),F('p1','weeks'),{}));});
test('fin',()=>env.cleanup());
