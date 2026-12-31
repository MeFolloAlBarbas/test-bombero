import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {execFileSync} from 'node:child_process';
import {crearEnlaces} from '../monkey/enlaces.js';
const carta=(n,mazo,sk='s1')=>({id:`anki-card:s1:${n}`,sourceCardId:String(n),deckId:mazo&&`anki-deck:${sk}:${mazo}`});

test('«Ver en el temario»: al publicar se parte por mazos y Monkey baja solo la lista de la tarjeta',async()=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'enlaces-')),web=path.join(tmp,'web'),datos=path.join(tmp,'datos'),pon=(f,x)=>{fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,JSON.stringify(x));};
  const todo={1:[10],2:'19:3',3:[11],4:[900001],5:[12]};pon(web+'/monkey/temario.json',todo);
  pon(web+'/temario/mazos/indice.json',[{nombre:'A.apkg',id:'71',version:'1.1'},{nombre:'B.apkg',id:'72',version:'1.2'},{nombre:'C.apkg',version:'1.0'}]);
  for(const [m,version,ids] of [['A','1.1',[1,2,9]],['B','1.1',[3]],['C','1.0',[5]]])pon(`${datos}/mazos-ids/${m}.json`,{version,tarjetas:Object.fromEntries(ids.map(i=>[i,{}]))});
  execFileSync(process.execPath,['scripts/temario-por-mazos.mjs',datos,web]);assert.deepEqual(fs.readdirSync(web+'/monkey/temario').sort(),['71.json','bcm.json'],'el de otra versión y el que no tiene id no se parten');
  let pide=[];const E=()=>{pide=[];return crearEnlaces(async u=>{pide.push(u);return JSON.parse(fs.readFileSync(path.join(web,'monkey',u),'utf8'));});};
  const ve=async(e,c,o={})=>{if(e.falta(c,o))await e.trae(c,o);return e.de(c,o);};
  let e=E();assert.deepEqual(await ve(e,carta(1,71)),[10]);assert.equal(await ve(e,carta(2,71)),'19:3');assert.equal(await ve(e,carta(9,71)),undefined,'sin enlace');assert.deepEqual(pide,['./temario/71.json']);
  assert.deepEqual(await ve(e,carta(3,72)),[11],'sin su lista, la entera');assert.deepEqual(await ve(e,carta(5,73)),[12]);assert.deepEqual(pide.slice(1),['./temario/72.json','./temario.json','./temario/73.json'],'la entera, una vez');
  e=E();assert.deepEqual(await ve(e,carta(4,99),{bcm:true}),[900001]);assert.deepEqual(pide,['./temario/bcm.json']);
  e=E();assert.deepEqual(await ve(e,carta(1,18121),{demo:{1:'71'}}),[10],'la demo, por el mazo del que salió');assert.deepEqual(pide,['./temario/71.json']);
  e=E();assert.deepEqual(await ve(e,carta(3,71,'otro')),[11],'pasada a otro mazo');assert.deepEqual(pide,['./temario.json']);
  e=crearEnlaces(async()=>{throw Error('sin red');});assert.equal(await ve(e,carta(1,71)),undefined);fs.rmSync(tmp,{recursive:true});
});
